export const RECIPE_IMAGE_PLACEHOLDER = '/images/recipes/recipe-placeholder.png';
export const RECIPE_IMAGE_PLACEHOLDER_ALT = 'Ingen receptbild tillagd';
const PATH = /^recipes\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/;

export function getRecipeImagePath(imageUrl: string, origin = new URL(import.meta.env.VITE_SUPABASE_URL).origin): string | undefined {
  const prefix = `${origin}/storage/v1/object/public/recipe-images/`;
  if (!imageUrl.startsWith(prefix)) return;
  const path = imageUrl.slice(prefix.length);
  return PATH.test(path) ? path : undefined;
}

export function getRecipeImagePublicUrl(path: string): string | undefined {
  return PATH.test(path) ? `${new URL(import.meta.env.VITE_SUPABASE_URL).origin}/storage/v1/object/public/recipe-images/${path}` : undefined;
}
