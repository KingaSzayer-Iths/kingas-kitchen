// netlify/functions/import-recipe.ts
// Netlify Function (serverless) för säker receptimport via extern URL.
// Återanvänder den gemensamma serverlogiken i server/importRecipeCore.ts.
//
// VIKTIGT INFÖR FRAMTIDA PUBLICERING (SUPABASE):
// Denna funktion får inte exponeras oskyddad i öppen produktion.
// Innan Admin-sidan publiceras måste följande läggas till här:
// 1. Verifiering av Supabase Auth JWT-token i Authorization-headern.
// 2. Kontroll att inloggad användare har administratörsbehörighet.
// 3. Rate limiting per användare/IP.

import { importRecipeFromExternalUrl } from '../../server/importRecipeCore.ts';

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse(
      {
        ok: false,
        code: 'METHOD_NOT_ALLOWED',
        message: 'Endast POST-anrop är tillåtna.',
      },
      405
    );
  }

  // Enkel kontroll mot anrop från helt främmande webbplatser (ingen wildcard CORS)
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        return jsonResponse(
          {
            ok: false,
            code: 'FORBIDDEN',
            message: 'Anrop från obehörig källa nekas.',
          },
          403
        );
      }
    } catch {
      return jsonResponse(
        {
          ok: false,
          code: 'INVALID_REQUEST',
          message: 'Ogiltig förfrågan.',
        },
        400
      );
    }
  }

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return jsonResponse(
      {
        ok: false,
        code: 'INVALID_REQUEST',
        message: 'Förfrågan måste innehålla giltig JSON.',
      },
      400
    );
  }

  const url =
    payload && typeof payload === 'object' && 'url' in payload
      ? String((payload as { url?: unknown }).url ?? '')
      : '';

  if (!url.trim()) {
    return jsonResponse(
      {
        ok: false,
        code: 'INVALID_URL',
        message: 'Ange en giltig webbadress (URL).',
      },
      400
    );
  }

  const result = await importRecipeFromExternalUrl(url);
  return jsonResponse(result, result.ok ? 200 : result.status);
}
