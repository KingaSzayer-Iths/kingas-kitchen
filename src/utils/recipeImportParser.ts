// src/utils/recipeImportParser.ts
// Klientlogik för URL-validering, tolkning av Schema.org/Recipe (JSON-LD),
// XSS-sanering av text/bilder, ingrediensparsning och dubblettkontroll.

import type { Ingredient, Recipe } from '../types/recipe';

export type ImportedRecipeDraft = Partial<Omit<Recipe, 'id' | 'createdAt'>> & {
  title: string;
  description: string;
  ingredients: Ingredient[];
  instructions: string[];
  importedFromUrl: string;
};

export interface ParsedRecipeResult {
  draft: ImportedRecipeDraft;
  missingFields: string[];
}

const KNOWN_UNITS = new Set([
  'kg',
  'hg',
  'g',
  'gram',
  'l',
  'liter',
  'dl',
  'cl',
  'ml',
  'msk',
  'tsk',
  'krm',
  'st',
  'styck',
  'stycken',
  'klyfta',
  'klyftor',
  'burk',
  'burkar',
  'paket',
  'pkt',
  'förpackning',
  'förpackningar',
  'förp',
  'påse',
  'påsar',
  'knippe',
  'knippen',
  'kruka',
  'krukor',
  'skiva',
  'skivor',
  'stjälk',
  'stjälkar',
  'näve',
  'nypa',
  'nypor',
  'droppe',
  'droppar',
  'portion',
  'portioner',
  'port',
  'tbsp',
  'tsp',
  'cup',
  'cups',
  'oz',
  'lb',
  'lbs',
  'clove',
  'cloves',
  'pinch',
  'slice',
  'slices',
  'can',
  'cans',
]);

const UNICODE_FRACTIONS: Record<string, number> = {
  '½': 0.5,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '¼': 0.25,
  '¾': 0.75,
  '⅕': 0.2,
  '⅖': 0.4,
  '⅗': 0.6,
  '⅘': 0.8,
  '⅙': 1 / 6,
  '⅚': 5 / 6,
  '⅛': 0.125,
  '⅜': 0.375,
  '⅝': 0.625,
  '⅞': 0.875,
};

/**
 * Validerar att en inmatad URL är giltig och säker innan den skickas vidare.
 */
export function validateRecipeUrl(rawUrl: string): { valid: boolean; normalizedUrl?: string; error?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Klistra in en webbadress (URL) till ett recept först.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      error: 'Ogiltig webbadress. Kontrollera att länken börjar med https:// eller http://.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      error: 'Endast webbadresser som börjar med https:// eller http:// stöds.',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      valid: false,
      error: 'Webbadresser med inloggningsuppgifter är inte tillåtna.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return {
      valid: false,
      error: 'Lokala eller interna webbadresser är blockerade av säkerhetsskäl.',
    };
  }

  return { valid: true, normalizedUrl: parsed.toString() };
}

/**
 * Normaliserar URL för dubblettjämförelse (tar bort spårningsparametrar och fragment).
 */
