import {
  buildImportedRecipeDraft,
  validateRecipeUrl,
  type ParsedRecipeResult,
} from '../utils/recipeImportParser';

export type RecipeImportOutcome =
  | ({ ok: true } & ParsedRecipeResult)
  | { ok: false; message: string; cancelled?: true };

const CLIENT_TIMEOUT_MS = 12000;
const INVALID_RESPONSE = 'Importtjänsten skickade ett oväntat svar. Försök igen.';
const NO_RECIPE_DATA =
  'Webbplatsen saknar strukturerad receptdata (Schema.org/Recipe) och stöder inte automatisk import.';
const importErrors = new Map([
  ['INVALID_URL', 'Ange en giltig HTTP- eller HTTPS-adress till receptet.'],
  ['INVALID_REQUEST', 'Importtjänsten kunde inte läsa förfrågan. Kontrollera länken.'],
  ['SSRF_BLOCKED', 'Webbadressen är inte tillåten för receptimport.'],
  ['TIMEOUT', 'Hämtningen tog för lång tid. Försök igen eller kontrollera länken.'],
  ['TOO_LARGE', 'Webbsidan är för stor för att importeras.'],
  ['NOT_FOUND', 'Receptsidan kunde inte hittas.'],
  ['FORBIDDEN', 'Du har inte behörighet att använda importtjänsten.'],
  ['BLOCKED_OR_FORBIDDEN', 'Webbplatsen tillåter inte automatisk hämtning av receptet.'],
  ['UNSUPPORTED_CONTENT', 'Länken måste gå till en webbsida.'],
  ['NO_RECIPE_DATA', NO_RECIPE_DATA],
  ['FETCH_ERROR', 'Det gick inte att hämta receptet från webbplatsen. Försök igen.'],
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

type FallbackMeta = { title?: string; description?: string; imageUrl?: string };

function isFallbackMeta(value: unknown): value is FallbackMeta {
  return isRecord(value) && ['title', 'description', 'imageUrl'].every(
    (field) => value[field] === undefined || typeof value[field] === 'string'
  );
}

export async function importRecipeFromUrl(
  rawUrl: string,
  signal?: AbortSignal
): Promise<RecipeImportOutcome> {
  const urlCheck = validateRecipeUrl(rawUrl);
  if (!urlCheck.normalizedUrl) {
    return { ok: false, message: urlCheck.error ?? 'Ange en giltig webbadress (URL).' };
  }

  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  if (signal?.aborted) cancel();
  const timeoutId = setTimeout(cancel, CLIENT_TIMEOUT_MS);

  try {
    controller.signal.throwIfAborted();
    const response = await fetch('/api/import-recipe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: urlCheck.normalizedUrl }),
      signal: controller.signal,
      cache: 'no-store',
    });
    controller.signal.throwIfAborted();

    if (!response.headers.get('content-type')?.includes('application/json')) {
      return { ok: false, message: INVALID_RESPONSE };
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      controller.signal.throwIfAborted();
      return { ok: false, message: INVALID_RESPONSE };
    }
    controller.signal.throwIfAborted();

    if (!isRecord(payload)) return { ok: false, message: INVALID_RESPONSE };
    if (payload.ok === false && !response.ok) {
      const message = typeof payload.code === 'string' ? importErrors.get(payload.code) : undefined;
      return { ok: false, message: message ?? INVALID_RESPONSE };
    }
    if (!response.ok || payload.ok !== true ||
        typeof payload.finalUrl !== 'string' || !Array.isArray(payload.jsonLdObjects) ||
        (payload.fallbackMeta !== undefined && !isFallbackMeta(payload.fallbackMeta))) {
      return { ok: false, message: INVALID_RESPONSE };
    }

    const { normalizedUrl: finalUrl } = validateRecipeUrl(payload.finalUrl);
    if (!finalUrl) {
      return { ok: false, message: 'Importtjänsten returnerade en ogiltig slutadress.' };
    }

    let parsed;
    try {
      parsed = buildImportedRecipeDraft(payload.jsonLdObjects, finalUrl, payload.fallbackMeta);
    } catch {
      return { ok: false, message: 'Ett oväntat fel uppstod när receptinformationen tolkades. Försök igen.' };
    }
    if (!parsed) return { ok: false, message: NO_RECIPE_DATA };

    return {
      ok: true,
      draft: { ...parsed.draft, requestedUrl: urlCheck.normalizedUrl },
      missingFields: parsed.missingFields,
      suggestedTagIds: parsed.suggestedTagIds,
    };
  } catch {
    if (signal?.aborted) return { ok: false, cancelled: true, message: 'Hämtningen avbröts.' };
    if (controller.signal.aborted) {
      return { ok: false, message: importErrors.get('TIMEOUT') ?? INVALID_RESPONSE };
    }
    return { ok: false, message: 'Ett nätverksfel uppstod vid hämtning av receptet. Försök igen.' };
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', cancel);
  }
}
