import { requireAdminSession } from '../lib/adminAuth';

export const IMAGE_STATUS_LABELS = {
  used: 'Används', review: 'Väntar på verifiering', blocked: 'Kräver kontroll', protected: 'Skyddstid pågår',
  ready: 'Klar för rensning', reserved: 'Borttagning behöver kontrolleras', uploading: 'Uppladdning behöver kontrolleras',
} as const;
export type ImageStatus = keyof typeof IMAGE_STATUS_LABELS;

export interface ImageReview {
  id: string;
  recipeId: string;
  title: string;
  token: string;
  recipeExists: boolean;
  matchesExpected: boolean;
}
export interface StoredRecipeImage {
  path: string;
  objectId: string | null;
  registeredId: string | null;
  size: number | null;
  status: ImageStatus;
  recipes: { id: string; title: string; slug: string }[];
  reviews: ImageReview[];
  createdAt: string | null;
  protectionUntil: string | null;
  canResume: boolean;
  canRecoverUpload: boolean;
}
export interface RecipeImageInventory {
  total: number;
  used: number;
  unused: number;
  totalBytes: number;
  sizeComplete: boolean;
  images: StoredRecipeImage[];
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function count(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
function validImage(value: unknown): value is StoredRecipeImage {
  return record(value) && typeof value.path === 'string' &&
    (value.objectId === null || typeof value.objectId === 'string') && (value.registeredId === null || typeof value.registeredId === 'string') &&
    (value.size === null || count(value.size)) && typeof value.status === 'string' && Object.hasOwn(IMAGE_STATUS_LABELS, value.status) &&
    (value.createdAt === null || typeof value.createdAt === 'string') &&
    (value.protectionUntil === null || (typeof value.protectionUntil === 'string' && Number.isFinite(Date.parse(value.protectionUntil)))) &&
    (value.status !== 'protected' || value.protectionUntil !== null) &&
    typeof value.canResume === 'boolean' && typeof value.canRecoverUpload === 'boolean' &&
    Array.isArray(value.recipes) && value.recipes.every(recipe => record(recipe) && typeof recipe.id === 'string' && typeof recipe.title === 'string' && typeof recipe.slug === 'string') &&
    Array.isArray(value.reviews) && value.reviews.every(review => record(review) && typeof review.id === 'string' && typeof review.recipeId === 'string' &&
      typeof review.title === 'string' && typeof review.token === 'string' && typeof review.recipeExists === 'boolean' && typeof review.matchesExpected === 'boolean');
}

async function requestManagement(action: string, payload: Record<string, unknown> = {}, signal?: AbortSignal): Promise<Record<string, unknown>> {
  try {
    const session = await requireAdminSession();
    const response = await fetch(`${new URL(import.meta.env.VITE_SUPABASE_URL).origin}/functions/v1/manage-recipe-images`, {
      method: 'POST', headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...payload }), signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(60_000)]) : AbortSignal.timeout(60_000),
      redirect: 'error', cache: 'no-store', credentials: 'omit',
    });
    if (response.status === 401 || response.status === 403) throw new RecipeImageManagementError('Logga in som behörig administratör.');
    const data: unknown = await response.json();
    if (record(data) && data.ok === true && response.ok) return data;
    if (record(data) && data.code === 'PROTECTED') throw new RecipeImageManagementError('Bildens status har ändrats eller bilden är skyddad. Uppdatera bildlistan.');
  } catch (error) {
    if (error instanceof RecipeImageManagementError) throw error;
  }
  throw new RecipeImageManagementError(action === 'remove' || action === 'resume' || action === 'reconcile'
    ? 'Borttagningen kunde inte bekräftas. Kontrollera bildens status innan du fortsätter.'
    : 'Bildhanteringen kunde inte slutföras. Kontrollera uppgifterna igen.');
}

export class RecipeImageManagementError extends Error {}

export async function getRecipeImageInventory(signal?: AbortSignal): Promise<RecipeImageInventory> {
  const { inventory } = await requestManagement('list', {}, signal);
  if (!record(inventory) || !count(inventory.total) || !count(inventory.used) || !count(inventory.unused) ||
      inventory.total !== inventory.used + inventory.unused || !count(inventory.totalBytes) || typeof inventory.sizeComplete !== 'boolean' ||
      !Array.isArray(inventory.images) || !inventory.images.every(validImage)) {
    throw new RecipeImageManagementError('Bildlistans innehåll kunde inte verifieras.');
  }
  return { total: inventory.total, used: inventory.used, unused: inventory.unused, totalBytes: inventory.totalBytes, sizeComplete: inventory.sizeComplete, images: inventory.images };
}

export async function performImageManagementAction(action: 'remove' | 'resume' | 'reconcile' | 'recover_upload' | 'review', image: StoredRecipeImage, review?: ImageReview) {
  const objectId = action === 'reconcile' || action === 'resume' ? image.registeredId : image.objectId;
  const result = await requestManagement(action, action === 'review' && review
    ? { eventId: review.id, token: review.token }
    : { path: image.path, objectId });
  if ((action === 'remove' || action === 'resume' || action === 'reconcile') && result.deleted !== true) {
    throw new RecipeImageManagementError('Borttagningen kunde inte bekräftas. Kontrollera bildens status.');
  }
}

export async function confirmRecipeImageDetachment(path: string, recipeId: string, imageUrl?: string) {
  await requestManagement('confirm_detachment', { path, recipeId, imageUrl, deleted: imageUrl === undefined });
}
