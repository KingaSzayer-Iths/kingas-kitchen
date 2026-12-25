import { CATEGORIES, type CategoryInfo } from '../data/categories';
import { OCCASIONS } from '../data/occasions';
import { recipeTags, type RecipeTagId } from '../data/tags';
import type { Difficulty } from '../types/recipe';

export const RECIPE_SEARCH_PARAMS = {
  query: 'q',
  category: 'kategori',
  subcategory: 'underkategori',
  occasion: 'tillfalle',
  difficulty: 'svarighetsgrad',
  sort: 'sortering',
  tag: 'tagg',
} as const;

export const RECIPE_DIFFICULTIES = [
  { slug: 'latt', name: 'Lätt' },
  { slug: 'medel', name: 'Medel' },
  { slug: 'avancerad', name: 'Avancerad' },
] as const satisfies readonly { slug: string; name: Difficulty }[];

const sortOptions = ['alfabetiskt', 'nyast', 'kortast-totaltid', 'kortast-tillagningstid'] as const;
export const DEFAULT_RECIPE_SORT = sortOptions[0];

type CatalogOption = { readonly slug: string; readonly name: string; readonly value?: string };
type CategoryOption = (typeof CATEGORIES)[number];
type SubcategoryOption = CategoryOption['subcategoryOptions'][number];
export type RecipeSort = (typeof sortOptions)[number];

export interface RecipeSearchFilters {
  query: string;
  category?: CategoryOption['slug'];
  subcategory?: SubcategoryOption['slug'];
  occasion?: (typeof OCCASIONS)[number]['slug'];
  difficulty?: (typeof RECIPE_DIFFICULTIES)[number]['slug'];
  sort: RecipeSort;
  tagIds?: RecipeTagId[];
}

// Länkar kan byggas från både slugs och svenska värden i befintliga recept.
export type RecipeSearchInput = Partial<Record<Exclude<keyof RecipeSearchFilters, 'tagIds'>, string | null>> & {
  tagIds?: readonly string[] | null;
};

export function findCatalogOption<Option extends CatalogOption>(
  options: readonly Option[],
  value?: string | null
): Option | undefined {
  const key = value?.trim().normalize('NFC');
  if (!key) return undefined;
  return options.find((option) => option.slug === key) ??
    options.find((option) => option.name === key || option.value === key);
}

export function findSubcategoryFilter(category?: CategoryInfo, value?: string | null) {
  if (!category) return undefined;
  const current = findCatalogOption(category.subcategoryOptions, value);
  if (current) return current;

  const legacy = findCatalogOption(category.legacySubcategories, value);
  return legacy?.kind === 'alias'
    ? category.subcategoryOptions.find(({ slug }) => slug === legacy.target)
    : legacy;
}

function findOccasionFilter(value?: string | null) {
  const key = value?.trim().normalize('NFC');
  return findCatalogOption(OCCASIONS, key) ?? OCCASIONS.find((option) =>
    'legacy' in option && (option.legacy.slug === key || option.legacy.value === key)
  );
}

function resolveRecipeSearchFilters(input: RecipeSearchInput): RecipeSearchFilters {
  const category = findCatalogOption(CATEGORIES, input.category);
  const subcategory = findSubcategoryFilter(category, input.subcategory);
  // Registret styr ordningen och utesluter okända eller dubblerade ID:n.
  const tagIds = recipeTags.filter(({ id }) => input.tagIds?.includes(id)).map(({ id }) => id);

  return {
    query: input.query?.trim() ?? '',
    category: category?.slug,
    subcategory: subcategory?.slug,
    occasion: findOccasionFilter(input.occasion)?.slug,
    difficulty: findCatalogOption(RECIPE_DIFFICULTIES, input.difficulty)?.slug,
    sort: sortOptions.find((option) => option === input.sort) ?? DEFAULT_RECIPE_SORT,
    ...(tagIds.length ? { tagIds } : {}),
  };
}

export function parseRecipeSearchParams(search: URLSearchParams | string): RecipeSearchFilters {
  const params = new URLSearchParams(search);
  // get läser första förekomsten, även när dess värde är ogiltigt.
  return resolveRecipeSearchFilters({
    query: params.get(RECIPE_SEARCH_PARAMS.query),
    category: params.get(RECIPE_SEARCH_PARAMS.category),
    subcategory: params.get(RECIPE_SEARCH_PARAMS.subcategory),
    occasion: params.get(RECIPE_SEARCH_PARAMS.occasion),
    difficulty: params.get(RECIPE_SEARCH_PARAMS.difficulty),
    sort: params.get(RECIPE_SEARCH_PARAMS.sort),
    tagIds: params.getAll(RECIPE_SEARCH_PARAMS.tag),
  });
}

export function serializeRecipeSearchParams(input: RecipeSearchInput = {}): URLSearchParams {
  const filters = resolveRecipeSearchFilters(input);
  const params = new URLSearchParams();
  if (filters.query) params.set(RECIPE_SEARCH_PARAMS.query, filters.query);
  if (filters.category) params.set(RECIPE_SEARCH_PARAMS.category, filters.category);
  if (filters.subcategory) params.set(RECIPE_SEARCH_PARAMS.subcategory, filters.subcategory);
  if (filters.occasion) params.set(RECIPE_SEARCH_PARAMS.occasion, filters.occasion);
  if (filters.difficulty) params.set(RECIPE_SEARCH_PARAMS.difficulty, filters.difficulty);
  if (filters.sort !== DEFAULT_RECIPE_SORT) params.set(RECIPE_SEARCH_PARAMS.sort, filters.sort);
  filters.tagIds?.forEach((id) => params.append(RECIPE_SEARCH_PARAMS.tag, id));
  return params;
}

export function buildRecipeCatalogHref(input: RecipeSearchInput = {}): string {
  const query = serializeRecipeSearchParams(input).toString();
  return query ? `/recept?${query}` : '/recept';
}
