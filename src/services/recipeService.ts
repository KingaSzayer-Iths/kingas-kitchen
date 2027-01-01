// src/services/recipeService.ts
// Databastjänst för recept och skyddade receptkällor via befintlig Supabase-klient.

import { supabase } from '../lib/supabase';
import { requireAdminSession } from '../lib/adminAuth';
import {
  mapRowToRecipe,
  mapRecipeToRow,
  mapRowToRecipeSource,
  validateRecipeForWrite,
  RecipeValidationError,
} from '../utils/recipeMapper';
import type { Recipe, RecipeClassification, RecipeSource, RecipeWriteInput } from '../types/recipe';

const DEFAULT_PAGE_SIZE = 500;
const MAX_PAGINATION_PAGES = 200;
// Kolumnlistan begränsar vilka uppgifter som kan lämna den publika läsvägen.
const PUBLIC_RECIPE_COLUMNS = `
  id, slug, title, description, category, subcategory, occasions, tag_ids,
  prep_time_minutes, cook_time_minutes, total_time_minutes, servings,
  difficulty, image_url, image_alt, is_featured, ingredients, instructions,
  serving_tips, tips, default_rating, created_at
`;

export type RecipeServiceErrorCode =
  | 'FETCH_FAILED'
  | 'CREATE_FAILED'
  | 'UPDATE_FAILED'
  | 'DELETE_FAILED'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'INVALID_DATA'
  | 'CONFIRMED_INVALID_RESPONSE'
  | 'UNCERTAIN_RESULT';

export class RecipeServiceError extends Error {
  readonly code: RecipeServiceErrorCode;

  constructor(code: RecipeServiceErrorCode, message: string) {
    super(message);
    this.name = 'RecipeServiceError';
    this.code = code;
  }
}

type WriteFailureCode = 'CREATE_FAILED' | 'UPDATE_FAILED' | 'DELETE_FAILED';

// Kända SQLSTATE-koder för avvisade eller återställda skrivningar.
const confirmedWriteRejectionCodes = new Set(['22001', '23503', '40001', '40P01', 'P0001']);

function classifySupabaseWriteError(
  error: { code?: string },
  fallbackCode: WriteFailureCode,
  fallbackMessage: string,
  uncertainMessage: string
): RecipeServiceError {
  if (error.code === '42501') {
    return new RecipeServiceError('FORBIDDEN', 'Administratörsbehörighet krävs.');
  }
  if (error.code === 'P0002') {
    return new RecipeServiceError('NOT_FOUND', 'Receptet kunde inte hittas.');
  }
  if (error.code === '23505') {
    return new RecipeServiceError(
      'INVALID_DATA',
      'Det finns redan ett recept med samma ID eller webbadress (slug).'
    );
  }
  if (error.code === '22P02' || error.code === '23502' || error.code === '23514') {
    return new RecipeServiceError(
      'INVALID_DATA',
      'Receptdata är ogiltiga eller saknar obligatoriska fält.'
    );
  }
  if (error.code && confirmedWriteRejectionCodes.has(error.code)) {
    return new RecipeServiceError(fallbackCode, fallbackMessage);
  }

  return new RecipeServiceError('UNCERTAIN_RESULT', uncertainMessage);
}

type WriteRpcResponse<T> = { data: T | null; error: { code?: string } | null; status: number };

async function runWriteRpc<T>(
  request: () => PromiseLike<WriteRpcResponse<T>>,
  fallbackCode: WriteFailureCode,
  fallbackMessage: string,
  uncertainMessage: string
): Promise<T | null> {
  let response: WriteRpcResponse<T>;
  try {
    response = await request();
  } catch {
    console.error(fallbackMessage, 'UNCERTAIN_RESULT');
    throw new RecipeServiceError('UNCERTAIN_RESULT', uncertainMessage);
  }

  if (response.error) {
    // Ett lyckat HTTP-svar med en oläsbar kropp hanteras som ett ogiltigt skrivsvar.
    if (response.status >= 200 && response.status < 300) {
      return null;
    }

    const failure = classifySupabaseWriteError(
      response.error, fallbackCode, fallbackMessage, uncertainMessage
    );
    console.error(fallbackMessage, failure.code);
    throw failure;
  }

  return response.data;
}

function classifySupabaseReadError(
  error: { code?: string },
  fallbackMessage: string
): RecipeServiceError {
  if (error.code === '42501') {
    return new RecipeServiceError('FORBIDDEN', 'Administratörsbehörighet krävs.');
  }
  return new RecipeServiceError('FETCH_FAILED', fallbackMessage);
}

/**
 * Hjälpfunktion för paginerad hämtning som fortsätter tills servern inte returnerar fler rader
 * eller det totala antalet uppnåtts – även om servern begränsar svaret till färre rader än sidstorleken.
 */
