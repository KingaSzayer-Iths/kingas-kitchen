import { CATEGORIES } from '../data/categories';
import { OCCASIONS, matchesOccasionValue } from '../data/occasions';
import type { Recipe } from '../types/recipe';
import { findCatalogOption, findSubcategoryFilter, RECIPE_DIFFICULTIES, type RecipeSearchFilters } from './recipeSearchParams';

function normalizeSearchText(text: string): string {
  return text.normalize('NFC').toLocaleLowerCase('sv').trim().replace(/\s+/gu, ' ');
}

function matchesSearch(recipe: Recipe, query: string): boolean {
  if (!query) return true;
  const fields = [recipe.title, recipe.category, recipe.subcategory, ...recipe.ingredients.map(({ name }) => name)];
  return fields.some((field) => normalizeSearchText(field).includes(query));
}

export function searchRecipes(recipes: readonly Recipe[], query: string): Recipe[] {
  const normalizedQuery = normalizeSearchText(query);
  return recipes.filter((recipe) => matchesSearch(recipe, normalizedQuery));
}

export function filterRecipes(recipes: readonly Recipe[], filters: RecipeSearchFilters): Recipe[] {
  const category = findCatalogOption(CATEGORIES, filters.category);
  const subcategory = findSubcategoryFilter(category, filters.subcategory);
  // Äldre länkar till snävare urval behåller sin avgränsning.
  const legacyMatches = category?.legacySubcategories
    .filter((entry) => entry.kind !== 'separate' && entry.target === subcategory?.slug)
    .map(({ value }) => value) ?? [];
  const subcategoryValues = subcategory ? new Set([subcategory.value, ...legacyMatches]) : undefined;
  const occasion = findCatalogOption(OCCASIONS, filters.occasion);
  const difficulty = findCatalogOption(RECIPE_DIFFICULTIES, filters.difficulty);
  const query = normalizeSearchText(filters.query);

  return recipes.filter((recipe) =>
    (!category || recipe.category === category.value) &&
    (!subcategoryValues || subcategoryValues.has(recipe.subcategory)) &&
    (!occasion || recipe.occasions.some((value) => matchesOccasionValue(occasion, value))) &&
    (!difficulty || recipe.difficulty === difficulty.name) &&
    (filters.tagIds ?? []).every((id) => recipe.tagIds?.includes(id)) &&
    matchesSearch(recipe, query)
  );
}