export function normalizeUrlForComparison(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    parsed.hash = '';
    const paramsToDrop: string[] = [];
    parsed.searchParams.forEach((_, key) => {
      const lower = key.toLowerCase();
      if (lower.startsWith('utm_') || lower === 'fbclid' || lower === 'gclid') {
        paramsToDrop.push(key);
      }
    });
    paramsToDrop.forEach((key) => parsed.searchParams.delete(key));
    const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${parsed.protocol}//${parsed.hostname.toLowerCase()}${pathname}${parsed.search}`;
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

/**
 * Skapar en URL-vänlig slug från en recepttitel.
 */
export function createRecipeSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[åä]/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Sanerar importerad text mot XSS och HTML-taggar samt avkodar HTML-entiteter säkert.
 */
export function sanitizePlainText(input: unknown): string {
  if (typeof input !== 'string') return '';
  const trimmed = input.trim();
  if (!trimmed) return '';

  // Använd DOMParser för att säkert avkoda entiteter och extrahera enbart textinnehåll
  if (typeof DOMParser !== 'undefined') {
    try {
      const doc = new DOMParser().parseFromString(trimmed, 'text/html');
      const text = doc.body.textContent ?? '';
      return text.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
    } catch {
      // Faller tillbaka till regex nedan
    }
  }

  return trimmed
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Kontrollerar och sanerar en bild-URL (endast http/https tillåts, relativa URL:er löses mot källan).
 */
export function sanitizeImageUrl(rawImage: unknown, baseUrl: string): string | undefined {
  let candidate = '';

  if (typeof rawImage === 'string') {
    candidate = rawImage;
  } else if (Array.isArray(rawImage)) {
    for (const item of rawImage) {
      const resolved = sanitizeImageUrl(item, baseUrl);
      if (resolved) return resolved;
    }
    return undefined;
  } else if (rawImage && typeof rawImage === 'object') {
    const obj = rawImage as Record<string, unknown>;
    if (typeof obj.url === 'string') candidate = obj.url;
    else if (typeof obj.contentUrl === 'string') candidate = obj.contentUrl;
  }

  const trimmed = candidate.trim();
  if (!trimmed) return undefined;

  try {
    const resolvedUrl = new URL(trimmed, baseUrl);
    if (resolvedUrl.protocol !== 'https:' && resolvedUrl.protocol !== 'http:') {
      return undefined;
    }
    return resolvedUrl.toString();
  } catch {
    return undefined;
  }
}

/**
 * Tolkar ISO 8601-varaktighet (t.ex. PT1H30M) eller siffersträng till antal minuter.
 */
export function parseDurationMinutes(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return Math.round(value);
  }
  if (typeof value !== 'string') return undefined;

  const trimmed = value.trim();
  if (!trimmed) return undefined;

  // ISO 8601: t.ex. P0DT1H30M eller PT45M
  const isoMatch = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i.exec(trimmed);
  if (isoMatch) {
    const days = Number(isoMatch[1] || 0);
    const hours = Number(isoMatch[2] || 0);
    const minutes = Number(isoMatch[3] || 0);
    const seconds = Number(isoMatch[4] || 0);
    const total = days * 1440 + hours * 60 + minutes + (seconds > 0 ? Math.ceil(seconds / 60) : 0);
    return total > 0 ? total : 0;
  }

  // Fallback om webbplatsen skickar t.ex. "30" eller "45 min"
  const numMatch = /(\d+)/.exec(trimmed);
  if (numMatch) {
    return Number(numMatch[1]);
  }

  return undefined;
}

/**
 * Tolkar antal portioner från sträng, tal eller array (t.ex. "4 portioner" -> 4).
 */
export function parseServings(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return Math.round(value);
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      const parsed = parseServings(entry);
      if (parsed) return parsed;
    }
    return undefined;
  }
  if (typeof value === 'string') {
    const match = /(\d+)/.exec(value);
    if (match) {
      const parsed = Number(match[1]);
      if (parsed > 0 && parsed <= 100) return parsed;
    }
  }
  return undefined;
}

/**
 * Omvandlar en inledande mängdsträng (heltal, decimal, bråk eller unicode-bråk) till tal.
 */
function parseAmountToken(token: string): number | undefined {
  const cleaned = token.trim().replace(',', '.');
  if (!cleaned) return undefined;

  if (UNICODE_FRACTIONS[cleaned] !== undefined) {
    return UNICODE_FRACTIONS[cleaned];
  }

  // Blandat bråk eller bråktal som "1/2"
  const fracMatch = /^(\d+)\s*\/\s*(\d+)$/.exec(cleaned);
  if (fracMatch) {
    const denom = Number(fracMatch[2]);
    if (denom > 0) {
      return Math.round((Number(fracMatch[1]) / denom) * 100) / 100;
    }
  }

  // Intervall som "1-2" eller "1–2" -> välj första siffran
  const rangeMatch = /^(\d+(?:\.\d+)?)\s*[-–]\s*\d+(?:\.\d+)?$/.exec(cleaned);
  if (rangeMatch) {
    return Number(rangeMatch[1]);
  }

  const num = Number(cleaned);
  if (Number.isFinite(num) && num > 0) {
    return Math.round(num * 100) / 100;
  }

  return undefined;
}

/**
 * Delar upp en enskild ingrediensrad i mängd, enhet och ingrediensnamn.
 */
