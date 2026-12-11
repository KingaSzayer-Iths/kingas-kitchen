import { findRecipeDuplicates, titleAcknowledgement } from '../../utils/recipeImportParser';
import type { Recipe, RecipeSource, RecipeWriteData } from '../../types/recipe';
import { checkPublicRecipeFields, type RecipeFormIssue } from '../../components/RecipeForm/recipeFormData';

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
  const issues = checkPublicRecipeFields(data, [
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
