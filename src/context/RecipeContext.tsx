// src/context/RecipeContext.tsx
// Centralt recepttillstånd med Supabase som enda aktiva källa för receptdata.
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from './AuthContext';
import {
  getRecipes,
  createRecipe as createRecipeInDb,
  updateRecipe as updateRecipeInDb,
  deleteRecipe as deleteRecipeInDb,
  RecipeServiceError,
} from '../services/recipeService';
import {
  MAX_CONFLICT_RESYNC_ATTEMPTS,
  beginFetchAttempt,
  createFetchCoordinatorState,
  generateRecipeId,
  recordConfirmedMutation,
  resolveFetchCompletion,
  shouldResyncAfterWriteError,
  upsertUniqueRecipe,
} from './recipeContextHelpers';
import type { Recipe, RecipeWriteData, RecipeWriteInput } from '../types/recipe';

interface RecipeContextType {
  recipes: Recipe[];
  isLoading: boolean;
  isRefreshing: boolean;
  hasLoaded: boolean;
  error: string | null;
  getRecipeBySlug: (slug: string) => Recipe | undefined;
  getRecipeById: (id: string) => Recipe | undefined;
  refreshRecipes: () => Promise<Recipe[] | undefined>;
  addRecipe: (recipeData: RecipeWriteData, id?: string) => Promise<Recipe>;
  updateRecipe: (id: string, recipeData: Partial<RecipeWriteData>) => Promise<Recipe>;
  deleteRecipe: (id: string) => Promise<void>;
}

const RecipeContext = createContext<RecipeContextType | undefined>(undefined);

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof RecipeServiceError) {
    return error.message;
  }
  return fallback;
}

