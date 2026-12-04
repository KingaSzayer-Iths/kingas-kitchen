// server/importRecipeCore.ts
// Delad serverlogik för säker receptimport via URL.
// Används både av Vite dev-server (lokal utveckling) och Netlify Functions (produktion).

import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import zlib from 'node:zlib';

const REQUEST_TIMEOUT_MS = 8000;
const MAX_RESPONSE_BYTES = 3 * 1024 * 1024; // Max 3 MB HTML
const MAX_REDIRECTS = 5;
const MAX_URL_LENGTH = 2048;

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
]);

export type ImportErrorCode =
  | 'INVALID_URL'
  | 'SSRF_BLOCKED'
  | 'TIMEOUT'
  | 'TOO_LARGE'
  | 'NOT_FOUND'
  | 'BLOCKED_OR_FORBIDDEN'
  | 'UNSUPPORTED_CONTENT'
  | 'NO_RECIPE_DATA'
  | 'FETCH_ERROR';

export interface ServerImportSuccess {
  ok: true;
  finalUrl: string;
  jsonLdObjects: unknown[];
  fallbackMeta: {
    title?: string;
    description?: string;
    imageUrl?: string;
  };
}

export interface ServerImportFailure {
  ok: false;
  status: number;
  code: ImportErrorCode;
  message: string;
}

export type ServerImportResult = ServerImportSuccess | ServerImportFailure;

class ImportHttpError extends Error {
  readonly code: ImportErrorCode;
  readonly status: number;

  constructor(code: ImportErrorCode, status: number, message: string) {
    super(message);
    this.name = 'ImportHttpError';
    this.code = code;
    this.status = status;
  }
}

/**
 * Kontrollerar om en IPv4-adress tillhör privata, lokala eller reserverade nätverk.
 */
function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((part) => Number(part));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }

  const [a, b, c] = parts;

  if (a === 0) return true; // 0.0.0.0/8 (aktuellt nätverk)
  if (a === 10) return true; // 10.0.0.0/8 (privat)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / molnmetadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (privat)
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 0 && c === 2) return true; // 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (privat)
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
  if (a === 198 && b === 51 && c === 100) return true; // 198.51.100.0/24 (TEST-NET-2)
  if (a === 203 && b === 0 && c === 113) return true; // 203.0.113.0/24 (TEST-NET-3)
  if (a >= 224) return true; // 224.0.0.0/4 multicast och 240.0.0.0/4 reserverad/broadcast

  return false;
}

/**
 * Kontrollerar om en IPv4- eller IPv6-adress är blockerad för SSRF-skydd.
 */
function isBlockedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, '');
  const ipType = net.isIP(ip);

  if (ipType === 4) {
    return isBlockedIpv4(ip);
  }

  if (ipType === 6) {
    // Strip ev. zone-id (t.ex. %eth0)
    const withoutZone = ip.split('%')[0];

    if (withoutZone === '::' || withoutZone === '::1' || withoutZone === '0:0:0:0:0:0:0:1') {
      return true;
    }

    // IPv4-mappad IPv6 i punktformat (::ffff:127.0.0.1)
    if (withoutZone.startsWith('::ffff:')) {
      const mapped = withoutZone.slice('::ffff:'.length);
      if (net.isIPv4(mapped)) {
        return isBlockedIpv4(mapped);
      }
      // IPv4-mappad IPv6 i hexformat (::ffff:7f00:1)
      const hexParts = mapped.split(':');
      if (hexParts.length === 2) {
        const hi = Number.parseInt(hexParts[0], 16);
        const lo = Number.parseInt(hexParts[1], 16);
        if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
          const ipv4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
          return isBlockedIpv4(ipv4);
        }
      }
      return true;
    }

    // Unika lokala adresser (fc00::/7)
    if (withoutZone.startsWith('fc') || withoutZone.startsWith('fd')) {
      return true;
    }

    // Link-local (fe80::/10) och multicast (ff00::/8)
    if (
      withoutZone.startsWith('fe8') ||
      withoutZone.startsWith('fe9') ||
      withoutZone.startsWith('fea') ||
      withoutZone.startsWith('feb') ||
      withoutZone.startsWith('ff')
    ) {
      return true;
    }

    return false;
  }

  // Okänt adressformat blockeras som säkerhetsåtgärd
  return true;
}

