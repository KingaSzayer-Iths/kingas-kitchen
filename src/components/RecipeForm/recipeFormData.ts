import { normalizeUrlForComparison } from '../../utils/recipeImportParser';
import { normalizeRecipeTips, RecipeValidationError, validateRecipeWriteData } from '../../utils/recipeMapper';
import type { RecipeTagId } from '../../data/tags';
import type { Ingredient, MainCategory, RecipeClassification, RecipeWriteData } from '../../types/recipe';

export type IngredientInput = Omit<Ingredient, 'amount'> & { amount: string; rowId: string };
export type RecipeFormValues = Omit<
  RecipeWriteData, 'category' | 'prepTimeMinutes' | 'cookTimeMinutes' | 'totalTimeMinutes' | 'servings' | 'ingredients'
> & {
  category: MainCategory | '';
  prepTimeMinutes: string;
  cookTimeMinutes: string;
  servings: string;
  ingredients: IngredientInput[];
};

export type RecipeFormIssue = { field?: string; message: string };

export function getRecipeTagChanges(
  initialTagIds: readonly RecipeTagId[],
  selectedTagIds: RecipeTagId[],
): Pick<RecipeWriteData, 'tagIds'> {
  // Samma slutliga taggval räknas som oförändrade även om klickordningen skiljer sig.
  const initial = new Set(initialTagIds);
  const selected = new Set(selectedTagIds);
  const unchanged = initial.size === selected.size &&
    [...selected].every((id) => initial.has(id));
  return unchanged ? {} : { tagIds: selectedTagIds };
}

function createPrivateRecipeUrlCheck(privateUrls: readonly string[]) {
  const keys = new Set(privateUrls.map(normalizeUrlForComparison).filter(Boolean));
  return (value: string): boolean => {
    if (keys.size === 0) return false;
    const urls = value.match(/https?:\/\/[^\s<>"']+/gi) ?? [];
    return urls.some((url) =>
      keys.has(normalizeUrlForComparison(url)) ||
      keys.has(normalizeUrlForComparison(url.replace(/[),.!;\]]+$/, '')))
    );
  };
}

export function containsPrivateRecipeUrl(value: string, privateUrls: readonly string[]): boolean {
  return createPrivateRecipeUrlCheck(privateUrls)(value);
}

export function checkPublicRecipeFields(
  data: Omit<RecipeWriteData, 'category'> & { category: string },
  privateUrls: readonly string[],
): RecipeFormIssue[] {
  const containsPrivateUrl = createPrivateRecipeUrlCheck(privateUrls);
  const publicFields = [
    { field: 'title', label: 'Titeln', values: [data.title] },
    { field: 'slug', label: 'Sluggen', values: [data.slug] },
    { field: 'description', label: 'Beskrivningen', values: [data.description] },
    { field: 'category', label: 'Huvudkategorin', values: [data.category] },
    { field: 'subcategory', label: 'Underkategorin', values: [data.subcategory] },
    { field: 'occasions', label: 'Tillfällen', values: data.occasions },
    { field: 'difficulty', label: 'Svårighetsgraden', values: [data.difficulty] },
    { field: 'imageUrl', label: 'Bildadressen', values: [data.imageUrl] },
    { field: 'imageAlt', label: 'Bildens alt-text', values: [data.imageAlt] },
    { field: 'ingredients', label: 'Ingredienslistan', values: data.ingredients.flatMap(({ id, name, unit }) => [id, name, unit]) },
    { field: 'instructions', label: 'Tillagningsstegen', values: data.instructions },
    { field: 'servingTips', label: 'Serveringstipsen', values: [data.servingTips] },
    { field: 'tips', label: 'Tipsen', values: [data.tips] },
  ];

  return publicFields.flatMap(({ field, label, values }) =>
    values.some((value) => typeof value === 'string' && containsPrivateUrl(value))
      ? [{ field, message: label + ' behöver ändras eftersom fältet innehåller en privat receptkälla.' }]
      : []
  );
}

function readInteger(input: string): number {
  return /^-?\d+$/.test(input.trim()) ? Number(input) : NaN;
}

export function prepareRecipeForm(
  values: RecipeFormValues,
  options: {
    privateUrls?: string[];
    savedIngredientIds?: ReadonlySet<string>;
    savedInstructionIndexes?: ReadonlySet<number>;
    existingClassification?: RecipeClassification;
    hasLocalImage?: boolean;
    initialTips?: string | null;
  } = {}
): { data: RecipeWriteData; issues?: never } | { data?: never; issues: RecipeFormIssue[] } {
  const issues: RecipeFormIssue[] = [];
  const ingredients = values.ingredients.flatMap((row, index) => {
    const name = row.name.trim();
    const unit = row.unit?.trim() || '';
    const rawAmount = row.amount.trim();
    if (!name && !unit && !rawAmount && !options.savedIngredientIds?.has(row.id)) return [];
    if (!name) {
      issues.push({ field: `ingredient-${row.rowId}-name`, message: `Ange namn på ingrediens ${index + 1}.` });
    }

    const amount = rawAmount ? Number(rawAmount.replace(',', '.')) : undefined;
    if (amount !== undefined && (!/^-?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(rawAmount) ||
        !Number.isFinite(amount) || amount < 0)) {
      issues.push({
        field: `ingredient-${row.rowId}-amount`,
        message: `Mängden för ingrediens ${index + 1} måste vara ett tal från noll.`,
      });
    }
    return [{ id: row.id, name, amount, unit: unit || undefined }];
  });

  const prepTimeMinutes = readInteger(values.prepTimeMinutes);
  const cookTimeMinutes = readInteger(values.cookTimeMinutes);
  const data = {
    ...values,
    title: values.title.trim(),
    slug: values.slug,
    description: values.description.trim(),
    imageUrl: options.hasLocalImage ? '' : values.imageUrl.trim(),
    imageAlt: values.imageAlt.trim() || values.title.trim(),
    prepTimeMinutes,
    cookTimeMinutes,
    servings: readInteger(values.servings),
    totalTimeMinutes: prepTimeMinutes + cookTimeMinutes,
    ingredients,
    instructions: values.instructions.map((step) => step.trim())
      .filter((step, index) => step || options.savedInstructionIndexes?.has(index)),
    servingTips: values.servingTips?.trim() || undefined,
    tips: typeof values.tips === 'string' ? normalizeRecipeTips(values.tips) : values.tips,
  };

  issues.push(...checkPublicRecipeFields(data, options.privateUrls ?? []));
  try {
    // Bildadressen tillkommer efter uppladdning. Skrivtjänsten validerar alltid den slutliga adressen.
    validateRecipeWriteData(data, options.existingClassification, options.hasLocalImage);
    if (options.initialTips !== undefined && normalizeRecipeTips(data.tips) === normalizeRecipeTips(options.initialTips)) {
      data.tips = undefined;
    }
    return issues.length > 0 ? { issues } : { data };
  } catch (error) {
    if (!(error instanceof RecipeValidationError)) throw error;
    const invalidSavedStep = error.field === 'instructions'
      ? values.instructions.findIndex((step, index) => !step.trim() && options.savedInstructionIndexes?.has(index))
      : -1;
    const field = invalidSavedStep >= 0 ? `instruction-${invalidSavedStep}` : error.field;
    if (!issues.some((issue) => issue.field === field) &&
        !(field === 'ingredients' && issues.some((issue) => issue.field?.startsWith('ingredient-')))) {
      issues.push({ field, message: error.message });
    }
    return { issues };
  }
}
