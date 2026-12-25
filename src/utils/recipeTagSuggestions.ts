import { recipeTags, type RecipeTagId } from '../data/tags';

const extraAliases: Partial<Record<RecipeTagId, readonly string[]>> = {
  vegetarian: ['vegetarisk', 'vegan', 'veganskt', 'vegetarian diet', 'vegan diet'],
  'quick-and-easy': ['snabbt och enkelt', 'quick & easy'],
  'kid-friendly': ['child friendly', 'child-friendly'],
  lunchbox: ['lunch box'],
  'freezer-friendly': ['freezable'],
  oven: ['bake', 'baking', 'oven baked', 'oven-baked', 'ugnsbakad'],
  grilled: ['grill', 'grilling', 'grillad'],
  'no-oven': ['without oven', 'without an oven', 'no bake', 'no-bake'],
  'no-cook': ['no cooking', 'without cooking'],
  autumn: ['fall'],
  'year-round': ['all year', 'all year round'],
};

function normalizeTerm(value: string): string {
  return value.normalize('NFC').trim().toLowerCase().replace(/\s+/gu, ' ');
}

const tagsByTerm = new Map<string, (typeof recipeTags)[number]>();
for (const tag of recipeTags) {
  const terms = [tag.id, tag.id.replaceAll('-', ' '), tag.labelSv, ...(extraAliases[tag.id] ?? [])];
  for (const term of terms) tagsByTerm.set(normalizeTerm(term), tag);
}

function readTerms(value: unknown): string[] {
  const values = Array.isArray(value) ? value : [value];
  return values.flatMap((item) => typeof item === 'string'
    ? item.split(/[,;]/).map(normalizeTerm).filter(Boolean)
    : []);
}

function hasVegetarianDiet(value: unknown): boolean {
  const values = Array.isArray(value) ? value : [value];
  return values.some((item) => {
    const diet = item && typeof item === 'object' && !Array.isArray(item)
      ? (item as Record<string, unknown>)['@id']
      : item;
    if (typeof diet !== 'string') return false;
    const term = normalizeTerm(diet).replace(/^https?:\/\/schema\.org\//, '');
    return term === 'vegetariandiet' || term === 'vegandiet' || tagsByTerm.get(term)?.id === 'vegetarian';
  });
}

export function suggestRecipeTags(metadata: Record<string, unknown>): RecipeTagId[] {
  const suggestions = new Set<RecipeTagId>();

  // Matcha hela metadatatermer, aldrig delord i receptets fria text.
  for (const term of readTerms(metadata.keywords)) {
    const tag = tagsByTerm.get(term);
    if (tag) suggestions.add(tag.id);
  }

  for (const term of readTerms(metadata.cookingMethod)) {
    const tag = tagsByTerm.get(term);
    if (tag?.groupId === 'cooking-method') suggestions.add(tag.id);
  }

  if (hasVegetarianDiet(metadata.suitableForDiet)) suggestions.add('vegetarian');

  // Uttryckliga negativa tillagningsförslag har företräde vid motstridig metadata.
  if (suggestions.has('no-oven')) suggestions.delete('oven');
  if (suggestions.has('no-cook')) {
    for (const tag of recipeTags) {
      if (tag.groupId === 'cooking-method' && tag.id !== 'no-cook' && tag.id !== 'no-oven') {
        suggestions.delete(tag.id);
      }
    }
  }

  return recipeTags.filter(({ id }) => suggestions.has(id)).map(({ id }) => id);
}
