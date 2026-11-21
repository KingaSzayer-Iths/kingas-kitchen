// src/context/RecipeInteractionContext.tsx
// Context för att hantera favoriter och betyg med automatisk synkning till localStorage
import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';

const FAVORITES_STORAGE_KEY = 'kingas_kitchen_favorites';
const RATINGS_STORAGE_KEY = 'kingas_kitchen_ratings';

interface RecipeInteractionContextType {
  favorites: string[];
  isFavorite: (recipeId: string) => boolean;
  toggleFavorite: (recipeId: string) => void;
  getRating: (recipeId: string, defaultRating?: number) => number;
  setRating: (recipeId: string, rating: number) => void;
}

const RecipeInteractionContext = createContext<RecipeInteractionContextType | undefined>(undefined);

// Säker hämtning från localStorage
function getStoredJson<T>(key: string, defaultValue: T): T {
  try {
    const item = localStorage.getItem(key);
    return item ? (JSON.parse(item) as T) : defaultValue;
  } catch (error) {
    console.warn(`Kunde inte läsa ${key} från localStorage:`, error);
    return defaultValue;
  }
}

export function RecipeInteractionProvider({ children }: { children: ReactNode }) {
  // Favoriter lagrade som array av recept-id
  const [favorites, setFavorites] = useState<string[]>(() =>
    getStoredJson<string[]>(FAVORITES_STORAGE_KEY, [])
  );

  // Betyg lagrade som objekt: { [recipeId]: betygMellan1och5 }
  const [ratings, setRatings] = useState<Record<string, number>>(() =>
    getStoredJson<Record<string, number>>(RATINGS_STORAGE_KEY, {})
  );

  // Spara favoriter till localStorage vid ändring
  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    } catch (error) {
      console.warn('Kunde inte spara favoriter till localStorage:', error);
    }
  }, [favorites]);

  // Spara betyg till localStorage vid ändring
  useEffect(() => {
    try {
      localStorage.setItem(RATINGS_STORAGE_KEY, JSON.stringify(ratings));
    } catch (error) {
      console.warn('Kunde inte spara betyg till localStorage:', error);
    }
  }, [ratings]);

  // Kontrollera om ett recept är favoritmarkerat
  const isFavorite = (recipeId: string): boolean => {
    return favorites.includes(recipeId);
  };

  // Växla favoritstatus (lägg till eller ta bort)
  const toggleFavorite = (recipeId: string) => {
    setFavorites((prev) =>
      prev.includes(recipeId) ? prev.filter((id) => id !== recipeId) : [...prev, recipeId]
    );
  };

  // Hämta betyg för ett recept (använder defaultRating om användaren inte satt ett eget)
  const getRating = (recipeId: string, defaultRating: number = 0): number => {
    return ratings[recipeId] !== undefined ? ratings[recipeId] : defaultRating;
  };

  // Sätt ett personligt betyg (1–5)
  const setRating = (recipeId: string, rating: number) => {
    setRatings((prev) => ({
      ...prev,
      [recipeId]: rating,
    }));
  };

  return (
    <RecipeInteractionContext.Provider
      value={{
        favorites,
        isFavorite,
        toggleFavorite,
        getRating,
        setRating,
      }}
    >
      {children}
    </RecipeInteractionContext.Provider>
  );
}

// Anpassad hook för enkel åtkomst
export function useRecipeInteractions(): RecipeInteractionContextType {
  const context = useContext(RecipeInteractionContext);
  if (!context) {
    throw new Error('useRecipeInteractions måste användas inom en RecipeInteractionProvider');
  }
  return context;
}
