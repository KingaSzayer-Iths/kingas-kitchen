// src/utils/sorting.ts
// Hjälpfunktioner för sortering enligt svensk standard
import type { Recipe } from '../types/recipe';

/**
 * Sorterar recept alfabetiskt (A–Z, Å, Ä, Ö) utan att mutera ursprungsarrayen.
 * Använder localeCompare med 'sv' för korrekt svensk bokstavsordning.
 */
export function sortRecipesAlphabetically(recipes: Recipe[]): Recipe[] {
  return [...recipes].sort((a, b) => a.title.localeCompare(b.title, 'sv'));
}

/**
 * Sorterar recept efter senaste skapelsedatum (nyast först).
 */
export function sortRecipesByNewest(recipes: Recipe[]): Recipe[] {
  return [...recipes].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}
