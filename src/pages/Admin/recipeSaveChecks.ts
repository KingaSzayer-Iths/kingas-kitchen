import { findRecipeDuplicates, titleAcknowledgement } from '../../utils/recipeImportParser';
import type { Recipe, RecipeSource, RecipeWriteData } from '../../types/recipe';
import { checkPublicRecipeFields, type RecipeFormIssue } from '../../components/RecipeForm/recipeFormData';
import { mapRecipeToRow, normalizeRecipeTips } from '../../utils/recipeMapper';

export function createRecipeOperationLock() {
  let busy = false;
  return {
    get busy() { return busy; },
    acquire() {
      if (busy) return false;
      busy = true;
      return true;
    },
    release() { busy = false; },
  };
}

export async function withRecipeSaveLock<T>(task: () => Promise<T>, busyResult: T): Promise<T> {
  // Samordna flikar där Web Locks stöds. Det befintliga lokala skrivlåset gäller alltid.
  if (typeof navigator === 'undefined' || !navigator.locks?.request) return task();
  return navigator.locks.request('kingas-recipe-save', { ifAvailable: true }, lock => lock ? task() : busyResult);
}

export interface RecipeSaveExpectation {
  recipe: Recipe;
  sourceUrl?: string;
}

export function getRecipeSourceUrl(sources: RecipeSource[], id: string): string | undefined {
  return sources.find(source => source.recipeId === id)?.importedFromUrl;
}

export function buildRecipeSaveExpectation(
  data: RecipeWriteData, id: string, createdAt: string, sources: RecipeSource[], existing?: Recipe,
): RecipeSaveExpectation {
  const { importedFromUrl, ...fields } = data;
  return {
    recipe: { ...fields, id, createdAt, tagIds: fields.tagIds ?? existing?.tagIds ?? [],
      tips: normalizeRecipeTips(fields.tips === undefined ? existing?.tips : fields.tips) ?? undefined },
    sourceUrl: importedFromUrl?.trim() || (existing ? getRecipeSourceUrl(sources, id) : undefined),
  };
}

function comparableRecipe(recipe: Recipe) {
  const { createdAt, tagIds, ...fields } = recipe;
  // PostgreSQL kan returnera mikrosekunder som Date annars avrundar bort.
  const fraction = createdAt.match(/\.(\d+)(?:Z|[+-]\d{2}(?::?\d{2})?)$/i)?.[1] ?? '';
  const subMilliseconds = fraction.slice(3).replace(/0+$/, '');
  return mapRecipeToRow({
    ...fields,
    createdAt: new Date(createdAt).toISOString().replace(/Z$/, `${subMilliseconds}Z`),
    // Databasen normaliserar taggarnas ordning; jämför hela taggmängden.
    tagIds: [...(tagIds ?? [])].sort(),
    tips: normalizeRecipeTips(recipe.tips),
  });
}

export function sameSavedRecipe(expected: Recipe, actual: Recipe): boolean {
  try {
    return JSON.stringify(comparableRecipe(expected)) === JSON.stringify(comparableRecipe(actual));
  } catch {
    return false;
  }
}

export function checkRecipeSaveResult(
  expected: RecipeSaveExpectation, recipes: Recipe[] | undefined, sources: RecipeSource[] | undefined,
): 'match' | 'missing' | 'different' | 'unavailable' {
  if (!recipes || !sources) return 'unavailable';
  const rows = recipes.filter(recipe => recipe.id === expected.recipe.id);
  const references = sources.filter(source => source.recipeId === expected.recipe.id);
  if (rows.length === 0) return references.length === 0 ? 'missing' : 'different';
  return rows.length === 1 && sameSavedRecipe(expected.recipe, rows[0]) &&
    references.length === (expected.sourceUrl === undefined ? 0 : 1) &&
    references[0]?.importedFromUrl === expected.sourceUrl ? 'match' : 'different';
}

export function checkRecipeSave(
  data: RecipeWriteData,
  recipes: Recipe[],
  sources: RecipeSource[] | undefined,
  ownId?: string,
  acknowledgedTitle?: string,
  requestedUrl?: string
): RecipeFormIssue[] {
  if (!sources) {
    return [{
      field: 'importedFromUrl',
      message: 'Privata receptkällor kunde inte kontrolleras. Försök spara igen.',
    }];
  }

  const duplicates = findRecipeDuplicates(data, recipes, sources, ownId);
  const preservedTips = recipes.find(recipe => recipe.id === ownId)?.tips;
  const issues = checkPublicRecipeFields({ ...data, tips: data.tips === undefined ? preservedTips : data.tips }, [
    ...sources.map((source) => source.importedFromUrl),
    ...(data.importedFromUrl ? [data.importedFromUrl] : []),
    ...(requestedUrl ? [requestedUrl] : []),
  ]);
  if (duplicates.sourceId) {
    issues.push({
      field: 'importedFromUrl',
      message: 'Ett befintligt recept använder redan den här källan.',
    });
  }
  if (duplicates.slug) {
    issues.push({ field: 'slug', message: 'Den här sluggen används redan av ett annat recept.' });
  }
  if (duplicates.title && acknowledgedTitle !== titleAcknowledgement(duplicates.title, data.title)) {
    issues.push({ field: 'titleConfirmation', message: 'Bekräfta att du vill spara en variant med samma titel.' });
  }
  return issues;
}

export function checkUncertainCreate(
  attempt: { id: string; confirmed: boolean },
  recipes: Recipe[] | undefined
): 'unavailable' | 'found' | 'confirmed-missing' | 'retry' {
  if (!recipes) return 'unavailable';
  if (recipes.some((recipe) => recipe.id === attempt.id)) return 'found';
  return attempt.confirmed ? 'confirmed-missing' : 'retry';
}
