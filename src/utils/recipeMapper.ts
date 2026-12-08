// src/utils/recipeMapper.ts
// Konvertering och runtime-validering mellan applikationens receptmodell (camelCase)
// och Supabase-databasens format (snake_case).

import { CATEGORIES } from '../data/categories';
import { OCCASIONS } from '../data/occasions';
import { validateRecipeUrl } from './recipeImportParser';
import type {
  Recipe,
  RecipeSource,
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

const VALID_MAIN_CATEGORIES = new Set<string>(CATEGORIES.map((category) => category.name));
const VALID_OCCASIONS = new Set<string>(OCCASIONS.map((occasion) => occasion.name));
const VALID_DIFFICULTIES: readonly Difficulty[] = ['Lätt', 'Medel', 'Avancerad'];

export class RecipeValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RecipeValidationError';
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isMainCategory(value: string): value is MainCategory {
  return VALID_MAIN_CATEGORIES.has(value);
}

function isOccasion(value: string): value is Occasion {
  return VALID_OCCASIONS.has(value);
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
  recipeId: string,
  options: { strict: boolean }
): { ingredients: Ingredient[]; qualityWarnings: string[] } {
  if (!Array.isArray(rawIngredients)) {
    throw new RecipeValidationError(
      `Ogiltig ingredienslista för recept "${recipeId}".`
    );
  }

  const seenIds = new Set<string>();
  const qualityWarnings: string[] = [];

  const ingredients = rawIngredients.map((item, index) => {
    if (!isPlainObject(item)) {
      throw new RecipeValidationError(
        `Ogiltigt ingrediensobjekt på rad ${index + 1} i recept "${recipeId}".`
      );
    }

    if (typeof item.id !== 'string' || !item.id.trim()) {
      throw new RecipeValidationError(
        `Ingrediens på rad ${index + 1} saknar giltigt ID i recept "${recipeId}".`
      );
    }

    const normalizedIngId = item.id.trim();
    if (seenIds.has(normalizedIngId)) {
      if (options.strict) {
        throw new RecipeValidationError(
          `Ingrediens-ID "${normalizedIngId}" förekommer flera gånger i receptet.`
        );
      }
      qualityWarnings.push(`duplicerat ingrediens-ID "${normalizedIngId}"`);
    }
    seenIds.add(normalizedIngId);

    if (typeof item.name !== 'string') {
      throw new RecipeValidationError(
        `Ingrediens på rad ${index + 1} saknar giltig texttyp för namn i recept "${recipeId}".`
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
          `Ingrediens "${item.name}" har ogiltig mängd i recept "${recipeId}".`
        );
      }
      if (item.amount < 0) {
        if (options.strict) {
          throw new RecipeValidationError(
            `Ingrediens "${item.name}" får inte ha negativ mängd.`
          );
        }
        qualityWarnings.push(`negativ mängd på ingrediens "${item.id}"`);
      }
      amount = item.amount;
    }

    let unit: string | undefined;
    if (item.unit !== undefined && item.unit !== null) {
      if (typeof item.unit !== 'string') {
        throw new RecipeValidationError(
          `Ingrediens "${item.name}" har ogiltig enhet i recept "${recipeId}".`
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
        `Recept "${row.id}" har ogiltig datatyp för "${field}".`
      );
    }
  }

  if (!isStringArray(row.occasions)) {
    throw new RecipeValidationError(`Recept "${row.id}" har ogiltig lista för "occasions".`);
  }

  if (!isStringArray(row.instructions)) {
    throw new RecipeValidationError(`Recept "${row.id}" har ogiltig lista för "instructions".`);
  }

  if (typeof row.is_featured !== 'boolean') {
    throw new RecipeValidationError(`Recept "${row.id}" har ogiltig typ för "is_featured".`);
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
        `Recept "${row.id}" har ogiltigt siffervärde för "${field}".`
      );
    }
  }

  if (
    row.serving_tips !== undefined &&
    row.serving_tips !== null &&
    typeof row.serving_tips !== 'string'
  ) {
    throw new RecipeValidationError(`Recept "${row.id}" har ogiltig typ för "serving_tips".`);
  }

  if (
    row.default_rating !== undefined &&
    row.default_rating !== null &&
    (typeof row.default_rating !== 'number' || !Number.isFinite(row.default_rating))
  ) {
    throw new RecipeValidationError(`Recept "${row.id}" har ogiltig typ för "default_rating".`);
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
    warnings.push(`okänd huvudkategori "${row.category}"`);
  } else {
    const catInfo = CATEGORIES.find((c) => c.name === row.category);
    if (catInfo && row.subcategory && !catInfo.subcategories.includes(row.subcategory)) {
      warnings.push(
        `underkategori "${row.subcategory}" matchar inte standardlistan för "${row.category}"`
      );
    }
  }

  const unknownOccasions = row.occasions.filter((occ) => !isOccasion(occ));
  if (unknownOccasions.length > 0) {
    warnings.push(`okända tillfällen (${unknownOccasions.join(', ')})`);
  }

  if (!isDifficulty(row.difficulty)) {
    warnings.push(`okänd svårighetsgrad "${row.difficulty}"`);
  }

  if (!Number.isInteger(row.servings) || row.servings <= 0) {
    warnings.push(`ogiltigt portionsantal (${row.servings})`);
  }

  if (!Number.isInteger(row.prep_time_minutes) || row.prep_time_minutes < 0) {
    warnings.push(`ogiltig förberedelsetid (${row.prep_time_minutes})`);
  }

  if (!Number.isInteger(row.cook_time_minutes) || row.cook_time_minutes < 0) {
    warnings.push(`ogiltig tillagningstid (${row.cook_time_minutes})`);
  }

  if (!Number.isInteger(row.total_time_minutes) || row.total_time_minutes < 0) {
    warnings.push(`ogiltig totaltid (${row.total_time_minutes})`);
  }
  if (row.total_time_minutes !== row.prep_time_minutes + row.cook_time_minutes) {
    warnings.push('totaltiden motsvarar inte summan av förberedelsetid och tillagningstid');
  }

  if (
    row.default_rating !== null &&
    row.default_rating !== undefined &&
    (!Number.isInteger(row.default_rating) || row.default_rating < 1 || row.default_rating > 5)
  ) {
    warnings.push(`standardbetyg (${row.default_rating}) måste vara ett heltal mellan 1 och 5`);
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
export function validateRecipeForWrite(recipe: Recipe): void {
  if (!isPlainObject(recipe)) {
    throw new RecipeValidationError('Receptdata saknas eller har fel format.');
  }

  if (typeof recipe.id !== 'string' || !recipe.id.trim()) {
    throw new RecipeValidationError('Receptets ID saknas.');
  }
  if (typeof recipe.slug !== 'string' || !recipe.slug.trim()) {
    throw new RecipeValidationError('Receptet måste ha en giltig URL-adress (slug).');
  }
  if (typeof recipe.title !== 'string' || !recipe.title.trim()) {
    throw new RecipeValidationError('Receptet måste ha en titel.');
  }
  if (typeof recipe.description !== 'string' || !recipe.description.trim()) {
    throw new RecipeValidationError('Receptet måste ha en beskrivning.');
  }
  if (typeof recipe.category !== 'string' || !isMainCategory(recipe.category)) {
    throw new RecipeValidationError(`Ogiltig huvudkategori: "${String(recipe.category)}".`);
  }
  if (typeof recipe.subcategory !== 'string' || !recipe.subcategory.trim()) {
    throw new RecipeValidationError('Receptet måste ha en underkategori.');
  }

  const categoryInfo = CATEGORIES.find((c) => c.name === recipe.category);
  if (categoryInfo && !categoryInfo.subcategories.includes(recipe.subcategory)) {
    throw new RecipeValidationError(
      `Underkategorin "${recipe.subcategory}" hör inte till huvudkategorin "${recipe.category}".`
    );
  }

  if (
    !Array.isArray(recipe.occasions) ||
    recipe.occasions.some((occ) => typeof occ !== 'string' || !isOccasion(occ))
  ) {
    throw new RecipeValidationError('Receptet innehåller ogiltiga tillfällen.');
  }

  if (typeof recipe.difficulty !== 'string' || !isDifficulty(recipe.difficulty)) {
    throw new RecipeValidationError(`Ogiltig svårighetsgrad: "${String(recipe.difficulty)}".`);
  }
  if (typeof recipe.imageUrl !== 'string' || !recipe.imageUrl.trim()) {
    throw new RecipeValidationError('Receptet måste ha en bildsökväg.');
  }
  if (typeof recipe.imageAlt !== 'string') {
    throw new RecipeValidationError('Bildens alt-text måste vara en textsträng.');
  }
  if (typeof recipe.isFeatured !== 'boolean') {
    throw new RecipeValidationError('Fältet för utvalt recept (isFeatured) måste vara sant eller falskt.');
  }

  if (
    typeof recipe.prepTimeMinutes !== 'number' ||
    !Number.isInteger(recipe.prepTimeMinutes) ||
    recipe.prepTimeMinutes < 0
  ) {
    throw new RecipeValidationError('Förberedelsetid måste vara ett icke-negativt heltal.');
  }
  if (
    typeof recipe.cookTimeMinutes !== 'number' ||
    !Number.isInteger(recipe.cookTimeMinutes) ||
    recipe.cookTimeMinutes < 0
  ) {
    throw new RecipeValidationError('Tillagningstid måste vara ett icke-negativt heltal.');
  }
  if (
    typeof recipe.totalTimeMinutes !== 'number' ||
    !Number.isInteger(recipe.totalTimeMinutes) ||
    recipe.totalTimeMinutes < 0
  ) {
    throw new RecipeValidationError('Totaltid måste vara ett icke-negativt heltal.');
  }
  if (recipe.totalTimeMinutes !== recipe.prepTimeMinutes + recipe.cookTimeMinutes) {
    throw new RecipeValidationError('Totaltiden måste vara summan av förberedelsetiden och tillagningstiden.');
  }

  if (
    typeof recipe.servings !== 'number' ||
    !Number.isInteger(recipe.servings) ||
    recipe.servings <= 0
  ) {
    throw new RecipeValidationError('Antal portioner måste vara ett positivt heltal.');
  }

  if (!Array.isArray(recipe.ingredients) || recipe.ingredients.length === 0) {
    throw new RecipeValidationError('Receptet måste innehålla minst en ingrediens.');
  }
  parseAndValidateIngredients(recipe.ingredients, recipe.id, { strict: true });

  if (!Array.isArray(recipe.instructions) || recipe.instructions.length === 0) {
    throw new RecipeValidationError('Receptet måste innehålla minst ett tillagningssteg.');
  }
  if (recipe.instructions.some((step) => typeof step !== 'string' || !step.trim())) {
    throw new RecipeValidationError('Samtliga tillagningssteg måste innehålla giltig text.');
  }

  if (
    recipe.servingTips !== undefined &&
    recipe.servingTips !== null &&
    typeof recipe.servingTips !== 'string'
  ) {
    throw new RecipeValidationError('Serveringstips måste anges som text.');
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

  if (
    typeof recipe.createdAt !== 'string' ||
    !recipe.createdAt.trim() ||
    Number.isNaN(Date.parse(recipe.createdAt))
  ) {
    throw new RecipeValidationError('Receptet saknar ett giltigt skapandedatum.');
  }

  if (recipe.importedFromUrl !== undefined && recipe.importedFromUrl !== null) {
    if (typeof recipe.importedFromUrl !== 'string') {
      throw new RecipeValidationError('Privat källadress måste vara en textsträng.');
    }
    if (recipe.importedFromUrl.trim()) {
      const urlCheck = validateRecipeUrl(recipe.importedFromUrl);
      if (!urlCheck.valid) {
        throw new RecipeValidationError(
          urlCheck.error || 'Privat källadress måste vara en giltig HTTP- eller HTTPS-adress.'
        );
      }
    }
  }
}

// Konverterar ett recept från camelCase till snake_case
export function mapRecipeToRow(recipe: Recipe): RecipeInsert {
  return {
    id: recipe.id,
    slug: recipe.slug,
    title: recipe.title,
    description: recipe.description,
    category: recipe.category,
    subcategory: recipe.subcategory,
    occasions: recipe.occasions,
    prep_time_minutes: recipe.prepTimeMinutes,
    cook_time_minutes: recipe.cookTimeMinutes,
    total_time_minutes: recipe.totalTimeMinutes,
    servings: recipe.servings,
    difficulty: recipe.difficulty,
    image_url: recipe.imageUrl,
    image_alt: recipe.imageAlt,
    is_featured: recipe.isFeatured,
    ingredients: recipe.ingredients.map((ingredient) => ({
      ...ingredient,
    })),
    instructions: recipe.instructions,
    serving_tips: recipe.servingTips ?? null,
    default_rating: recipe.defaultRating ?? null,
    created_at: recipe.createdAt,
  };
}

// Förbereder receptets interna källa för den skyddade tabellen
export function mapRecipeSourceToRow(recipe: Recipe): RecipeSourceInsert | null {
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
  const { ingredients, qualityWarnings } = parseAndValidateIngredients(row.ingredients, row.id, {
    strict: false,
  });

  const domainWarnings = inspectRecipeRowDomainIssues(row, ingredients, qualityWarnings);
  if (domainWarnings.length > 0) {
    console.warn(
      `[recipeMapper] Kvalitetsavvikelse i recept "${row.id}" (${row.slug}): ${domainWarnings.join('; ')}.`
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
    defaultRating: row.default_rating ?? undefined,
    createdAt: row.created_at,
  };
}
