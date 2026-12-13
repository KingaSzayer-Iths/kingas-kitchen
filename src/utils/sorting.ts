// src/utils/sorting.ts
// Hjälpfunktioner för sortering enligt svensk standard
import type { Recipe } from '../types/recipe';
import { DEFAULT_RECIPE_SORT, type RecipeSort } from './recipeSearchParams';

export const RECIPE_SORT_LABELS = {
  nyast: 'Nyast först',
  alfabetiskt: 'Alfabetisk ordning (A–Ö)',
  'kortast-totaltid': 'Kortast totaltid',
  'kortast-tillagningstid': 'Kortast tillagningstid',
} satisfies Record<RecipeSort, string>;

const titleCollator = new Intl.Collator('sv');

function compareTitles(a: Recipe, b: Recipe): number {
  return titleCollator.compare(a.title, b.title);
}

/**
 * Sorterar recept alfabetiskt (A–Z, Å, Ä, Ö) utan att mutera ursprungsarrayen.
 * Favoritlistan behåller sin befintliga titelordning.
 */
export function sortRecipesAlphabetically(recipes: Recipe[]): Recipe[] {
  return [...recipes].sort(compareTitles);
}

function compareNewest(a: Recipe, b: Recipe): number {
  const aTime = Date.parse(a.createdAt);
  const bTime = Date.parse(b.createdAt);
  if (Number.isNaN(aTime)) return Number.isNaN(bTime) ? 0 : 1;
  if (Number.isNaN(bTime)) return -1;
  return bTime - aTime;
}

const sortComparators: Record<RecipeSort, (a: Recipe, b: Recipe) => number> = {
  alfabetiskt: compareTitles,
  nyast: compareNewest,
  'kortast-totaltid': (a, b) => a.totalTimeMinutes - b.totalTimeMinutes,
  'kortast-tillagningstid': (a, b) => a.cookTimeMinutes - b.cookTimeMinutes,
};

export function sortCatalogRecipes(recipes: readonly Recipe[], sort: RecipeSort = DEFAULT_RECIPE_SORT): Recipe[] {
  const compare = sortComparators[sort];
  return [...recipes].sort((a, b) =>
    compare(a, b) ||
    (sort !== 'alfabetiskt' ? compareTitles(a, b) : 0) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}
