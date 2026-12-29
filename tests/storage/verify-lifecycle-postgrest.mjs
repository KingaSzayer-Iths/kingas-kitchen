import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const expectedPath = 'recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp';
const expectedId = '1267aaac-2fe8-41e2-8b58-0dd144c194c1';
const expectedDeadline = '2026-12-29T11:44:49'; // Svensk tid 12.44.49.

export async function verifyPostgrest(origin, originHash, secret, request = fetch) {
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(origin) ||
      !/^[0-9a-f]{64}$/.test(originHash) || createHash('sha256').update(origin).digest('hex') !== originHash) {
    return { stage: 'ORIGIN', ok: false };
  }
  if (!/^sb_secret_[A-Za-z0-9_-]+$/.test(secret) || secret.length > 8192) return { stage: 'KEY_FORMAT', ok: false };

  // list är den uttryckligen skrivskyddade grenen i den installerade RPC:n.
  let response;
  try {
    response = await request(`${origin}/rest/v1/rpc/recipe_image_manage`, {
      method: 'POST', headers: { apikey: secret, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ p_action: 'list', p_payload: {} }),
      redirect: 'error', cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(15000),
    });
  } catch { return { stage: 'REQUEST', ok: false }; }
  if (response.status !== 200) return { stage: 'HTTP', ok: false, http: response.status };

  let data;
  try { data = await response.json(); } catch { return { stage: 'JSON', ok: false, http: 200 }; }
  const image = data?.images?.[0];
  const counts = data?.total === 1 && data.used === 0 && data.unused === 1 && data.totalBytes === 82 && data.sizeComplete === true &&
    Array.isArray(data.images) && data.images.length === 1;
  const identity = image?.path === expectedPath && image.objectId === expectedId && image.registeredId === expectedId && image.size === 82;
  const references = Array.isArray(image?.recipes) && image.recipes.length === 0 && Array.isArray(image.reviews) && image.reviews.length === 0;
  const date = Date.parse(image?.protectionUntil);
  const protection = image?.status === 'protected' && Number.isFinite(date) && new Date(date).toISOString().slice(0, 19) === expectedDeadline &&
    image.canResume === false && image.canRecoverUpload === false;
  return { stage: 'INVENTORY', http: 200, counts, identity, references, protection, ok: counts && identity && references && protection };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const secret = readFileSync(0, 'utf8').replace(/\r?\n$/, '');
    const result = await verifyPostgrest(process.argv[2] ?? '', process.argv[3] ?? '', secret);
    console.log(JSON.stringify(result));
    if (result.ok) console.log('KINGAS_LIFECYCLE_POSTGREST_OK');
    else { console.log('KINGAS_LIFECYCLE_POSTGREST_STOPPED'); process.exitCode = 1; }
  } catch { console.log('KINGAS_LIFECYCLE_POSTGREST_STOPPED stage=INPUT'); process.exitCode = 1; }
}
