import type { Recipe, RecipeSource, RecipeWriteData } from '../../types/recipe';
import type { OptimizedRecipeImage } from '../../utils/recipeImageOptimization';
import type { RecipeFormIssue } from '../../components/RecipeForm/recipeFormData';
import { validateRecipeWriteData, RecipeValidationError } from '../../utils/recipeMapper';
import { RecipeServiceError } from '../../services/recipeService';
import { shouldResyncAfterWriteError } from '../../context/recipeContextHelpers';
import { buildRecipeSaveExpectation, checkRecipeSave, checkRecipeSaveResult, getRecipeSourceUrl, sameSavedRecipe, type RecipeSaveExpectation } from './recipeSaveChecks';

export interface RecipeSaveSnapshot {
  recipes: Recipe[] | undefined;
  sources: RecipeSource[] | undefined;
}

export interface PendingRecipeSave {
  expected: RecipeSaveExpectation;
  confirmed: boolean;
  isCreate: boolean;
}

type SaveResult =
  | { kind: 'saved'; recipe: Recipe }
  | { kind: 'issues'; issues: RecipeFormIssue[] }
  | { kind: 'pending'; pending: PendingRecipeSave }
  | { kind: 'inactive' };

interface SaveInput {
  data: RecipeWriteData;
  id: string;
  createdAt: string;
  editingRecipe?: Recipe;
  image?: OptimizedRecipeImage;
  acknowledgedTitle?: string;
  requestedUrl?: string;
}

interface SaveDependencies {
  read: () => Promise<RecipeSaveSnapshot>;
  isActive: () => boolean;
  upload: (image: OptimizedRecipeImage) => Promise<string>;
  write: (data: RecipeWriteData) => Promise<Recipe>;
  status: (message: string) => void;
}

function precheck(input: SaveInput, snapshot: RecipeSaveSnapshot, data: RecipeWriteData, awaitingUpload: boolean): RecipeFormIssue[] {
  if (!snapshot.recipes) return [{ message: 'Receptlistan kunde inte kontrolleras. Försök igen.' }];
  const existing = snapshot.recipes.find(recipe => recipe.id === input.id);
  if (input.editingRecipe && !existing) return [{ message: 'Receptet finns inte längre i receptlistan.' }];
  if (input.editingRecipe && existing && !sameSavedRecipe(input.editingRecipe, existing)) {
    return [{ message: 'Receptet har ändrats sedan du öppnade det. Spara inte över ändringarna. Öppna receptet på nytt från listan.' }];
  }
  if (!input.editingRecipe && existing) return [{ message: 'Ett recept med samma ID finns redan. Kontrollera receptlistan innan du fortsätter.' }];
  const issues = checkRecipeSave(data, snapshot.recipes, snapshot.sources, input.editingRecipe?.id, input.acknowledgedTitle, input.requestedUrl);
  if (issues.length) return issues;
  try {
    validateRecipeWriteData(data, existing, awaitingUpload);
  } catch (error) {
    if (error instanceof RecipeValidationError) return [{ field: error.field, message: error.message }];
    throw error;
  }
  return [];
}

export async function runRecipeSave(input: SaveInput, deps: SaveDependencies): Promise<SaveResult> {
  deps.status('Kontrollerar receptuppgifterna…');
  let snapshot = await deps.read();
  if (!deps.isActive()) return { kind: 'inactive' };
  let data = input.data;
  let issues = precheck(input, snapshot, data, Boolean(input.image));
  if (issues.length) return { kind: 'issues', issues };
  if (!snapshot.sources) return { kind: 'issues', issues: [{ message: 'Privata receptkällor kunde inte kontrolleras. Försök igen.' }] };

  if (input.image) {
    const previousSource = getRecipeSourceUrl(snapshot.sources, input.id);
    deps.status('Förbereder bilduppladdningen…');
    const imageUrl = await deps.upload(input.image);
    if (!deps.isActive()) return { kind: 'inactive' };
    data = { ...data, imageUrl };
    // Läs på nytt efter uppladdningen så ändringar under bildsparningen upptäcks.
    deps.status('Kontrollerar receptuppgifterna…');
    snapshot = await deps.read();
    if (!deps.isActive()) return { kind: 'inactive' };
    issues = precheck(input, snapshot, data, false);
    if (issues.length) return { kind: 'issues', issues };
    if (!snapshot.sources || getRecipeSourceUrl(snapshot.sources, input.id) !== previousSource) {
      return { kind: 'issues', issues: [{ message: 'Receptkällan har ändrats. Öppna receptet på nytt innan du sparar.' }] };
    }
  }

  const expected = buildRecipeSaveExpectation(data, input.id, input.createdAt, snapshot.sources, input.editingRecipe);
  let confirmed = false;
  try {
    deps.status('Sparar receptet…');
    const saved = await deps.write(data);
    confirmed = true;
    const matchesResponse = sameSavedRecipe(expected.recipe, saved);
    const imageChanged = input.image || (input.editingRecipe && input.editingRecipe.imageUrl !== data.imageUrl);
    if (!imageChanged && matchesResponse) return { kind: 'saved', recipe: saved };
  } catch (error) {
    // Kända avvisningar får rättas och sparas igen. Övriga skrivresultat måste kontrolleras.
    if (error instanceof RecipeServiceError && !shouldResyncAfterWriteError(error)) throw error;
    confirmed = error instanceof RecipeServiceError && error.code === 'CONFIRMED_INVALID_RESPONSE';
  }

  if (!deps.isActive()) return { kind: 'inactive' };
  deps.status('Kontrollerar sparningen…');
  const pending = { expected, confirmed, isCreate: !input.editingRecipe };
  try {
    const after = await deps.read();
    if (!deps.isActive()) return { kind: 'inactive' };
    const saved = after.recipes?.find(recipe => recipe.id === input.id);
    if (saved && checkRecipeSaveResult(expected, after.recipes, after.sources) === 'match') {
      return { kind: 'saved', recipe: saved };
    }
  } catch {
    // Kontrollhämtningen får aldrig utlösa en ny skrivning.
  }
  return { kind: 'pending', pending };
}
