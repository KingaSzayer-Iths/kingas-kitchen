// src/utils/recipeMapper.ts
// Konvertering och runtime-validering mellan applikationens receptmodell (camelCase)
// och Supabase-databasens format (snake_case).

import { findCategoryByValue } from '../data/categories';
import { findOccasionByValue } from '../data/occasions';
import { isRecipeTagId } from '../data/tags';
import { validateRecipeUrl } from './recipeImportParser';
import { isRecipeServings, isRecipeTime } from './recipeNumbers';
import type {
  Recipe,
  RecipeClassification,
  RecipeSource,
  RecipeWriteData,
  RecipeWriteInput,
  Ingredient,
  MainCategory,
  Occasion,
  Difficulty,
} from '../types/recipe';
import type {
  RecipeRow,
  RecipeInsert,
  RecipeSourceRow,
  RecipeSourceInsert,
} from '../types/database';

const VALID_DIFFICULTIES: readonly Difficulty[] = ['Lätt', 'Medel', 'Avancerad'];

function isRecipeTagList(value: unknown): value is NonNullable<Recipe['tagIds']> {
  return Array.isArray(value) && Array.from(value).every(isRecipeTagId);
}

export class RecipeValidationError extends Error {
  readonly field?: keyof RecipeWriteData;

  constructor(message: string, field?: keyof RecipeWriteData) {
    super(message);
    this.name = 'RecipeValidationError';
    this.field = field;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isMainCategory(value: string): value is MainCategory {
  return findCategoryByValue(value) !== undefined;
}

function isOccasion(value: string): value is Occasion {
  return findOccasionByValue(value) !== undefined;
}

function isOccasionArray(values: string[]): values is Occasion[] {
  return values.every(isOccasion);
}

function isDifficulty(value: string): value is Difficulty {
  return VALID_DIFFICULTIES.includes(value as Difficulty);
}

/**
 * Bevarar befintligt databasinnehåll vid läsning när ett värde avviker från
 * den strikta receptmodellen, utan att tyst skriva över eller filtrera bort data.
 */
function preserveUnverifiedDomainValue<T>(value: unknown): T {
  return value as T;
}

/**
 * Validerar ingredienslistan.
 * Vid läsning (strict: false) kastas fel endast vid trasig struktur, medan
 * innehållsavvikelser (tomt namn, negativ mängd, dubbla ID:n) varnas utan att ändra data.
 * Vid sparning (strict: true) krävs att alla fält uppfyller modellen.
 */
function parseAndValidateIngredients(
  rawIngredients: unknown,
  options: { strict: boolean }
): { ingredients: Ingredient[]; qualityWarnings: string[] } {
  if (!Array.isArray(rawIngredients)) {
    throw new RecipeValidationError(
      'Ogiltig ingredienslista.'
    );
  }

  const seenIds = new Set<string>();
  const qualityWarnings: string[] = [];

  const ingredients = rawIngredients.map((item, index) => {
    if (!isPlainObject(item)) {
      throw new RecipeValidationError(
        `Ogiltigt ingrediensobjekt på rad ${index + 1}.`
      );
    }

    if (typeof item.id !== 'string' || !item.id.trim()) {
      throw new RecipeValidationError(
        `Ingrediens på rad ${index + 1} saknar giltigt ID.`
      );
    }

    const normalizedIngId = item.id.trim();
    if (seenIds.has(normalizedIngId)) {
      if (options.strict) {
        throw new RecipeValidationError(
          `Ingrediens på rad ${index + 1} har samma ID som en tidigare rad. Lägg till ingrediensen på en ny rad och ta bort den gamla.`
        );
      }
      qualityWarnings.push(`duplicerat ingrediens-ID på rad ${index + 1}`);
    }
    seenIds.add(normalizedIngId);

    if (typeof item.name !== 'string') {
      throw new RecipeValidationError(
        `Ingrediens på rad ${index + 1} saknar giltig texttyp för namn.`
      );
    }

    if (!item.name.trim()) {
      if (options.strict) {
        throw new RecipeValidationError(
          `Ingrediens på rad ${index + 1} måste ha ett namn.`
        );
      }
      qualityWarnings.push(`tomt ingrediensnamn på rad ${index + 1}`);
    }

    let amount: number | undefined;
    if (item.amount !== undefined && item.amount !== null) {
      if (typeof item.amount !== 'number' || !Number.isFinite(item.amount)) {
        throw new RecipeValidationError(
          `Ingrediens på rad ${index + 1} har ogiltig mängd.`
        );
      }
      if (item.amount < 0) {
        if (options.strict) {
          throw new RecipeValidationError(
            `Ingrediens på rad ${index + 1} får inte ha negativ mängd.`
          );
        }
        qualityWarnings.push(`negativ mängd på ingrediensrad ${index + 1}`);
      }
      amount = item.amount;
    }

    let unit: string | undefined;
    if (item.unit !== undefined && item.unit !== null) {
      if (typeof item.unit !== 'string') {
        throw new RecipeValidationError(
          `Ingrediens på rad ${index + 1} har ogiltig enhet.`
        );
      }
      unit = item.unit;
    }

    const parsed: Ingredient = {
      id: item.id,
      name: item.name,
    };

    if (amount !== undefined) {
      parsed.amount = amount;
    }
    if (unit !== undefined) {
      parsed.unit = unit;
    }

    return parsed;
  });

  return { ingredients, qualityWarnings };
}

/**
 * Kontrollerar strukturella datatyper på en databasrad innan konvertering.
 */
function assertRecipeRowStructure(row: unknown): asserts row is RecipeRow {
  if (!isPlainObject(row)) {
    throw new RecipeValidationError('Ogiltigt receptobjekt från databasen.');
  }

  const requiredNonEmptyStrings: Array<keyof RecipeRow> = ['id', 'slug', 'title'];
  for (const field of requiredNonEmptyStrings) {
    const val = row[field];
    if (typeof val !== 'string' || !val.trim()) {
      throw new RecipeValidationError(
        `Receptet från databasen saknar giltigt fält "${field}".`
      );
    }
  }

  const requiredStrings: Array<keyof RecipeRow> = [
    'description',
    'category',
    'subcategory',
    'difficulty',
    'image_url',
    'image_alt',
    'created_at',
  ];
  for (const field of requiredStrings) {
    if (typeof row[field] !== 'string') {
      throw new RecipeValidationError(
        `Receptet har ogiltig datatyp för "${field}".`
      );
    }
  }

  if (!isStringArray(row.occasions)) {
    throw new RecipeValidationError(`Receptet har ogiltig lista för "occasions".`);
  }

  if (!isStringArray(row.instructions)) {
    throw new RecipeValidationError(`Receptet har ogiltig lista för "instructions".`);
  }

  if (typeof row.is_featured !== 'boolean') {
    throw new RecipeValidationError(`Receptet har ogiltig typ för "is_featured".`);
  }

  const numberFields: Array<keyof RecipeRow> = [
    'prep_time_minutes',
    'cook_time_minutes',
    'total_time_minutes',
    'servings',
  ];
  for (const field of numberFields) {
    const val = row[field];
    if (typeof val !== 'number' || !Number.isFinite(val)) {
      throw new RecipeValidationError(
        `Receptet har ogiltigt siffervärde för "${field}".`
      );
    }
  }

  if (
    row.serving_tips !== undefined &&
    row.serving_tips !== null &&
    typeof row.serving_tips !== 'string'
  ) {
    throw new RecipeValidationError(`Receptet har ogiltig typ för "serving_tips".`);
  }
  if (row.tips !== undefined && row.tips !== null && typeof row.tips !== 'string') {
    throw new RecipeValidationError('Receptet har ogiltig typ för "tips".');
  }

  if (
    row.default_rating !== undefined &&
    row.default_rating !== null &&
    (typeof row.default_rating !== 'number' || !Number.isFinite(row.default_rating))
  ) {
    throw new RecipeValidationError(`Receptet har ogiltig typ för "default_rating".`);
  }
}

/**
 * Identifierar innehålls- och modellavvikelser på en befintlig databasrad
 * utan att ändra eller filtrera bort receptet.
 */
export function inspectRecipeRowDomainIssues(
  row: RecipeRow,
  ingredients: Ingredient[],
  ingredientWarnings: string[] = []
): string[] {
  const warnings: string[] = [...ingredientWarnings];

  if (!isMainCategory(row.category)) {
    warnings.push('okänd huvudkategori');
  } else {
    const catInfo = findCategoryByValue(row.category);
    if (catInfo && row.subcategory &&
        !catInfo.subcategoryOptions.some(({ value }) => value === row.subcategory) &&
        !catInfo.legacySubcategories.some(({ value }) => value === row.subcategory)) {
      warnings.push(
        'underkategorin matchar inte huvudkategorin'
      );
    }
  }

  if (!isOccasionArray(row.occasions)) {
    warnings.push('okända tillfällen');
  }

  if (!isDifficulty(row.difficulty)) {
    warnings.push('okänd svårighetsgrad');
  }

  if (!isRecipeServings(row.servings)) {
    warnings.push('ogiltigt portionsantal');
  }

  if (!isRecipeTime(row.prep_time_minutes)) {
    warnings.push('ogiltig förberedelsetid');
  }

  if (!isRecipeTime(row.cook_time_minutes)) {
    warnings.push('ogiltig tillagningstid');
  }

  if (!isRecipeTime(row.total_time_minutes)) {
    warnings.push('ogiltig totaltid');
  }
  if (row.total_time_minutes !== row.prep_time_minutes + row.cook_time_minutes) {
    warnings.push('totaltiden motsvarar inte summan av förberedelsetid och tillagningstid');
  }

  if (
    row.default_rating !== null &&
    row.default_rating !== undefined &&
    (!Number.isInteger(row.default_rating) || row.default_rating < 1 || row.default_rating > 5)
  ) {
    warnings.push('standardbetyget måste vara ett heltal mellan 1 och 5');
  }

  if (!row.created_at.trim() || Number.isNaN(Date.parse(row.created_at))) {
    warnings.push('ogiltigt skapandedatum');
  }

  if (ingredients.length === 0) {
    warnings.push('ingredienser saknas');
  }

  if (row.instructions.length === 0 || row.instructions.some((step) => !step.trim())) {
    warnings.push('tomt eller saknat tillagningssteg');
  }

  return warnings;
}

/**
 * Validerar receptdata strikt innan sparning (CREATE/UPDATE) mot databasen.
 */
export function validateRecipeForWrite(
  recipe: RecipeWriteInput,
  existing?: Pick<Recipe, 'id'> & RecipeClassification,
): void {
  if (!isPlainObject(recipe) || typeof recipe.id !== 'string' || !recipe.id.trim()) {
    throw new RecipeValidationError('Receptets ID saknas.');
  }
  if (
    typeof recipe.createdAt !== 'string' ||
    !recipe.createdAt.trim() ||
    Number.isNaN(Date.parse(recipe.createdAt))
  ) {
    throw new RecipeValidationError('Receptet saknar ett giltigt skapandedatum.');
  }
  validateRecipeWriteData(recipe, existing?.id === recipe.id ? existing : undefined);
}

export function isValidRecipeImageUrl(value: string): boolean {
  if (!value || /[\s\\]/.test(value) || value.startsWith('//') || /^[?#]/.test(value)) return false;
  try {
    const hasProtocol = /^[a-z][a-z0-9+.-]*:/i.test(value);
    if (hasProtocol && !/^https?:\/\/[^/]/i.test(value)) return false;
    const url = hasProtocol ? new URL(value) : new URL(value, 'https://recipe-image.invalid/');
    return (url.protocol === 'https:' || url.protocol === 'http:') &&
      !url.username && !url.password;
  } catch {
    return false;
  }
}

export function validateRecipeWriteData(
  recipe: Omit<RecipeWriteData, 'category'> & { category: string },
  existing?: RecipeClassification,
  awaitingImageUpload = false,
): asserts recipe is RecipeWriteData {
  if (!isPlainObject(recipe)) {
    throw new RecipeValidationError('Receptdata saknas eller har fel format.');
  }

  if (typeof recipe.title !== 'string' || !recipe.title.trim()) {
    throw new RecipeValidationError('Receptet måste ha en titel.', 'title');
  }
  if (typeof recipe.slug !== 'string' || !/^[a-z0-9][a-z0-9_-]*$/i.test(recipe.slug)) {
    throw new RecipeValidationError('Ange en slug med bokstäver a–z, siffror, bindestreck eller understreck.', 'slug');
  }
  if (typeof recipe.description !== 'string' || !recipe.description.trim()) {
    throw new RecipeValidationError('Receptet måste ha en beskrivning.', 'description');
  }
  if (typeof recipe.imageUrl !== 'string' ||
      !(awaitingImageUpload && recipe.imageUrl === '') && !isValidRecipeImageUrl(recipe.imageUrl.trim())) {
    throw new RecipeValidationError('Ange en relativ bildsökväg eller en giltig HTTP- eller HTTPS-adress.', 'imageUrl');
  }
  if (typeof recipe.imageAlt !== 'string') {
    throw new RecipeValidationError('Bildens alt-text måste vara en textsträng.', 'imageAlt');
  }
  const categoryInfo = findCategoryByValue(recipe.category);
  if (!categoryInfo) {
    throw new RecipeValidationError('Välj en giltig huvudkategori.', 'category');
  }
  if (typeof recipe.subcategory !== 'string' || !recipe.subcategory.trim()) {
    throw new RecipeValidationError('Välj en underkategori.', 'subcategory');
  }

  // Äldre värden får följa med när samma recept behåller sin klassificering.
  const keepLegacy = existing?.category === recipe.category && existing.subcategory === recipe.subcategory &&
    categoryInfo.legacySubcategories.some(({ value }) => value === recipe.subcategory);
  if (!keepLegacy && !categoryInfo.subcategoryOptions.some(({ value }) => value === recipe.subcategory)) {
    throw new RecipeValidationError(
      'Välj en underkategori som hör till huvudkategorin.',
      'subcategory'
    );
  }

  if (
    !Array.isArray(recipe.occasions) ||
    recipe.occasions.some((value) => {
      const option = typeof value === 'string' ? findOccasionByValue(value) : undefined;
      // Ett äldre tillfälle får bara följa med om det redan finns på receptet.
      return !option || (option.value !== value && !existing?.occasions.includes(value));
    })
  ) {
    throw new RecipeValidationError('Receptet innehåller ogiltiga tillfällen.', 'occasions');
  }

  if (typeof recipe.difficulty !== 'string' || !isDifficulty(recipe.difficulty)) {
    throw new RecipeValidationError('Välj en giltig svårighetsgrad.', 'difficulty');
  }
  if (typeof recipe.isFeatured !== 'boolean') {
    throw new RecipeValidationError('Fältet för utvalt recept (isFeatured) måste vara sant eller falskt.');
  }

  if (!isRecipeTime(recipe.prepTimeMinutes)) {
    throw new RecipeValidationError('Förberedelsetid måste vara ett heltal mellan 0 och 2 147 483 647 minuter.', 'prepTimeMinutes');
  }
  if (!isRecipeTime(recipe.cookTimeMinutes)) {
    throw new RecipeValidationError('Tillagningstid måste vara ett heltal mellan 0 och 2 147 483 647 minuter.', 'cookTimeMinutes');
  }
  if (!isRecipeTime(recipe.totalTimeMinutes)) {
    throw new RecipeValidationError('Totaltid måste vara ett heltal mellan 0 och 2 147 483 647 minuter.');
  }
  if (recipe.totalTimeMinutes !== recipe.prepTimeMinutes + recipe.cookTimeMinutes) {
    throw new RecipeValidationError('Totaltiden måste vara summan av förberedelsetiden och tillagningstiden.');
  }

  if (!isRecipeServings(recipe.servings)) {
    throw new RecipeValidationError('Antal portioner måste vara ett heltal mellan 1 och 2 147 483 647.', 'servings');
  }

  if (!Array.isArray(recipe.ingredients) || recipe.ingredients.length === 0) {
    throw new RecipeValidationError('Receptet måste innehålla minst en ingrediens.', 'ingredients');
  }
  try {
    parseAndValidateIngredients(recipe.ingredients, { strict: true });
  } catch (error) {
    if (error instanceof RecipeValidationError) {
      throw new RecipeValidationError(error.message, 'ingredients');
    }
    throw error;
  }

  if (!Array.isArray(recipe.instructions) || recipe.instructions.length === 0) {
    throw new RecipeValidationError('Receptet måste innehålla minst ett tillagningssteg.', 'instructions');
  }
  if (recipe.instructions.some((step) => typeof step !== 'string' || !step.trim())) {
    throw new RecipeValidationError('Samtliga tillagningssteg måste innehålla giltig text.', 'instructions');
  }

  if (
    recipe.servingTips !== undefined &&
    recipe.servingTips !== null &&
    typeof recipe.servingTips !== 'string'
  ) {
    throw new RecipeValidationError('Serveringstips måste anges som text.', 'servingTips');
  }
  if (recipe.tips !== undefined && recipe.tips !== null && typeof recipe.tips !== 'string') {
    throw new RecipeValidationError('Tips måste anges som text.', 'tips');
  }

  if (
    recipe.defaultRating !== undefined &&
    recipe.defaultRating !== null &&
    (typeof recipe.defaultRating !== 'number' ||
      !Number.isInteger(recipe.defaultRating) ||
      recipe.defaultRating < 1 ||
      recipe.defaultRating > 5)
  ) {
    throw new RecipeValidationError('Standardbetyg måste vara ett heltal mellan 1 och 5.');
  }

  if (recipe.importedFromUrl !== undefined && recipe.importedFromUrl !== null) {
    if (typeof recipe.importedFromUrl !== 'string') {
      throw new RecipeValidationError('Privat källadress måste vara en textsträng.', 'importedFromUrl');
    }
    if (recipe.importedFromUrl.trim()) {
      const urlCheck = validateRecipeUrl(recipe.importedFromUrl);
      if (!urlCheck.valid) {
        throw new RecipeValidationError(
          urlCheck.error || 'Privat källadress måste vara en giltig HTTP- eller HTTPS-adress.',
          'importedFromUrl'
        );
      }
    }
  }

  if (recipe.tagIds !== undefined && !isRecipeTagList(recipe.tagIds)) {
    throw new RecipeValidationError('Recepttaggar måste vara en lista med giltiga tagg-ID:n.', 'tagIds');
  }
}

// Konverterar ett recept från camelCase till snake_case
export function normalizeRecipeTips(tips: string | null | undefined): string | null {
  return tips?.trim() || null;
}

export function mapRecipeToRow(recipe: RecipeWriteInput): RecipeInsert {
  return {
    id: recipe.id,
    slug: recipe.slug,
    title: recipe.title,
    description: recipe.description,
    category: recipe.category,
    subcategory: recipe.subcategory,
    occasions: recipe.occasions,
    ...(recipe.tagIds === undefined ? {} : { tag_ids: recipe.tagIds }),
    prep_time_minutes: recipe.prepTimeMinutes,
    cook_time_minutes: recipe.cookTimeMinutes,
    total_time_minutes: recipe.totalTimeMinutes,
    servings: recipe.servings,
    difficulty: recipe.difficulty,
    image_url: recipe.imageUrl,
    image_alt: recipe.imageAlt,
    is_featured: recipe.isFeatured,
    ingredients: recipe.ingredients.map(({ id, name, amount, unit }) => {
      const ingredient: Pick<Ingredient, 'id' | 'name' | 'amount' | 'unit'> = { id, name };
      if (amount !== undefined) ingredient.amount = amount;
      if (unit !== undefined) ingredient.unit = unit;
      return ingredient;
    }),
    instructions: recipe.instructions,
    serving_tips: recipe.servingTips ?? null,
    ...(recipe.tips === undefined ? {} : { tips: normalizeRecipeTips(recipe.tips) }),
    default_rating: recipe.defaultRating ?? null,
    created_at: recipe.createdAt,
  };
}

// Förbereder receptets interna källa för den skyddade tabellen
export function mapRecipeSourceToRow(recipe: RecipeWriteInput): RecipeSourceInsert | null {
  if (!recipe.importedFromUrl?.trim()) {
    return null;
  }

  return {
    recipe_id: recipe.id,
    imported_from_url: recipe.importedFromUrl.trim(),
  };
}

// Konverterar och validerar en privat receptkälla från databasformat
export function mapRowToRecipeSource(row: RecipeSourceRow): RecipeSource {
  if (
    !isPlainObject(row) ||
    typeof row.recipe_id !== 'string' ||
    !row.recipe_id.trim() ||
    typeof row.imported_from_url !== 'string' ||
    !validateRecipeUrl(row.imported_from_url).valid
  ) {
    throw new RecipeValidationError('Ogiltig privat receptkälla från databasen.');
  }

  return {
    recipeId: row.recipe_id,
    importedFromUrl: row.imported_from_url,
  };
}

// Konverterar och validerar ett recept från snake_case till camelCase
export function mapRowToRecipe(row: RecipeRow): Recipe {
  assertRecipeRowStructure(row);
  const tagIds = row.tag_ids === undefined ? [] : row.tag_ids;
  if (!isRecipeTagList(tagIds)) {
    throw new RecipeValidationError('Receptet har en ogiltig lista med tagg-ID:n.', 'tagIds');
  }
  const { ingredients, qualityWarnings } = parseAndValidateIngredients(row.ingredients, {
    strict: false,
  });

  const domainWarnings = inspectRecipeRowDomainIssues(row, ingredients, qualityWarnings);
  if (domainWarnings.length > 0) {
    console.warn(
      `[recipeMapper] Kvalitetsavvikelse i recept: ${domainWarnings.join('; ')}.`
    );
  }

  // Använder verkliga typvakter när värdet är giltigt; vid avvikelse i befintlig data
  // bevaras värdet oförändrat i väntan på eventuell korrigering i Admin.
  const category: MainCategory = isMainCategory(row.category)
    ? row.category
    : preserveUnverifiedDomainValue<MainCategory>(row.category);

  const occasions: Occasion[] = isOccasionArray(row.occasions)
    ? row.occasions
    : preserveUnverifiedDomainValue<Occasion[]>(row.occasions);

  const difficulty: Difficulty = isDifficulty(row.difficulty)
    ? row.difficulty
    : preserveUnverifiedDomainValue<Difficulty>(row.difficulty);

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    category,
    subcategory: row.subcategory,
    occasions,
    tagIds,
    prepTimeMinutes: row.prep_time_minutes,
    cookTimeMinutes: row.cook_time_minutes,
    totalTimeMinutes: row.total_time_minutes,
    servings: row.servings,
    difficulty,
    imageUrl: row.image_url,
    imageAlt: row.image_alt,
    isFeatured: row.is_featured,
    ingredients,
    instructions: row.instructions,
    servingTips: row.serving_tips ?? undefined,
    tips: row.tips ?? undefined,
    defaultRating: row.default_rating ?? undefined,
    createdAt: row.created_at,
  };
}
