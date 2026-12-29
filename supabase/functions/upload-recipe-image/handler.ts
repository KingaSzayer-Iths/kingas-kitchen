import { ImageValidationError, inspectWebp, MAX_IMAGE_BYTES, MAX_IMAGE_SIDE } from './webp.ts';
import type { ImageDimensions, ImageRejection } from './webp.ts';

const BUCKET = 'recipe-images';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const JWT = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

export interface UploadConfig {
  supabaseUrl: string;
  publishableKey: string;
  serverKey: string;
  adminUserId: string;
  allowedOrigins: readonly string[];
}

interface Dependencies {
  fetch: typeof fetch;
  decode: (bytes: Uint8Array, dimensions: ImageDimensions) => Promise<void>;
}

const validationMessages: Record<ImageRejection, string> = {
  size: 'Den optimerade bilden får vara högst 1 MB.',
  structure: 'Bilden har ett ogiltigt WebP-format.',
  dimensions: `Bilden får vara högst ${MAX_IMAGE_SIDE} pixlar på längsta sidan.`,
  animation: 'Animerade bilder stöds inte.',
  metadata: 'Bilden innehåller metadata som måste tas bort.',
  decode: 'Bilden kunde inte avkodas. Välj en annan bild.',
};

function serviceUrl(url: string): string {
  const parsed = new URL(url);
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password || parsed.search || parsed.hash || parsed.pathname !== '/') {
    throw new Error('Invalid server configuration');
  }
  return parsed.origin;
}

export function errorResponse(code: string, message: string, status: number, headers: Headers): Response {
  return Response.json({ ok: false, code, message }, { status, headers });
}

async function readBoundedBody(request: Request): Promise<Uint8Array> {
  const declaredLength = request.headers.get('content-length');
  if (declaredLength !== null) {
    if (!/^\d+$/.test(declaredLength)) throw new ImageValidationError('structure');
    if (Number(declaredLength) > MAX_IMAGE_BYTES) throw new ImageValidationError('size');
  }
  if (!request.body) throw new ImageValidationError('structure');
  const reader = request.body.getReader();
  const bytes = new Uint8Array(MAX_IMAGE_BYTES);
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > MAX_IMAGE_BYTES - length) {
        // Avbryt strömmen direkt utan att samla extra byte i minnet.
        void reader.cancel().catch(() => undefined);
        throw new ImageValidationError('size');
      }
      bytes.set(value, length);
      length += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  if (declaredLength !== null && Number(declaredLength) !== length) throw new ImageValidationError('structure');
  return bytes.subarray(0, length);
}

export function serverHeaders(serverKey: string, contentType = 'application/json') {
  const headers = new Headers({ apikey: serverKey, 'Content-Type': contentType });
  if (JWT.test(serverKey)) headers.set('Authorization', `Bearer ${serverKey}`);
  return headers;
}

