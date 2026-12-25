export const recipeTagGroups = [
  { id: 'food-and-everyday', labelSv: 'Mat & vardag' },
  { id: 'cooking-method', labelSv: 'Tillagningssätt' },
  { id: 'season', labelSv: 'Säsong' },
] as const;

export type RecipeTagGroupId = typeof recipeTagGroups[number]['id'];

export const recipeTags = [
  { id: 'vegetarian', groupId: 'food-and-everyday', labelSv: 'Vegetariskt' },
  { id: 'quick-and-easy', groupId: 'food-and-everyday', labelSv: 'Snabbt & enkelt' },
  { id: 'family-friendly', groupId: 'food-and-everyday', labelSv: 'Familjevänligt' },
  { id: 'kid-friendly', groupId: 'food-and-everyday', labelSv: 'Barnvänligt' },
  { id: 'budget-friendly', groupId: 'food-and-everyday', labelSv: 'Budgetvänligt' },
  { id: 'lunchbox', groupId: 'food-and-everyday', labelSv: 'Matlåda' },
  { id: 'freezer-friendly', groupId: 'food-and-everyday', labelSv: 'Frysvänligt' },
  { id: 'make-ahead', groupId: 'food-and-everyday', labelSv: 'Förbereds i förväg' },
  { id: 'oven', groupId: 'cooking-method', labelSv: 'Ugn' },
  { id: 'air-fryer', groupId: 'cooking-method', labelSv: 'Airfryer' },
  { id: 'slow-cooker', groupId: 'cooking-method', labelSv: 'Slow cooker' },
  { id: 'sous-vide', groupId: 'cooking-method', labelSv: 'Sous vide' },
  { id: 'one-pot', groupId: 'cooking-method', labelSv: 'One pot' },
  { id: 'grilled', groupId: 'cooking-method', labelSv: 'Grillat' },
  { id: 'no-oven', groupId: 'cooking-method', labelSv: 'Utan ugn' },
  { id: 'no-cook', groupId: 'cooking-method', labelSv: 'Utan tillagning' },
  { id: 'spring', groupId: 'season', labelSv: 'Vår' },
  { id: 'summer', groupId: 'season', labelSv: 'Sommar' },
  { id: 'autumn', groupId: 'season', labelSv: 'Höst' },
  { id: 'winter', groupId: 'season', labelSv: 'Vinter' },
  { id: 'year-round', groupId: 'season', labelSv: 'Året runt' },
] as const satisfies readonly { id: string; groupId: RecipeTagGroupId; labelSv: string }[];

export type RecipeTagId = typeof recipeTags[number]['id'];

const recipeTagIds: ReadonlySet<string> = new Set(recipeTags.map(({ id }) => id));

export function isRecipeTagId(value: unknown): value is RecipeTagId {
  return typeof value === 'string' && recipeTagIds.has(value);
}