async function fetchAllPaginated<TRow, TItem>(
  fetchPage: (
    from: number,
    to: number
  ) => Promise<{
    data: TRow[] | null;
    count: number | null;
    error: { code?: string } | null;
  }>,
  mapAndDedupeKey: (row: TRow) => { key: string; item: TItem },
  logContext: string,
  readErrorMessage: string,
  invalidDataMessage: string,
  signal?: AbortSignal
): Promise<TItem[]> {
  const collected: TItem[] = [];
  const seenKeys = new Set<string>();
  let from = 0;
  let expectedCount: number | null = null;

  for (let page = 0; page < MAX_PAGINATION_PAGES; page += 1) {
    signal?.throwIfAborted();
    const to = from + DEFAULT_PAGE_SIZE - 1;
    const { data, count, error } = await fetchPage(from, to).catch(() => {
      signal?.throwIfAborted();
      console.error(logContext, 'FETCH_FAILED');
      throw new RecipeServiceError('FETCH_FAILED', readErrorMessage);
    });
    signal?.throwIfAborted();

    if (error) {
      const failure = classifySupabaseReadError(error, readErrorMessage);
      console.error(logContext, failure.code);
      throw failure;
    }

    const rows = data ?? [];
    // Supabase kan ge NaN om Content-Range innehåller ett okänt totalantal (*).
    if (count !== null && Number.isSafeInteger(count) && count >= 0) expectedCount = count;
    if (rows.length === 0) {
      if (expectedCount !== null && from < expectedCount) {
        console.error(logContext, 'Ofullständig paginering.');
        throw new RecipeServiceError('FETCH_FAILED', readErrorMessage);
      }
      return collected;
    }

    for (const row of rows) {
      let mapped: { key: string; item: TItem };
      try {
        mapped = mapAndDedupeKey(row);
      } catch {
        console.error(`${logContext} Valideringsfel vid mappning av databasrad.`);
        throw new RecipeServiceError('INVALID_DATA', invalidDataMessage);
      }

      if (!seenKeys.has(mapped.key)) {
        seenKeys.add(mapped.key);
        collected.push(mapped.item);
      }
    }

    from += rows.length;

    // Om servern angett totalt antal och vi har hämtat fram till/förbi det är hämtningen klar
    if (expectedCount !== null && from >= expectedCount) {
      return collected;
    }
  }

  console.error(`${logContext} Max antal sidor överskreds under paginering.`);
  throw new RecipeServiceError('FETCH_FAILED', readErrorMessage);
}

// READ – Hämtar hela publika receptsamlingen från Supabase (utan privata receptkällor)
export async function getRecipes(): Promise<Recipe[]> {
  return fetchAllPaginated(
    async (from, to) => {
      const { data, count, error } = await supabase
        .from('recipes')
        .select(PUBLIC_RECIPE_COLUMNS, { count: 'exact' })
        .order('created_at', { ascending: false })
        .order('id', { ascending: true })
        .range(from, to);

      return { data, count, error };
    },
    (row) => {
      const recipe = mapRowToRecipe(row);
      return { key: recipe.id, item: recipe };
    },
    'Fel vid hämtning av recept.',
    'Det gick inte att hämta recepten från databasen.',
    'Receptdata från databasen har ett ogiltigt format.'
  );
}

// READ (Admin) – Hämtar privata interna receptkällor separat för dubblettkontroll
export async function getRecipeSources(signal?: AbortSignal): Promise<RecipeSource[]> {
  try {
    await requireAdminSession();
  } catch {
    throw new RecipeServiceError(
      'FORBIDDEN',
      'Administratörsbehörighet krävs för att hämta privata receptkällor.'
    );
  }

  return fetchAllPaginated(
    async (from, to) => {
      const query = supabase
        .from('recipe_sources')
        .select('recipe_id, imported_from_url', { count: 'exact' })
        .order('recipe_id', { ascending: true })
        .range(from, to);
      const { data, count, error } = await (signal ? query.abortSignal(signal) : query);

      return { data, count, error };
    },
    (row) => {
      const source = mapRowToRecipeSource(row);
      return { key: source.recipeId, item: source };
    },
    'Fel vid hämtning av privata receptkällor.',
    'Det gick inte att hämta privata receptkällor.',
    'En privat receptkälla har ett ogiltigt format.',
    signal
  );
}