/**
 * Validerar extern URL innan nätverksanrop och redirect.
 */
function validateExternalUrl(rawUrl: string): URL {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) {
    throw new ImportHttpError('INVALID_URL', 400, 'Ange en giltig webbadress (URL).');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ImportHttpError(
      'INVALID_URL',
      400,
      'Webbadressen är ogiltig. Kontrollera att den börjar med https:// eller http://.'
    );
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new ImportHttpError(
      'INVALID_URL',
      400,
      'Endast webbadresser med http:// eller https:// är tillåtna.'
    );
  }

  if (parsed.username || parsed.password) {
    throw new ImportHttpError(
      'INVALID_URL',
      400,
      'Webbadresser med inbäddade inloggningsuppgifter är inte tillåtna.'
    );
  }

  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    throw new ImportHttpError(
      'SSRF_BLOCKED',
      400,
      'Endast standardportar för webbtrafik (80/443) är tillåtna.'
    );
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    throw new ImportHttpError(
      'SSRF_BLOCKED',
      400,
      'Lokala eller interna webbadresser är blockerade av säkerhetsskäl.'
    );
  }

  // Om värdnamnet är en direkt IP-adress, kontrollera den direkt
  const bareHost = host.replace(/^\[|\]$/g, '');
  if (net.isIP(bareHost) !== 0 && isBlockedIp(bareHost)) {
    throw new ImportHttpError(
      'SSRF_BLOCKED',
      400,
      'Privata eller lokala IP-adresser är blockerade av säkerhetsskäl.'
    );
  }

  return parsed;
}

/**
 * Anpassad DNS-lookup som validerar upplösta IP-adresser i själva anslutningssteget.
 * Detta förhindrar både SSRF och DNS-rebinding eftersom ingen anslutning sker till blockerade IP:n.
 */
const safeDnsLookup: NonNullable<http.RequestOptions['lookup']> = (hostname, options, callback) => {
  dns.lookup(hostname, options, (err, address, family) => {
    if (err) {
      callback(err, address as string, family);
      return;
    }

    if (Array.isArray(address)) {
      for (const entry of address) {
        if (isBlockedIp(entry.address)) {
          const blockedError = new ImportHttpError(
            'SSRF_BLOCKED',
            400,
            'Måladressen pekar mot ett privat eller lokalt nätverk och blockerades.'
          );
          (callback as unknown as (e: Error, addr: dns.LookupAddress[]) => void)(blockedError, []);
          return;
        }
      }
      (callback as unknown as (e: null, addr: dns.LookupAddress[]) => void)(null, address);
      return;
    }

    if (typeof address === 'string' && isBlockedIp(address)) {
      const blockedError = new ImportHttpError(
        'SSRF_BLOCKED',
        400,
        'Måladressen pekar mot ett privat eller lokalt nätverk och blockerades.'
      );
      callback(blockedError, '', 4);
      return;
    }

    callback(null, address, family);
  });
};

interface SingleFetchResponse {
  statusCode: number;
  headers: http.IncomingHttpHeaders;
  body: string;
}

/**
 * Utför ett enskilt HTTP/HTTPS-anrop med timeout, storleksgräns och SSRF-skyddad DNS-lookup.
 */