export function parseIngredientLine(rawLine: string, index: number): Ingredient | null {
  let text = sanitizePlainText(rawLine);
  if (!text) return null;

  // Ta bort eventuellt inledande "ca " eller "ungefär " innan mängd
  text = text.replace(/^(?:ca\.?|cirka|ungefär)\s+/i, '');

  const id = `ing-imp-${Date.now()}-${index}`;

  // Kontrollera sammansatta mängder som "1 ½ dl" eller "1 1/2 msk"
  const unicodeChars = Object.keys(UNICODE_FRACTIONS).join('');
  const compoundRegex = new RegExp(`^(\\d+)\\s*([${unicodeChars}]|\\d+\\/\\d+)\\s+(.+)$`);
  const compoundMatch = compoundRegex.exec(text);

  let amount: number | undefined;
  let rest = text;

  if (compoundMatch) {
    const whole = Number(compoundMatch[1]);
    const frac = parseAmountToken(compoundMatch[2]);
    if (Number.isFinite(whole) && frac !== undefined) {
      amount = Math.round((whole + frac) * 100) / 100;
      rest = compoundMatch[3].trim();
    }
  } else {
    const singleRegex = new RegExp(
      `^([${unicodeChars}]|\\d+(?:[.,]\\d+)?(?:\\s*[-–]\\s*\\d+(?:[.,]\\d+)?)?|\\d+\\/\\d+)\\s+(.+)$`
    );
    const singleMatch = singleRegex.exec(text);
    if (singleMatch) {
      const parsedAmount = parseAmountToken(singleMatch[1]);
      if (parsedAmount !== undefined) {
        amount = parsedAmount;
        rest = singleMatch[2].trim();
      }
    }
  }

  if (amount === undefined) {
    return { id, name: text };
  }

  // Kontrollera om första ordet i resten är en känd enhet
  const parts = rest.split(/\s+/);
  const firstWord = parts[0]?.replace(/[.,:;]+$/, '').toLowerCase();

  if (firstWord && KNOWN_UNITS.has(firstWord) && parts.length > 1) {
    const unit = parts[0].replace(/[.,:;]+$/, '');
    const name = parts.slice(1).join(' ').trim();
    return { id, amount, unit, name };
  }

  return { id, amount, name: rest };
}

/**
 * Extraherar instruktioner och eventuella serveringstips från Schema.org recipeInstructions.
 */
function parseInstructionsAndTips(
  rawInstructions: unknown
): { instructions: string[]; servingTips?: string } {
  const instructions: string[] = [];
  const tipCandidates: string[] = [];

  const collectFromNode = (node: unknown, inServingSection = false) => {
    if (!node) return;

    if (typeof node === 'string') {
      const lines = node
        .split(/\r?\n+/)
        .map((line) => sanitizePlainText(line))
        .filter(Boolean);

      for (const line of lines) {
        if (inServingSection) tipCandidates.push(line);
        else instructions.push(line);
      }
      return;
    }

    if (Array.isArray(node)) {
      node.forEach((item) => collectFromNode(item, inServingSection));
      return;
    }

    if (typeof node === 'object') {
      const record = node as Record<string, unknown>;
      const typeStr = String(record['@type'] || '').toLowerCase();

      if (typeStr.includes('howtosection')) {
        const sectionName = sanitizePlainText(record.name).toLowerCase();
        const isTipsSection = sectionName.includes('serveringstips');
        collectFromNode(record.itemListElement ?? record.steps, isTipsSection);
        return;
      }

      const stepText = sanitizePlainText(record.text ?? record.name);
      if (stepText) {
        if (inServingSection) tipCandidates.push(stepText);
        else instructions.push(stepText);
      }
    }
  };

  collectFromNode(rawInstructions);

  return {
    instructions,
    servingTips: tipCandidates.length > 0 ? tipCandidates.join(' ') : undefined,
  };
}

/**
 * Hittar det första Schema.org Recipe-objektet i en lista av JSON-LD-block.
 */
function findRecipeNode(nodes: unknown[]): Record<string, unknown> | null {
  const isRecipeType = (typeValue: unknown): boolean => {
    if (typeof typeValue === 'string') {
      return /(^|\/|:)recipe$/i.test(typeValue.trim());
    }
    if (Array.isArray(typeValue)) {
      return typeValue.some((entry) => isRecipeType(entry));
    }
    return false;
  };

  const search = (node: unknown): Record<string, unknown> | null => {
    if (!node || typeof node !== 'object') return null;

    if (Array.isArray(node)) {
      for (const item of node) {
        const found = search(item);
        if (found) return found;
      }
      return null;
    }

    const record = node as Record<string, unknown>;
    if (isRecipeType(record['@type'])) {
      return record;
    }

    if (Array.isArray(record['@graph'])) {
      const foundInGraph = search(record['@graph']);
      if (foundInGraph) return foundInGraph;
    }

    return null;
  };

  return search(nodes);
}

