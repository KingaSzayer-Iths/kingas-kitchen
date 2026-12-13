export const FAVORITES_STORAGE_KEY = 'kingas_kitchen_favorites';
export const RATINGS_STORAGE_KEY = 'kingas_kitchen_ratings';

export function isRecipeId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isRating(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5;
}

function parseJson(raw: string | null): unknown {
  try {
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

export function parseFavorites(raw: string | null): string[] {
  const value = parseJson(raw);
  return Array.isArray(value) ? [...new Set(value.filter(isRecipeId))] : [];
}

// Map hanterar även recept-ID:n som har samma namn som egenskaper på Object.
export function parseRatings(raw: string | null): Map<string, number> {
  const value = parseJson(raw);
  const ratings = new Map<string, number>();
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ratings;
  for (const [id, rating] of Object.entries(value)) {
    if (isRecipeId(id) && isRating(rating)) ratings.set(id, rating);
  }
  return ratings;
}

export function readStoredInteraction(key: string): string | null | undefined {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return undefined;
  }
}

export function writeStoredInteraction(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