function fetchSingleHtmlPage(targetUrl: URL): Promise<SingleFetchResponse> {
  return new Promise((resolve, reject) => {
    const client = targetUrl.protocol === 'https:' ? https : http;
    let settled = false;

    const finishWithError = (err: Error) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    const req = client.request(
      targetUrl,
      {
        method: 'GET',
        lookup: safeDnsLookup,
        timeout: REQUEST_TIMEOUT_MS,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; KingasKitchenRecipeImporter/1.0; +https://kingaskitchen.local)',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
          'Accept-Language': 'sv-SE,sv;q=0.9,en;q=0.8',
          'Accept-Encoding': 'gzip, deflate, br',
        },
      },
      (res) => {
        const statusCode = res.statusCode ?? 0;

        // För redirect-svar behöver vi inte läsa body
        if (statusCode >= 300 && statusCode < 400 && res.headers.location) {
          res.resume();
          if (!settled) {
            settled = true;
            resolve({ statusCode, headers: res.headers, body: '' });
          }
          return;
        }

        // Kontrollera HTTP-felkoder innan hela bodyn läses
        if (statusCode === 404 || statusCode === 410) {
          res.resume();
          finishWithError(
            new ImportHttpError('NOT_FOUND', 404, 'Receptsidan kunde inte hittas (404).')
          );
          return;
        }

        if (statusCode === 401 || statusCode === 403 || statusCode === 429) {
          res.resume();
          finishWithError(
            new ImportHttpError(
              'BLOCKED_OR_FORBIDDEN',
              403,
              'Webbplatsen tillåter tyvärr inte automatisk hämtning av receptet.'
            )
          );
          return;
        }

        if (statusCode < 200 || statusCode >= 400) {
          res.resume();
          finishWithError(
            new ImportHttpError(
              'FETCH_ERROR',
              502,
              `Kunde inte hämta sidan (HTTP-status ${statusCode}).`
            )
          );
          return;
        }

        const contentType = String(res.headers['content-type'] || '').toLowerCase();
        if (
          contentType &&
          !contentType.includes('text/html') &&
          !contentType.includes('application/xhtml+xml')
        ) {
          res.resume();
          finishWithError(
            new ImportHttpError(
              'UNSUPPORTED_CONTENT',
              415,
              'Länken pekar inte mot en vanlig webbsida (HTML).'
            )
          );
          return;
        }

        const encoding = String(res.headers['content-encoding'] || '').toLowerCase();
        let stream: NodeJS.ReadableStream = res;

        if (encoding === 'gzip') {
          stream = res.pipe(zlib.createGunzip());
        } else if (encoding === 'deflate') {
          stream = res.pipe(zlib.createInflate());
        } else if (encoding === 'br') {
          stream = res.pipe(zlib.createBrotliDecompress());
        }

        const chunks: Buffer[] = [];
        let totalBytes = 0;

        stream.on('data', (chunk: Buffer) => {
          totalBytes += chunk.length;
          if (totalBytes > MAX_RESPONSE_BYTES) {
            req.destroy();
            res.destroy();
            finishWithError(
              new ImportHttpError(
                'TOO_LARGE',
                413,
                'Webbsidan är för stor för att kunna hämtas på ett säkert sätt.'
              )
            );
            return;
          }
          chunks.push(chunk);
        });

        stream.on('end', () => {
          if (settled) return;
          settled = true;
          const body = Buffer.concat(chunks).toString('utf-8');
          resolve({ statusCode, headers: res.headers, body });
        });

        stream.on('error', () => {
          finishWithError(
            new ImportHttpError(
              'FETCH_ERROR',
              502,
              'Ett tekniskt fel uppstod när svaret från webbplatsen skulle läsas.'
            )
          );
        });
      }
    );

    req.on('timeout', () => {
      req.destroy();
      finishWithError(
        new ImportHttpError(
          'TIMEOUT',
          504,
          'Hämtningen tog för lång tid. Kontrollera länken eller försök igen.'
        )
      );
    });

    req.on('error', (err) => {
      if (err instanceof ImportHttpError) {
        finishWithError(err);
        return;
      }
      finishWithError(
        new ImportHttpError(
          'FETCH_ERROR',
          502,
          'Kunde inte ansluta till webbplatsen. Kontrollera att länken fungerar.'
        )
      );
    });

    req.end();
  });
}

/**
 * Hämtar HTML och följer säkra HTTP-omdirigeringar manuellt (max 5 hopp).
 */
async function fetchHtmlWithRedirects(initialUrl: URL): Promise<{ finalUrl: string; html: string }> {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const response = await fetchSingleHtmlPage(currentUrl);

    if (
      response.statusCode >= 300 &&
      response.statusCode < 400 &&
      response.headers.location
    ) {
      if (hop === MAX_REDIRECTS) {
        throw new ImportHttpError(
          'FETCH_ERROR',
          502,
          'Webbplatsen gjorde för många omdirigeringar.'
        );
      }

      let nextUrl: URL;
      try {
        nextUrl = new URL(response.headers.location, currentUrl);
      } catch {
        throw new ImportHttpError('INVALID_URL', 400, 'Ogiltig omdirigeringsadress från webbplatsen.');
      }

      currentUrl = validateExternalUrl(nextUrl.toString());
      continue;
    }

    return { finalUrl: currentUrl.toString(), html: response.body };
  }

  throw new ImportHttpError('FETCH_ERROR', 502, 'Kunde inte hämta sidan efter omdirigeringar.');
}