/**
 * Bygger ett komplett, validerat receptutkast från serverns JSON-LD-svar.
 */
export function buildImportedRecipeDraft(
  jsonLdObjects: unknown[],
  finalUrl: string,
  fallbackMeta?: { title?: string; description?: string; imageUrl?: string }
): ParsedRecipeResult | null {
  const recipeNode = findRecipeNode(jsonLdObjects);
  if (!recipeNode) return null;

  const missingFields: string[] = [];

  const title =
    sanitizePlainText(recipeNode.name) ||
    sanitizePlainText(fallbackMeta?.title) ||
    '';
  if (!title) missingFields.push('Receptnamn');

  const description =
    sanitizePlainText(recipeNode.description) ||
    sanitizePlainText(fallbackMeta?.description) ||
    '';
  if (!description) missingFields.push('Beskrivning');

  const imageUrl =
    sanitizeImageUrl(recipeNode.image, finalUrl) ||
    sanitizeImageUrl(fallbackMeta?.imageUrl, finalUrl);
  if (!imageUrl) missingFields.push('Receptbild');

  const servings = parseServings(recipeNode.recipeYield);
  if (!servings) missingFields.push('Antal portioner');

  let prepTimeMinutes = parseDurationMinutes(recipeNode.prepTime);
  let cookTimeMinutes = parseDurationMinutes(recipeNode.cookTime);
  const totalTimeMinutes = parseDurationMinutes(recipeNode.totalTime);

  // Om bara totaltid anges, lägg den i tillagningstid så att totaltiden inte tappas bort
  if (
    totalTimeMinutes !== undefined &&
    prepTimeMinutes === undefined &&
    cookTimeMinutes === undefined
  ) {
    prepTimeMinutes = 0;
    cookTimeMinutes = totalTimeMinutes;
  }

  if (prepTimeMinutes === undefined && cookTimeMinutes === undefined) {
    missingFields.push('Tillagningstider');
  }

  // Ingredienser
  const rawIngredients = Array.isArray(recipeNode.recipeIngredient)
    ? recipeNode.recipeIngredient
    : Array.isArray(recipeNode.ingredients)
      ? recipeNode.ingredients
      : [];

  const ingredients = rawIngredients
    .map((line, idx) => parseIngredientLine(String(line ?? ''), idx))
    .filter((item): item is Ingredient => item !== null);

  if (ingredients.length === 0) missingFields.push('Ingredienser');

  // Instruktioner och eventuella serveringstips
  const { instructions, servingTips: sectionTips } = parseInstructionsAndTips(
    recipeNode.recipeInstructions
  );
  if (instructions.length === 0) missingFields.push('Tillagningsinstruktioner');

  const rawTipsField = sanitizePlainText(recipeNode.servingTips ?? recipeNode.recipeNotes);
  const servingTips = rawTipsField || sectionTips || undefined;

  const draft: ImportedRecipeDraft = {
    title,
    slug: title ? createRecipeSlug(title) : '',
    description,
    imageUrl,
    imageAlt: title ? `Receptbild för ${title}` : '',
    servings,
    prepTimeMinutes,
    cookTimeMinutes,
    totalTimeMinutes:
      totalTimeMinutes ??
      ((prepTimeMinutes ?? 0) + (cookTimeMinutes ?? 0) || undefined),
    ingredients,
    instructions,
    servingTips,
    importedFromUrl: finalUrl,
  };

  return { draft, missingFields };
}

/**
 * Kontrollerar om ett importerat recept redan verkar finnas i användarens samling.
 */
export function findDuplicateRecipe(
  draft: ImportedRecipeDraft,
  existingRecipes: Recipe[]
): Recipe | null {
  const normalizedDraftUrl = normalizeUrlForComparison(draft.importedFromUrl);
  const draftSlug = (draft.slug || createRecipeSlug(draft.title)).toLowerCase();
  const draftTitle = draft.title.trim().toLowerCase();

  for (const recipe of existingRecipes) {
    if (
      recipe.importedFromUrl &&
      normalizeUrlForComparison(recipe.importedFromUrl) === normalizedDraftUrl
    ) {
      return recipe;
    }

    if (draftSlug && recipe.slug.toLowerCase() === draftSlug) {
      return recipe;
    }

    if (draftTitle && recipe.title.trim().toLowerCase() === draftTitle) {
      return recipe;
    }
  }

  return null;
}
