// Testar det färdiga ESZIP-paketet utan källfiler eller externa tjänster.
const adminId = '00000000-0000-4000-8000-000000000001';
const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
const text = new TextEncoder();
const unsigned = encode(text.encode(JSON.stringify({ alg: 'ES256', typ: 'JWT' }))) + '.' + encode(text.encode(JSON.stringify({ sub: adminId, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 60 })));
const signature = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, text.encode(unsigned)));
const validToken = unsigned + '.' + encode(signature);
const publishable = 'sb_publishable_synthetic_local_only';
const serverSecret = 'sb_secret_synthetic_local_only';
const fixture = await Deno.readFile('/service/valid.bin');
const bundle = await Deno.readFile('/service/final.eszip');
let writes = 0;
const envVars = Object.entries({
  SUPABASE_URL: 'http://127.0.0.1:9000',
  SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: publishable }),
  SUPABASE_SECRET_KEYS: JSON.stringify({ default: serverSecret }),
  RECIPE_IMAGE_ADMIN_USER_ID: adminId,
  RECIPE_IMAGE_ALLOWED_ORIGINS: 'http://localhost:5173',
});

Deno.serve(async request => {
  const path = new URL(request.url).pathname;
  if (path === '/auth/v1/user') {
    return request.headers.get('apikey') === publishable && request.headers.get('authorization') === `Bearer ${validToken}` && await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, keys.publicKey, signature, text.encode(unsigned))
      ? Response.json({ id: adminId, role: 'authenticated' })
      : new Response(null, { status: 401 });
  }
  if (/^\/storage\/v1\/object\/recipe-images\/recipes\/[0-9a-f-]{36}\.webp$/.test(path)) {
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (request.headers.get('apikey') !== serverSecret || request.headers.has('authorization') ||
        request.headers.get('x-upsert') !== 'false' || bytes.length !== fixture.length ||
        !bytes.every((value, index) => value === fixture[index])) return new Response(null, { status: 400 });
    writes++;
    return Response.json({ Key: path.substring('/storage/v1/object/'.length) });
  }
  if (path !== '/upload-recipe-image') return new Response(null, { status: 404 });
  const worker = await EdgeRuntime.userWorkers.create({
    servicePath: '/stage/supabase/functions/upload-recipe-image',
    maybeEszip: bundle,
    memoryLimitMb: 256,
    cpuTimeSoftLimitMs: 2000,
    cpuTimeHardLimitMs: 2000,
    workerTimeoutMs: 150000,
    noNpm: true,
    allowRemoteModules: false,
    forceCreate: true,
    envVars,
  });
  return await worker.fetch(request);
});

setTimeout(async () => {
  try {
    const url = 'http://127.0.0.1:9000/upload-recipe-image';
    const denied = await fetch(url, { method: 'POST', body: fixture });
    if (denied.status !== 401 || writes !== 0) throw new Error('Denied request mismatch');
    const apiKeyOnly = await fetch(url, { method: 'POST', headers: { apikey: publishable }, body: fixture });
    if (apiKeyOnly.status !== 401 || writes !== 0) throw new Error('API-key-only request mismatch');
    const forged = await fetch(url, { method: 'POST', headers: { authorization: 'Bearer invalid.jwt.signature', 'content-type': 'image/webp' }, body: fixture });
    if (forged.status !== 401 || writes !== 0) throw new Error('Forged token mismatch');
    const accepted = await fetch(url, { method: 'POST', headers: {
      authorization: `Bearer ${validToken}`, 'content-type': 'image/webp',
    }, body: fixture });
    const result = await accepted.json();
    if (accepted.status !== 200 || result.ok !== true || result.width !== 64 || result.height !== 64 ||
        result.size !== fixture.length || writes !== 1) throw new Error(`Accepted request mismatch: ${accepted.status} ${result.code ?? ''}`);
    console.log('KINGAS_MODERN_KEYS_SMOKE_OK');
  } catch (error) {
    console.error('KINGAS_MODERN_KEYS_SMOKE_FAILED', String(error));
  }
}, 1000);