/**
 * Extraherar alla giltiga JSON-LD-objekt ur HTML-strängen.
 */
function extractJsonLdObjects(html: string): unknown[] {
  const scriptRegex =
    /<script\b[^>]*?\s+type\s*=\s*(?:"application\/ld\+json(?:\s*;[^"]*)?"|'application\/ld\+json(?:\s*;[^']*)?'|application\/ld\+json)(?=\s|>)[^>]*>([\s\S]*?)<\/script\s*>/gi;
  const results: unknown[] = [];
  let match: RegExpExecArray | null = scriptRegex.exec(html);

  while (match !== null) {
    const rawJson = match[1]?.trim();
    if (rawJson) {
      try {
        const cleaned = rawJson.replace(/^<!--/, '').replace(/-->$/, '').trim();
        results.push(JSON.parse(cleaned));
      } catch {
        // Ignorera trasiga JSON-LD-block och fortsätt till nästa
      }
    }
    match = scriptRegex.exec(html);
  }

  return results;
}

/**
 * Extraherar grundläggande meta-information (og:title, og:description, og:image) som komplement.
 */
function extractFallbackMeta(html: string): ServerImportSuccess['fallbackMeta'] {
  const readMetaContent = (attr: 'property' | 'name', key: string): string | undefined => {
    const pattern1 = new RegExp(
      `<meta\\b[^>]*${attr}\\s*=\\s*["']${key}["'][^>]*content\\s*=\\s*["']([^"']*)["'][^>]*>`,
      'i'
    );
    const pattern2 = new RegExp(
      `<meta\\b[^>]*content\\s*=\\s*["']([^"']*)["'][^>]*${attr}\\s*=\\s*["']${key}["'][^>]*>`,
      'i'
    );
    const m1 = pattern1.exec(html);
    if (m1?.[1]) return m1[1].trim();
    const m2 = pattern2.exec(html);
    if (m2?.[1]) return m2[1].trim();
    return undefined;
  };

  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);

  return {
    title: readMetaContent('property', 'og:title') || titleMatch?.[1]?.trim(),
    description:
      readMetaContent('property', 'og:description') || readMetaContent('name', 'description'),
    imageUrl: readMetaContent('property', 'og:image'),
  };
}

/**
 * Kontrollerar rekursivt om det finns minst ett Schema.org Recipe-objekt i JSON-LD-listan.
 */
function containsSchemaRecipe(node: unknown): boolean {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) return node.some((item) => containsSchemaRecipe(item));

  const record = node as Record<string, unknown>;
  const typeVal = record['@type'];
  if (typeof typeVal === 'string' && typeVal.toLowerCase().includes('recipe')) {
    return true;
  }
  if (Array.isArray(typeVal) && typeVal.some((t) => typeof t === 'string' && t.toLowerCase().includes('recipe'))) {
    return true;
  }

  if (Array.isArray(record['@graph'])) {
    return record['@graph'].some((item) => containsSchemaRecipe(item));
  }

  return false;
}

/**
 * Huvudfunktion som tar en extern URL, hämtar sidan säkert och returnerar strukturerad JSON-LD-data.
 */
export async function importRecipeFromExternalUrl(rawUrl: string): Promise<ServerImportResult> {
  try {
    const validatedUrl = validateExternalUrl(rawUrl);
    const { finalUrl, html } = await fetchHtmlWithRedirects(validatedUrl);
    const jsonLdObjects = extractJsonLdObjects(html);

    if (jsonLdObjects.length === 0 || !jsonLdObjects.some((obj) => containsSchemaRecipe(obj))) {
      return {
        ok: false,
        status: 422,
        code: 'NO_RECIPE_DATA',
        message:
          'Webbplatsen verkar sakna strukturerad receptdata (Schema.org/Recipe) och stöder tyvärr inte automatisk import.',
      };
    }

    const fallbackMeta = extractFallbackMeta(html);

    return {
      ok: true,
      finalUrl,
      jsonLdObjects,
      fallbackMeta,
    };
  } catch (err) {
    if (err instanceof ImportHttpError) {
      return {
        ok: false,
        status: err.status,
        code: err.code,
        message: err.message,
      };
    }

    return {
      ok: false,
      status: 500,
      code: 'FETCH_ERROR',
      message: 'Ett oväntat tekniskt fel uppstod vid hämtning av receptet.',
    };
  }
}
