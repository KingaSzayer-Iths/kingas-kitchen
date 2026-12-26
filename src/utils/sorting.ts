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

export const ADMIN_RECIPE_SORT_OPTIONS = [
  { value: 'alfabetiskt', label: RECIPE_SORT_LABELS.alfabetiskt },
  { value: 'alfabetiskt-omvant', label: 'Alfabetisk ordning (Ö–A)' },
  { value: 'nyast', label: RECIPE_SORT_LABELS.nyast },
  { value: 'aldst', label: 'Äldst först' },
] as const;

export type AdminRecipeSort = (typeof ADMIN_RECIPE_SORT_OPTIONS)[number]['value'];
export const DEFAULT_ADMIN_RECIPE_SORT: AdminRecipeSort = 'nyast';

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

function compareCreatedAt(a: Recipe, b: Recipe, oldestFirst = false): number {
  const aTime = Date.parse(a.createdAt);
  const bTime = Date.parse(b.createdAt);
  if (Number.isNaN(aTime)) return Number.isNaN(bTime) ? 0 : 1;
  if (Number.isNaN(bTime)) return -1;
  return oldestFirst ? aTime - bTime : bTime - aTime;
}

const sortComparators: Record<RecipeSort, (a: Recipe, b: Recipe) => number> = {
  alfabetiskt: compareTitles,
  nyast: compareCreatedAt,
  'kortast-totaltid': (a, b) => a.totalTimeMinutes - b.totalTimeMinutes,
  'kortast-tillagningstid': (a, b) => a.cookTimeMinutes - b.cookTimeMinutes,
};

function sortWithTiebreakers(recipes: readonly Recipe[], compare: (a: Recipe, b: Recipe) => number): Recipe[] {
  return [...recipes].sort((a, b) =>
    compare(a, b) ||
    compareTitles(a, b) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}

export function sortCatalogRecipes(recipes: readonly Recipe[], sort: RecipeSort = DEFAULT_RECIPE_SORT): Recipe[] {
  return sortWithTiebreakers(recipes, sortComparators[sort]);
}

const adminSortComparators: Record<AdminRecipeSort, (a: Recipe, b: Recipe) => number> = {
  alfabetiskt: compareTitles,
  'alfabetiskt-omvant': (a, b) => compareTitles(b, a),
  nyast: compareCreatedAt,
  aldst: (a, b) => compareCreatedAt(a, b, true),
};

export function sortAdminRecipes(recipes: readonly Recipe[], sort: AdminRecipeSort = DEFAULT_ADMIN_RECIPE_SORT): Recipe[] {
  return sortWithTiebreakers(recipes, adminSortComparators[sort]);
}
