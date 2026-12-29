import { createImageAdminHandler, errorResponse, imageLifecycleRpc, serverHeaders, type UploadConfig } from '../upload-recipe-image/handler.ts';

const PATH = /^recipes\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BODY_BYTES = 20_000;

async function readAction(request: Request): Promise<Record<string, unknown> | undefined> {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json' || !request.body) return;
  const reader = request.body.getReader();
  const buffer = new Uint8Array(MAX_BODY_BYTES);
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > MAX_BODY_BYTES - length) { void reader.cancel().catch(() => undefined); return; }
      buffer.set(value, length);
      length += value.byteLength;
    }
    const data: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, length)));
    if (data && typeof data === 'object' && !Array.isArray(data)) return data as Record<string, unknown>;
  } catch { return; }
  finally { reader.releaseLock(); }
}

export function createManagementHandler(config: UploadConfig, requestFetch: typeof fetch = fetch) {
  return createImageAdminHandler(config, requestFetch, async (request, headers, base) => {
    const input = await readAction(request);
    const invalid = () => errorResponse('INVALID_REQUEST', 'Bildåtgärden är ogiltig.', 400, headers);
    const protectedImage = () => errorResponse('PROTECTED', 'Bilden kan inte rensas. Uppdatera bildlistan och kontrollera dess status.', 409, headers);
    const uncertain = () => errorResponse('DELETE_UNCONFIRMED', 'Borttagningen kunde inte bekräftas. Bildens sökväg förblir spärrad. Kontrollera statusen innan du fortsätter.', 502, headers);
    if (!input || typeof input.action !== 'string') return invalid();
    const rpc = (action: string, payload: Record<string, unknown> = {}) => imageLifecycleRpc(base, config.serverKey, requestFetch, action, payload);
    const ok = (payload: Record<string, unknown> = {}) => Response.json({ ok: true, ...payload }, { headers });

    try {
      if (input.action === 'list') return ok({ inventory: await rpc('list') });
      if (input.action === 'review') {
        if (typeof input.eventId !== 'string' || !UUID.test(input.eventId) || typeof input.token !== 'string' || !/^[0-9a-f]{64}$/.test(input.token)) return invalid();
        const result = await rpc('review', { eventId: input.eventId, token: input.token });
        return result.ok === true ? ok() : protectedImage();
      }
      if (typeof input.path !== 'string' || !PATH.test(input.path)) return invalid();
      const path = input.path;
      if (input.action === 'confirm_detachment') {
        if (typeof input.recipeId !== 'string' || !input.recipeId || input.recipeId.length > 200 ||
            (input.deleted !== true && (typeof input.imageUrl !== 'string' || !input.imageUrl || input.imageUrl.length > 16000))) return invalid();
        const result = await rpc('confirm_detachment', { path, recipeId: input.recipeId, imageUrl: input.imageUrl, deleted: input.deleted === true });
        return result.ok === true ? ok() : protectedImage();
      }
      if (input.action === 'recover_upload') {
        if (input.objectId !== null && (typeof input.objectId !== 'string' || !UUID.test(input.objectId))) return invalid();
        const result = await rpc('recover_upload', { path, objectId: input.objectId });
        return result.ok === true ? ok() : protectedImage();
      }
      if (typeof input.objectId !== 'string' || !UUID.test(input.objectId)) return invalid();
      const objectId = input.objectId;
      if (input.action === 'reconcile') {
        const result = await rpc('reconcile', { path, objectId });
        return result.ok === true && result.deleted === true ? ok({ deleted: true }) : uncertain();
      }
      if (input.action !== 'remove' && input.action !== 'resume') return invalid();

      // Reservation och kontroll av objektidentitet sker innan ett enda fysiskt anrop får göras.
      const reservation = await rpc(input.action === 'remove' ? 'reserve' : 'resume', { path, objectId });
      if (reservation.ok !== true) return protectedImage();
      if (typeof reservation.operationId !== 'string' || !UUID.test(reservation.operationId)) return uncertain();
      const operation = { path, objectId, operationId: reservation.operationId };
      const begin = await rpc('begin_delete', operation);
      if (begin.ok !== true) return protectedImage();
      try {
        const removed = await requestFetch(`${base}/storage/v1/object/recipe-images`, {
          method: 'DELETE', headers: serverHeaders(config.serverKey), body: JSON.stringify({ prefixes: [path] }),
          redirect: 'error', signal: AbortSignal.timeout(15_000),
        });
        if (!removed.ok) return uncertain();
        const result: unknown = await removed.json();
        if (!Array.isArray(result) || result.length !== 1 || result[0]?.name !== path ||
            (result[0]?.id !== undefined && result[0].id !== objectId)) return uncertain();
        const completed = await rpc('finish_delete', operation);
        return completed.ok === true && completed.deleted === true ? ok({ deleted: true }) : uncertain();
      } catch { return uncertain(); }
    } catch {
      if (input.action === 'remove' || input.action === 'resume' || input.action === 'reconcile') return uncertain();
      return errorResponse('UNAVAILABLE', 'Bildhanteringen kunde inte slutföras. Försök kontrollera statusen igen.', 503, headers);
    }
  });
}
