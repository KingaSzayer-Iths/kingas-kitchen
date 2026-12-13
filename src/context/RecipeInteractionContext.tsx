// src/context/RecipeInteractionContext.tsx
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useRecipes } from './RecipeContext';
import type { Recipe } from '../types/recipe';
import {
  FAVORITES_STORAGE_KEY, RATINGS_STORAGE_KEY, isRating, isRecipeId,
  parseFavorites, parseRatings, readStoredInteraction, writeStoredInteraction,
} from './recipeInteractionStorage';

interface RecipeInteractionContextType {
  favoriteRecipes: Recipe[];
  isFavorite: (recipeId: string) => boolean;
  toggleFavorite: (recipeId: string) => void;
  clearFavorites: () => void;
  getRating: (recipeId: string, defaultRating?: number) => number;
  setRating: (recipeId: string, rating: number) => void;
}

const RecipeInteractionContext = createContext<RecipeInteractionContextType | undefined>(undefined);

function useStoredInteraction<T>(
  key: string,
  parse: (raw: string | null) => T,
  serialize: (value: T) => string,
) {
  const [value, setValue] = useState(() => parse(readStoredInteraction(key) ?? null));
  const current = useRef(value);
  const hasUnsavedChanges = useRef(false);

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key !== key && event.key !== null) return;
      try {
        if (event.storageArea !== window.localStorage) return;
      } catch {
        return;
      }

      // Läs om värdet ifall en nyare skrivning redan har passerat den köade händelsen.
      const latest = readStoredInteraction(key);
      const next = parse(latest === undefined ? event.newValue : latest);
      current.current = next;
      hasUnsavedChanges.current = false;
      setValue(next);
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [key, parse]);

  function update(change: (previous: T) => T) {
    const stored = readStoredInteraction(key);
    const previous = stored === undefined || hasUnsavedChanges.current ? current.current : parse(stored);
    const next = change(previous);
    if (next !== previous) {
      const serialized = serialize(next);
      // Skriv bara efter en användaråtgärd och en lyckad läsning.
      hasUnsavedChanges.current = stored === undefined ||
        (serialized !== stored && !writeStoredInteraction(key, serialized));
    }
    current.current = next;
    setValue(next);
  }

  return { value, update };
}

export function RecipeInteractionProvider({ children }: { children: ReactNode }) {
  const { recipes } = useRecipes();
  const { value: favorites, update: updateFavorites } = useStoredInteraction(
    FAVORITES_STORAGE_KEY, parseFavorites, JSON.stringify,
  );
  const { value: ratings, update: updateRatings } = useStoredInteraction(
    RATINGS_STORAGE_KEY, parseRatings, (value) => JSON.stringify(Object.fromEntries(value)),
  );
  const favoriteIds = useMemo(() => new Set(favorites), [favorites]);
  const favoriteRecipes = useMemo(() => recipes.filter(({ id }) => favoriteIds.has(id)), [recipes, favoriteIds]);

  function toggleFavorite(recipeId: string) {
    if (!isRecipeId(recipeId)) return;
    // Knappen uttrycker ett val utifrån det användaren ser i den här fliken.
    const shouldBeFavorite = !favoriteIds.has(recipeId);
    updateFavorites((latest) => {
      if (latest.includes(recipeId) === shouldBeFavorite) return latest;
      return shouldBeFavorite ? [...latest, recipeId] : latest.filter((id) => id !== recipeId);
    });
  }

  return (
    <RecipeInteractionContext.Provider
      value={{
        favoriteRecipes,
        isFavorite: (recipeId) => favoriteIds.has(recipeId),
        toggleFavorite,
        clearFavorites: () => updateFavorites((latest) => latest.length === 0 ? latest : []),
        getRating: (recipeId, defaultRating = 0) => ratings.get(recipeId) ?? defaultRating,
        setRating: (recipeId, rating) => {
          if (!isRecipeId(recipeId) || !isRating(rating)) return;
          updateRatings((latest) => latest.get(recipeId) === rating ? latest : new Map(latest).set(recipeId, rating));
        },
      }}
    >
      {children}
    </RecipeInteractionContext.Provider>
  );
}

export function useRecipeInteractions(): RecipeInteractionContextType {
  const context = useContext(RecipeInteractionContext);
  if (!context) {
    throw new Error('useRecipeInteractions måste användas inom en RecipeInteractionProvider');
  }
  return context;
}