export async function imageLifecycleRpc(base: string, serverKey: string, requestFetch: typeof fetch, action: string, payload: Record<string, unknown> = {}) {
  const response = await requestFetch(`${base}/rest/v1/rpc/recipe_image_manage`, {
    method: 'POST', headers: serverHeaders(serverKey), body: JSON.stringify({ p_action: action, p_payload: payload }),
    redirect: 'error', signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error('Image lifecycle unavailable');
  const result: unknown = await response.json();
  if (!result || typeof result !== 'object' || Array.isArray(result)) throw new Error('Invalid image lifecycle response');
  return result as Record<string, unknown>;
}

export function createImageAdminHandler(config: UploadConfig, requestFetch: typeof fetch, action: (request: Request, headers: Headers, base: string) => Promise<Response>, upload = false) {
  const base = serviceUrl(config.supabaseUrl);
  const adminUserId = config.adminUserId.toLowerCase();
  if (!UUID.test(adminUserId) || !config.publishableKey || !config.serverKey || config.publishableKey === config.serverKey || config.allowedOrigins.length === 0) {
    throw new Error('Invalid server configuration');
  }
  const allowedOrigins = new Set(config.allowedOrigins.map(serviceUrl));

  return async (request: Request): Promise<Response> => {
    const headers = new Headers({ 'Cache-Control': 'no-store', 'Vary': 'Origin' });
    const origin = request.headers.get('origin');
    if (origin && allowedOrigins.has(origin)) {
      headers.set('Access-Control-Allow-Origin', origin);
      headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
      headers.set('Access-Control-Allow-Headers', 'authorization, apikey, content-type, x-client-info');
    } else if (origin || request.method === 'OPTIONS') {
      return errorResponse('FORBIDDEN_ORIGIN', 'Anrop från obehörig källa nekas.', 403, headers);
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return errorResponse('METHOD_NOT_ALLOWED', 'Endast POST-anrop är tillåtna.', 405, headers);

    const authorization = request.headers.get('authorization');
    const token = authorization?.match(/^Bearer ([^\s,]+)$/i)?.[1];
    if (!token || token.length > 8192 || !JWT.test(token)) {
      return errorResponse('UNAUTHORIZED', upload ? 'Logga in som administratör för att ladda upp en bild.' : 'Logga in som administratör för att hantera receptbilder.', 401, headers);
    }

    // Auth verifierar användarens token. Den privilegierade nyckeln används aldrig för identitetskontrollen.
    try {
      const auth = await requestFetch(`${base}/auth/v1/user`, {
        headers: { apikey: config.publishableKey, Authorization: `Bearer ${token}` },
        redirect: 'error', signal: AbortSignal.timeout(10_000),
      });
      if (auth.status === 401 || auth.status === 403) {
        return errorResponse('UNAUTHORIZED', 'Inloggningen är inte giltig. Logga in igen.', 401, headers);
      }
      if (!auth.ok) return errorResponse('AUTH_UNAVAILABLE', 'Behörigheten kunde inte verifieras. Försök igen senare.', 503, headers);
      const user: { id?: unknown; role?: unknown } | null = await auth.json();
      if (typeof user?.id !== 'string' || !UUID.test(user.id)) {
        return errorResponse('AUTH_UNAVAILABLE', 'Behörigheten kunde inte verifieras. Försök igen senare.', 503, headers);
      }
      if (user.id.toLowerCase() !== adminUserId || user.role !== 'authenticated') {
        return errorResponse('FORBIDDEN', upload ? 'Du har inte behörighet att ladda upp receptbilder.' : 'Du har inte behörighet att hantera receptbilder.', 403, headers);
      }
    } catch {
      return errorResponse('AUTH_UNAVAILABLE', 'Behörigheten kunde inte verifieras. Försök igen senare.', 503, headers);
    }

    return action(request, headers, base);
  };
}

export function createUploadHandler(config: UploadConfig, dependencies: Dependencies) {
  return createImageAdminHandler(config, dependencies.fetch, async (request, headers, base) => {
    if (request.headers.get('content-type')?.trim().toLowerCase() !== 'image/webp' ||
        (request.headers.has('content-encoding') && request.headers.get('content-encoding')?.toLowerCase() !== 'identity')) {
      return errorResponse('INVALID_CONTENT_TYPE', 'Välj en optimerad WebP-bild.', 415, headers);
    }

    let bytes: Uint8Array;
    let dimensions: ImageDimensions;
    try {
      bytes = await readBoundedBody(request);
      dimensions = inspectWebp(bytes);
      await dependencies.decode(bytes, dimensions);
    } catch (error) {
      if (error instanceof ImageValidationError) {
        return errorResponse(error.code.toUpperCase(), validationMessages[error.code], error.code === 'size' ? 413 : 422, headers);
      }
      return errorResponse('PROCESSING_FAILED', 'Bilden kunde inte bearbetas. Försök igen senare.', 503, headers);
    }

    // Endast en ny sökväg i den fasta bucketen får skapas; samma byte sparas utan omkodning.
    const path = `recipes/${crypto.randomUUID()}.webp`;
    const storageHeaders = serverHeaders(config.serverKey, 'image/webp');
    storageHeaders.set('Cache-Control', 'max-age=3600');
    storageHeaders.set('x-upsert', 'false');
    try {
      // Registrera sökvägen permanent före första Storage-skrivningen. Den får aldrig återanvändas.
      const claim = await imageLifecycleRpc(base, config.serverKey, dependencies.fetch, 'claim', { path });
      if (claim.ok !== true) throw new Error('Image path already registered');
      const uploaded = await dependencies.fetch(`${base}/storage/v1/object/${BUCKET}/${path}`, {
        method: 'POST', headers: storageHeaders, body: bytes, redirect: 'error', signal: AbortSignal.timeout(15_000),
      });
      if (!uploaded.ok) throw new Error('Upload failed');
      const result: { Key?: unknown } | null = await uploaded.json();
      if (result?.Key !== `${BUCKET}/${path}`) throw new Error('Upload response differs');
      const completed = await imageLifecycleRpc(base, config.serverKey, dependencies.fetch, 'complete_upload', { path, size: bytes.byteLength });
      if (completed.ok !== true) throw new Error('Storage identity unconfirmed');
      return Response.json({ ok: true, path, imageUrl: `${base}/storage/v1/object/public/${BUCKET}/${path}`, ...dimensions, size: bytes.byteLength }, { status: 200, headers });
    } catch {
      // Vid osäkert sparresultat bevaras bilden för senare kontrollerad referensgranskning.
      return errorResponse('UPLOAD_UNCONFIRMED', 'Bilduppladdningen kunde inte bekräftas. Receptet har inte sparats.', 502, headers);
    }
  }, true);
}