export function RecipeProvider({ children }: { children: ReactNode }) {
  const { isAdmin, user } = useAuth();
  const adminUserId = isAdmin ? user?.id : undefined;

  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Referenser för att hantera StrictMode, avmontering, session och konkurrerande anrop
  const isMountedRef = useRef(true);
  const recipesRef = useRef<Recipe[]>([]);
  const isAdminRef = useRef(isAdmin);
  const adminEpochRef = useRef(0);
  const coordinatorRef = useRef(createFetchCoordinatorState());
  const mutationQueueRef = useRef<Promise<void>>(Promise.resolve());

  useLayoutEffect(() => {
    isAdminRef.current = isAdmin;
    return () => {
      // Köade åtgärder hör till behörigheten som gällde när de lades i kön.
      adminEpochRef.current += 1;
    };
  }, [isAdmin, adminUserId]);

  // Gemensam hämtningsfunktion som används både vid uppstart och manuell omhämtning
  const runRecipesFetch = useCallback(
    async (options?: { updateLoadingFlags?: boolean; isCancelled?: () => boolean }) => {
      const updateLoadingFlags = options?.updateLoadingFlags ?? true;
      const isCancelled = options?.isCancelled ?? (() => false);
      const coordinator = coordinatorRef.current;

      if (isCancelled() || !isMountedRef.current) return;

      if (updateLoadingFlags) {
        if (coordinator.hasLoaded) {
          setIsRefreshing(true);
        } else {
          setIsLoading(true);
        }
        setError(null);
      }

      for (let attempt = 0; attempt <= MAX_CONFLICT_RESYNC_ATTEMPTS; attempt += 1) {
        const { fetchId, startMutationEpoch } = beginFetchAttempt(coordinator);

        try {
          const fetchedRecipes = await getRecipes();

          if (isCancelled() || !isMountedRef.current) {
            return;
          }

          const resolution = resolveFetchCompletion(coordinator, fetchId, startMutationEpoch, attempt);
          if (resolution === 'ignore_stale') {
            return;
          }

          // Vid samtidig CRUD-mutation ignoreras inaktuellt svar utan att sätta hasLoaded = true
          if (resolution === 'conflict_resync') {
            continue;
          }
          if (resolution === 'conflict_limit_reached') {
            throw new RecipeServiceError('FETCH_FAILED', 'Recepten ändrades flera gånger under hämtningen. Försök igen.');
          }

          recipesRef.current = fetchedRecipes;
          setRecipes(fetchedRecipes);
          coordinator.hasLoaded = true;
          setHasLoaded(true);
          setError(null);

          setIsLoading(false);
          setIsRefreshing(false);
          return fetchedRecipes;
        } catch (err) {
          if (isCancelled() || !isMountedRef.current || fetchId !== coordinator.fetchSeq) {
            return;
          }

          setError(getErrorMessage(err, 'Det gick inte att hämta recepten.'));
          setIsLoading(false);
          setIsRefreshing(false);
          return;
        }
      }
    },
    []
  );

  // Publik funktion för att hämta receptsamlingen på nytt
  const refreshRecipes = useCallback(async () => {
    return runRecipesFetch({ updateLoadingFlags: true });
  }, [runRecipesFetch]);

  // Initierar recepthämtning vid montering och stöder StrictMode utan duplicerad logik
  useLayoutEffect(() => {
    isMountedRef.current = true;
    let cancelled = false;

    void Promise.resolve().then(() => {
      if (cancelled || !isMountedRef.current) return;
      return runRecipesFetch({
        updateLoadingFlags: false,
        isCancelled: () => cancelled,
      });
    });

    return () => {
      cancelled = true;
      isMountedRef.current = false;
    };
  }, [runRecipesFetch]);

  // Serialiserar skrivoperationer så samtidiga ändringar inte skriver över varandra
  const enqueueMutation = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const adminEpoch = adminEpochRef.current;
    const queued = mutationQueueRef.current.then(() => {
      if (!isMountedRef.current || adminEpoch !== adminEpochRef.current) {
        throw new Error('Receptändringen avbröts eftersom administrationen eller behörigheten ändrades.');
      }
      return task();
    });
    mutationQueueRef.current = queued.then(
      () => undefined,
      () => undefined
    );
    return queued;
  }, []);

  const getRecipeBySlug = useCallback(
    (slug: string): Recipe | undefined => {
      return recipes.find((r) => r.slug === slug);
    },
    [recipes]
  );

  const getRecipeById = useCallback(
    (id: string): Recipe | undefined => {
      return recipes.find((r) => r.id === id);
    },
    [recipes]
  );

  // Skapar nytt recept i Supabase och förhindrar dubbletter i listan
  const addRecipe = useCallback(
    (recipeData: RecipeWriteData, id = generateRecipeId()): Promise<Recipe> => {
      return enqueueMutation(async () => {
        if (!isAdminRef.current) {
          throw new Error('Administratörsbehörighet krävs för att skapa recept.');
        }

        const newRecipe: RecipeWriteInput = {
          ...recipeData,
          id,
          createdAt: new Date().toISOString(),
        };

        try {
          const createdRecipe = await createRecipeInDb(newRecipe);
          recordConfirmedMutation(coordinatorRef.current);

          const nextRecipes = upsertUniqueRecipe(recipesRef.current, createdRecipe, 'prepend');
          recipesRef.current = nextRecipes;

          if (isMountedRef.current) {
            setRecipes(nextRecipes);
          }

          return createdRecipe;
        } catch (err) {
          if (shouldResyncAfterWriteError(err)) {
            recordConfirmedMutation(coordinatorRef.current);
            // Behåll skrivningens felkod även om kontrollhämtningen skulle kasta.
            await refreshRecipes().catch(() => undefined);
          }
          throw err;
        }
      });
    },
    [enqueueMutation, refreshRecipes]
  );

  // Uppdaterar befintligt recept i Supabase med bevarat ID och skapandedatum
  const updateRecipe = useCallback(
    (id: string, recipeData: Partial<RecipeWriteData>): Promise<Recipe> => {
      return enqueueMutation(async () => {
        if (!isAdminRef.current) {
          throw new Error('Administratörsbehörighet krävs för att uppdatera recept.');
        }

        const existing = recipesRef.current.find((r) => r.id === id);
        if (!existing) {
          throw new Error('Receptet kunde inte hittas.');
        }

        // Låser ID och ursprungligt skapandedatum så Partial inte kan ändra dem
        const mergedRecipe: RecipeWriteInput = {
          ...existing,
          ...recipeData,
          id: existing.id,
          createdAt: existing.createdAt,
        };

        try {
          const updatedRecipe = await updateRecipeInDb(mergedRecipe, existing);
          recordConfirmedMutation(coordinatorRef.current);

          const nextRecipes = upsertUniqueRecipe(recipesRef.current, updatedRecipe, 'replace');
          recipesRef.current = nextRecipes;

          if (isMountedRef.current) {
            setRecipes(nextRecipes);
          }

          return updatedRecipe;
        } catch (err) {
          if (shouldResyncAfterWriteError(err)) {
            recordConfirmedMutation(coordinatorRef.current);
            await refreshRecipes().catch(() => undefined);
          }
          throw err;
        }
      });
    },
    [enqueueMutation, refreshRecipes]
  );

  // Raderar recept från Supabase och tar bort det ur listan först efter bekräftelse
  const deleteRecipe = useCallback(
    (id: string): Promise<void> => {
      return enqueueMutation(async () => {
        if (!isAdminRef.current) {
          throw new Error('Administratörsbehörighet krävs för att radera recept.');
        }

        if (!id.trim()) {
          throw new Error('Receptets ID saknas.');
        }

        try {
          await deleteRecipeInDb(id);
          recordConfirmedMutation(coordinatorRef.current);

          const nextRecipes = recipesRef.current.filter((r) => r.id !== id);
          recipesRef.current = nextRecipes;

          if (isMountedRef.current) {
            setRecipes(nextRecipes);
          }
        } catch (err) {
          if (shouldResyncAfterWriteError(err)) {
            recordConfirmedMutation(coordinatorRef.current);
            await refreshRecipes().catch(() => undefined);
          }
          throw err;
        }
      });
    },
    [enqueueMutation, refreshRecipes]
  );

  return (
    <RecipeContext.Provider
      value={{
        recipes,
        isLoading,
        isRefreshing,
        hasLoaded,
        error,
        getRecipeBySlug,
        getRecipeById,
        refreshRecipes,
        addRecipe,
        updateRecipe,
        deleteRecipe,
      }}
    >
      {children}
    </RecipeContext.Provider>
  );
}

export function useRecipes(): RecipeContextType {
  const context = useContext(RecipeContext);
  if (!context) {
    throw new Error('useRecipes måste användas inom en RecipeProvider');
  }
  return context;
}
