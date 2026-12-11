// PostgreSQL-kolumnerna för minuter och portioner använder integer.
export const MAX_RECIPE_INTEGER = 2_147_483_647;

export function isRecipeTime(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_RECIPE_INTEGER;
}

export function isRecipeServings(value: unknown): value is number {
  return isRecipeTime(value) && value > 0;
}
