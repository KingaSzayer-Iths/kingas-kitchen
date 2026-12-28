import { requireAdminSession } from '../lib/adminAuth';
import type { OptimizedRecipeImage } from '../utils/recipeImageOptimization';

const MAX_IMAGE_BYTES = 1_000_000;
const MAX_IMAGE_SIDE = 1600;
const IMAGE_PATH = /^recipes\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;
const UNCERTAIN_MESSAGE = 'Bilduppladdningen kunde inte bekräftas. Receptet har inte sparats. Om du sparar igen kan en extra bild bli kvar för senare rensning.';

export class RecipeImageUploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RecipeImageUploadError';
  }
}

const rejectionMessages = new Map<string, { status: number; message: string }>([
  ['FORBIDDEN', { status: 403, message: 'Du har inte behörighet att ladda upp receptbilder.' }],
  ['FORBIDDEN_ORIGIN', { status: 403, message: 'Bilduppladdning är inte tillåten här.' }],
  ['AUTH_UNAVAILABLE', { status: 503, message: 'Behörigheten kunde inte verifieras. Försök igen senare.' }],
  ['INVALID_CONTENT_TYPE', { status: 415, message: 'Välj en optimerad WebP-bild.' }],
  ['SIZE', { status: 413, message: 'Den optimerade bilden får vara högst 1 MB.' }],
  ['STRUCTURE', { status: 422, message: 'Bilden har ett ogiltigt WebP-format. Välj en annan bild.' }],
  ['DIMENSIONS', { status: 422, message: 'Bilden får vara högst 1 600 pixlar på längsta sidan.' }],
  ['ANIMATION', { status: 422, message: 'Animerade bilder stöds inte.' }],
  ['METADATA', { status: 422, message: 'Bilden innehåller metadata som måste tas bort. Välj bilden på nytt.' }],
  ['DECODE', { status: 422, message: 'Bilden kunde inte avkodas. Välj en annan bild.' }],
  ['PROCESSING_FAILED', { status: 503, message: 'Bilden kunde inte bearbetas. Försök igen senare.' }],
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function uploadRecipeImage(image: OptimizedRecipeImage): Promise<string> {
  if (image.blob.type !== 'image/webp' || image.blob.size < 1 || image.blob.size > MAX_IMAGE_BYTES ||
      ![image.width, image.height].every(side => Number.isInteger(side) && side > 0 && side <= MAX_IMAGE_SIDE)) {
    throw new RecipeImageUploadError('Den optimerade bilden är ogiltig. Välj bilden på nytt.');
  }

  let token: string;
  try {
    token = (await requireAdminSession()).access_token;
    if (!token) throw new Error('Session saknas');
  } catch {
    throw new RecipeImageUploadError('Logga in som administratör för att ladda upp bilden.');
  }

  const origin = new URL(import.meta.env.VITE_SUPABASE_URL).origin;
  let response: Response;
  try {
    // Skicka bildens färdiga byte en gång till den fasta serverfunktionen.
    response = await fetch(`${origin}/functions/v1/upload-recipe-image`, {
      method: 'POST',
      headers: {
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'image/webp',
      },
      body: image.blob,
      signal: AbortSignal.timeout(45_000),
      redirect: 'error',
      cache: 'no-store',
      credentials: 'omit',
    });
  } catch {
    throw new RecipeImageUploadError(UNCERTAIN_MESSAGE);
  }

  // Gatewayns autentiseringsavvisning kan ha ett annat svarsformat än funktionen.
  if (response.status === 401) throw new RecipeImageUploadError('Inloggningen är inte giltig. Logga in igen.');
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    if (response.status === 403) throw new RecipeImageUploadError('Du har inte behörighet att ladda upp receptbilder här.');
    throw new RecipeImageUploadError(UNCERTAIN_MESSAGE);
  }

  if (isRecord(payload) && !response.ok && payload.ok === false && typeof payload.code === 'string') {
    const rejection = rejectionMessages.get(payload.code);
    if (rejection?.status === response.status) throw new RecipeImageUploadError(rejection.message);
  }
  if (response.status === 403) throw new RecipeImageUploadError('Du har inte behörighet att ladda upp receptbilder här.');

  if (response.status !== 200 || !isRecord(payload) || payload.ok !== true ||
      typeof payload.path !== 'string' || !IMAGE_PATH.test(payload.path) ||
      payload.size !== image.blob.size || payload.width !== image.width || payload.height !== image.height ||
      payload.imageUrl !== `${origin}/storage/v1/object/public/recipe-images/${payload.path}`) {
    throw new RecipeImageUploadError(UNCERTAIN_MESSAGE);
  }
  return payload.imageUrl;
}

export function createRecipeImageUploadCache(upload = uploadRecipeImage) {
  let confirmed: { blob: Blob; width: number; height: number; url: string } | undefined;
  return {
    clear() { confirmed = undefined; },
    async resolve(image: OptimizedRecipeImage, onUpload?: () => void) {
      if (confirmed?.blob === image.blob && confirmed.width === image.width && confirmed.height === image.height) {
        return confirmed.url;
      }
      confirmed = undefined;
      onUpload?.();
      const url = await upload(image);
      confirmed = { blob: image.blob, width: image.width, height: image.height, url };
      return url;
    },
  };
}
