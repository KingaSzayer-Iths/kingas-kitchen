// src/context/RecipeContext.tsx
// Centralt recepttillstånd med CRUD-funktioner och automatisk synkning till localStorage
import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { INITIAL_RECIPES } from '../data/recipes';
import type { Recipe } from '../types/recipe';

const RECIPES_STORAGE_KEY = 'kingas_kitchen_recipes';

interface RecipeContextType {
  recipes: Recipe[];
  getRecipeBySlug: (slug: string) => Recipe | undefined;
  getRecipeById: (id: string) => Recipe | undefined;
  addRecipe: (recipeData: Omit<Recipe, 'id' | 'createdAt'>) => Recipe;
  updateRecipe: (id: string, recipeData: Partial<Recipe>) => void;
  deleteRecipe: (id: string) => void;
  resetToDefaultRecipes: () => void;
}

const RecipeContext = createContext<RecipeContextType | undefined>(undefined);

function getStoredRecipes(): Recipe[] {
  try {
    const item = localStorage.getItem(RECIPES_STORAGE_KEY);
    if (item) {
      const parsed = JSON.parse(item);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Kontrollera om det finns grundrecept i INITIAL_RECIPES som saknas i lagrade recept
        // (t.ex. när nya officiella recept lagts till i källkoden)
        const storedIds = new Set(parsed.map((r: Recipe) => r.id));
        const missingInitial = INITIAL_RECIPES.filter((r) => !storedIds.has(r.id));
        if (missingInitial.length > 0) {
          return [...parsed, ...missingInitial];
        }
        return parsed;
      }
    }
  } catch (error) {
    console.warn('Kunde inte läsa recept från localStorage:', error);
  }
  return INITIAL_RECIPES;
}

export function RecipeProvider({ children }: { children: ReactNode }) {
  const [recipes, setRecipes] = useState<Recipe[]>(getStoredRecipes);

  // Spara alla receptändringar till localStorage
  useEffect(() => {
    try {
      localStorage.setItem(RECIPES_STORAGE_KEY, JSON.stringify(recipes));
    } catch (error) {
      console.warn('Kunde inte spara recept till localStorage:', error);
    }
  }, [recipes]);

  const getRecipeBySlug = (slug: string): Recipe | undefined => {
    return recipes.find((r) => r.slug === slug);
  };

  const getRecipeById = (id: string): Recipe | undefined => {
    return recipes.find((r) => r.id === id);
  };

  // Skapa nytt recept
  const addRecipe = (recipeData: Omit<Recipe, 'id' | 'createdAt'>): Recipe => {
    const newRecipe: Recipe = {
      ...recipeData,
      id: `custom-rec-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };

    setRecipes((prev) => [newRecipe, ...prev]);
    return newRecipe;
  };

  // Uppdatera befintligt recept
  const updateRecipe = (id: string, recipeData: Partial<Recipe>) => {
    setRecipes((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...recipeData } : r))
    );
  };

  // Radera recept
  const deleteRecipe = (id: string) => {
    setRecipes((prev) => prev.filter((r) => r.id !== id));
  };

  // Återställ till exempelrecepten
  const resetToDefaultRecipes = () => {
    setRecipes(INITIAL_RECIPES);
    try {
      localStorage.removeItem(RECIPES_STORAGE_KEY);
    } catch (error) {
      console.warn('Kunde inte återställa recept:', error);
    }
  };

  return (
    <RecipeContext.Provider
      value={{
        recipes,
        getRecipeBySlug,
        getRecipeById,
        addRecipe,
        updateRecipe,
        deleteRecipe,
        resetToDefaultRecipes,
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
