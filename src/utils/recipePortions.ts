export function isValidBaseServings(servings: number) {
  return Number.isSafeInteger(servings) && servings >= 1;
}

export function getPortionLimits(baseServings: number) {
  const initial = isValidBaseServings(baseServings) ? baseServings : 1;
  return { initial, max: Math.max(100, initial) };
}

export function parsePortions(value: string) {
  const text = value.trim();
  return /^\d+$/.test(text) ? Number(text) : undefined;
}

export function resolvePortionDraft(value: string, previous: number, max: number) {
  const portions = parsePortions(value);
  return portions === undefined ? previous : Math.min(max, Math.max(1, portions));
}

export function scaleIngredientAmount(amount: number | undefined, servings: number, baseServings: number) {
  if (amount === undefined || !isValidBaseServings(baseServings)) return amount;
  return amount * (servings / baseServings);
}

const ingredientAmountFormat = new Intl.NumberFormat('sv-SE', {
  maximumFractionDigits: 2,
  useGrouping: false,
});

export function formatIngredientAmount(amount: number) {
  return ingredientAmountFormat.format(amount);
}
