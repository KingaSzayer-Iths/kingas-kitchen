import { CATEGORIES } from '../../data/categories';
import type { Recipe } from '../../types/recipe';
import { DEFAULT_PAGE_SIZE, paginate, type PageSize } from '../../utils/pagination';
import type { RecipeFetchStatus } from '../../utils/recipeFetchStatus';
import { searchRecipes } from '../../utils/recipeSearch';
import { findCatalogOption } from '../../utils/recipeSearchParams';
import { DEFAULT_ADMIN_RECIPE_SORT, sortAdminRecipes, type AdminRecipeSort } from '../../utils/sorting';

export interface AdminRecipeListState {
  query: string;
  category: string;
  sort: AdminRecipeSort;
  pageSize: PageSize;
  page: number;
}

export function createAdminRecipeListState(pageSize: PageSize = DEFAULT_PAGE_SIZE): AdminRecipeListState {
  return { query: '', category: '', sort: DEFAULT_ADMIN_RECIPE_SORT, pageSize, page: 1 };
}

export function changeAdminRecipeListFilters(state: AdminRecipeListState, changes: Partial<Omit<AdminRecipeListState, 'page'>>): AdminRecipeListState {
  return { ...state, ...changes, page: 1 };
}

export function getAdminRecipeList(recipes: readonly Recipe[], state: AdminRecipeListState) {
  const category = findCatalogOption(CATEGORIES, state.category);
  const filtered = searchRecipes(recipes, state.query)
    .filter((recipe) => !category || recipe.category === category.value);
  const sorted = sortAdminRecipes(filtered, state.sort);

  return { total: recipes.length, filteredCount: sorted.length, ...paginate(sorted, state.page, state.pageSize) };
}

// Korrigera sidvalet först när den hämtade receptlistan är tillförlitlig.
export function reconcileAdminRecipeListPage(state: AdminRecipeListState, page: number, status: RecipeFetchStatus): AdminRecipeListState {
  return status === 'ready' && state.page !== page ? { ...state, page } : state;
}