// CREATE – Skapar ett recept och eventuell intern receptkälla via PostgreSQL-funktion
export async function createRecipe(recipe: RecipeWriteInput): Promise<Recipe> {
  try {
    await requireAdminSession();
  } catch {
    throw new RecipeServiceError('FORBIDDEN', 'Administratörsbehörighet krävs.');
  }

  try {
    validateRecipeForWrite(recipe);
  } catch (err) {
    console.error('Valideringsfel innan skapande av recept.');
    if (err instanceof RecipeValidationError) {
      throw new RecipeServiceError('INVALID_DATA', err.message);
    }
    throw new RecipeServiceError('INVALID_DATA', 'Receptdata är ogiltiga.');
  }

  const recipeRow = mapRecipeToRow(recipe);
  const sourceUrl = recipe.importedFromUrl?.trim() || null;

  const data = await runWriteRpc(
    () => supabase.rpc('create_recipe', { p_recipe: recipeRow, p_source_url: sourceUrl }),
    'CREATE_FAILED',
    'Det gick inte att skapa receptet.',
    'Det gick inte att bekräfta om receptet skapades. Receptlistan hämtas på nytt för att kontrollera resultatet.'
  );

  if (!data) {
    console.error('Skapande bekräftades av databasen men inget receptsvar returnerades.');
    throw new RecipeServiceError(
      'CONFIRMED_INVALID_RESPONSE',
      'Receptet sparades i databasen, men svaret saknade receptdata. Receptlistan uppdateras från databasen.'
    );
  }

  try {
    if (data.id !== recipe.id) throw new Error('Returnerat ID matchade inte.');
    return mapRowToRecipe(data);
  } catch {
    console.error('Skapande bekräftades av databasen men returnerat receptsvar var ogiltigt.');
    throw new RecipeServiceError(
      'CONFIRMED_INVALID_RESPONSE',
      'Receptet sparades i databasen, men svaret hade ett oväntat format. Receptlistan uppdateras från databasen.'
    );
  }
}

// UPDATE – Uppdaterar ett befintligt recept och eventuell intern källa via PostgreSQL-funktion
export async function updateRecipe(
  recipe: RecipeWriteInput,
  existing?: Pick<Recipe, 'id'> & RecipeClassification,
): Promise<Recipe> {
  try {
    await requireAdminSession();
  } catch {
    throw new RecipeServiceError('FORBIDDEN', 'Administratörsbehörighet krävs.');
  }

  try {
    validateRecipeForWrite(recipe, existing);
  } catch (err) {
    console.error('Valideringsfel innan uppdatering av recept.');
    if (err instanceof RecipeValidationError) {
      throw new RecipeServiceError('INVALID_DATA', err.message);
    }
    throw new RecipeServiceError('INVALID_DATA', 'Receptdata är ogiltiga.');
  }

  const recipeRow = mapRecipeToRow(recipe);
  // Bevarar befintlig källa i databasen om ingen ny adress anges (null)
  const sourceUrl = recipe.importedFromUrl?.trim() || null;

  const data = await runWriteRpc(
    () => supabase.rpc('update_recipe', {
      p_recipe_id: recipe.id,
      p_recipe: recipeRow,
      p_source_url: sourceUrl,
    }),
    'UPDATE_FAILED',
    'Det gick inte att uppdatera receptet.',
    'Det gick inte att bekräfta om ändringen sparades. Receptlistan hämtas på nytt för att kontrollera resultatet.'
  );

  if (!data) {
    console.error('Uppdatering bekräftades av databasen men inget receptsvar returnerades.');
    throw new RecipeServiceError(
      'CONFIRMED_INVALID_RESPONSE',
      'Receptet uppdaterades i databasen, men svaret saknade receptdata. Receptlistan uppdateras från databasen.'
    );
  }

  try {
    if (data.id !== recipe.id) throw new Error('Returnerat ID matchade inte.');
    return mapRowToRecipe(data);
  } catch {
    console.error('Uppdatering bekräftades av databasen men returnerat receptsvar var ogiltigt.');
    throw new RecipeServiceError(
      'CONFIRMED_INVALID_RESPONSE',
      'Receptet uppdaterades i databasen, men svaret hade ett oväntat format. Receptlistan uppdateras från databasen.'
    );
  }
}

// DELETE – Raderar ett recept och eventuell intern källa via PostgreSQL-funktion
export async function deleteRecipe(recipeId: string): Promise<string> {
  try {
    await requireAdminSession();
  } catch {
    throw new RecipeServiceError('FORBIDDEN', 'Administratörsbehörighet krävs.');
  }

  if (!recipeId.trim()) {
    throw new RecipeServiceError('INVALID_DATA', 'Receptets ID saknas.');
  }

  const data = await runWriteRpc(
    () => supabase.rpc('delete_recipe', { p_recipe_id: recipeId }),
    'DELETE_FAILED',
    'Det gick inte att radera receptet.',
    'Det gick inte att bekräfta om receptet raderades. Receptlistan hämtas på nytt för att kontrollera resultatet.'
  );

  if (data !== recipeId) {
    console.error('Radering bekräftades men returnerat ID matchade inte.');
    throw new RecipeServiceError(
      'CONFIRMED_INVALID_RESPONSE',
      'Raderingen besvarades med ett oväntat ID. Receptlistan uppdateras från databasen.'
    );
  }

  return data;
}
