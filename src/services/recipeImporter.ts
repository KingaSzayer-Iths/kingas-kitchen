// src/services/recipeImporter.ts
// Klienttjänst för receptimport via länk.
// Helt frikopplad från lagring (RecipeContext / localStorage) för att enkelt kunna användas
// både nu och när Supabase ansluts i ett senare utvecklingssteg.

import {
  buildImportedRecipeDraft,
  validateRecipeUrl,
  type ImportedRecipeDraft,
} from '../utils/recipeImportParser';

interface ApiSuccessPayload {
  ok: true;
  finalUrl: string;
  jsonLdObjects: unknown[];
  fallbackMeta?: {
    title?: string;
    description?: string;
    imageUrl?: string;
  };
}

interface ApiErrorPayload {
  ok: false;
  code?: string;
  message?: string;
}

export type RecipeImportOutcome =
  | {
      ok: true;
      draft: ImportedRecipeDraft;
      missingFields: string[];
    }
  | {
      ok: false;
      message: string;
    };

const CLIENT_TIMEOUT_MS = 12000;

/**
 * Hämtar och strukturerar receptdata från en extern webbadress via appens import-endpoint.
 */
export async function importRecipeFromUrl(rawUrl: string): Promise<RecipeImportOutcome> {
  const urlCheck = validateRecipeUrl(rawUrl);
  if (!urlCheck.valid || !urlCheck.normalizedUrl) {
    return {
      ok: false,
      message: urlCheck.error || 'Ange en giltig webbadress (URL).',
    };
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

  try {
    const response = await fetch('/api/import-recipe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ url: urlCheck.normalizedUrl }),
      signal: controller.signal,
    });

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        message:
          'Importtjänsten svarade inte som förväntat. Kontrollera att applikationen körs via `npm run dev` eller Netlify.',
      };
    }

    const payload = (await response.json()) as ApiSuccessPayload | ApiErrorPayload;

    if (!response.ok || !payload.ok) {
      const errPayload = payload as ApiErrorPayload;
      return {
        ok: false,
        message:
          errPayload.message ||
          'Det gick inte att hämta receptet från den angivna webbplatsen.',
      };
    }

    const parsed = buildImportedRecipeDraft(
      payload.jsonLdObjects,
      payload.finalUrl,
      payload.fallbackMeta
    );

    if (!parsed) {
      return {
        ok: false,
        message:
          'Webbplatsen saknar strukturerad receptdata (Schema.org/Recipe) och stöder tyvärr inte automatisk import.',
      };
    }

    return {
      ok: true,
      draft: parsed.draft,
      missingFields: parsed.missingFields,
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return {
        ok: false,
        message: 'Hämtningen tog för lång tid och avbröts. Försök igen eller kontrollera länken.',
      };
    }

    return {
      ok: false,
      message: 'Ett tekniskt nätverksfel uppstod vid hämtning av receptet.',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
