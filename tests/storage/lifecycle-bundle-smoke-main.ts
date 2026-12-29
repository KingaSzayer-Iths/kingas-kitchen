// Kör båda färdiga ESZIP-paketen med syntetisk Auth, RPC och Storage utan nätverk.
const adminId = '00000000-0000-4000-8000-000000000001';
const objectId = '00000000-0000-4000-8000-000000000002';
const operationId = '00000000-0000-4000-8000-000000000003';
const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
const text = new TextEncoder();
const unsigned = encode(text.encode(JSON.stringify({ alg: 'ES256', typ: 'JWT' }))) + '.' + encode(text.encode(JSON.stringify({ sub: adminId, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 60 })));
const signature = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, text.encode(unsigned)));
const token = unsigned + '.' + encode(signature);
const publishable = 'sb_publishable_synthetic_local_only';
const serverSecret = 'sb_secret_synthetic_local_only';
const fixture = await Deno.readFile('/service/valid.bin');
const bundles = { 'upload-recipe-image': await Deno.readFile('/service/upload.eszip'), 'manage-recipe-images': await Deno.readFile('/service/manage.eszip') };
const envVars = Object.entries({ SUPABASE_URL: 'http://127.0.0.1:9000', SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: publishable }), SUPABASE_SECRET_KEYS: JSON.stringify({ default: serverSecret }), RECIPE_IMAGE_ADMIN_USER_ID: adminId, RECIPE_IMAGE_ALLOWED_ORIGINS: 'http://localhost:5173' });
let path = '';
let writes = 0;
let deletes = 0;
let held = true;
let removed = false;
let uncertain = false;
const calls: string[] = [];
const bad = () => new Response(null, { status: 400 });
const check = (condition: boolean, label: string) => { if (!condition) throw Error(label); console.log('PASS ' + label); };

Deno.serve(async request => {
  const route = new URL(request.url).pathname;
  if (route === '/auth/v1/user') return request.headers.get('apikey') === publishable && request.headers.get('authorization') === `Bearer ${token}` && await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, keys.publicKey, signature, text.encode(unsigned)) ? Response.json({ id: adminId, role: 'authenticated' }) : new Response(null, { status: 401 });
  if (route.startsWith('/rest/') || route.startsWith('/storage/')) {
    if (request.headers.get('apikey') !== serverSecret || request.headers.has('authorization')) return bad();
    if (route === '/rest/v1/rpc/recipe_image_manage') {
      const { p_action, p_payload } = await request.json();
      calls.push(p_action);
      if (p_action === 'claim') { if (path || !/^recipes\/[0-9a-f-]{36}\.webp$/.test(p_payload.path)) return bad(); path = p_payload.path; return Response.json({ ok: true }); }
      if (p_action === 'complete_upload') return Response.json({ ok: p_payload.path === path && p_payload.size === fixture.length && writes === 1 });
      if (p_action === 'list') return Response.json({ total: removed ? 0 : 1, images: removed ? [] : [{ path, objectId }] });
      if (p_payload.path !== path || p_payload.objectId !== objectId) return bad();
      if (p_action === 'reserve') return Response.json(held ? { ok: false } : { ok: true, operationId });
      if (p_action === 'begin_delete') return Response.json({ ok: !held && p_payload.operationId === operationId });
      if (p_action === 'finish_delete') return Response.json({ ok: removed && p_payload.operationId === operationId, deleted: removed });
      if (p_action === 'reconcile') return Response.json({ ok: removed, deleted: removed });
      return bad();
    }
    if (route === '/storage/v1/object/recipe-images/' + path && request.method === 'POST') {
      const bytes = new Uint8Array(await request.arrayBuffer());
      if (calls.at(-1) !== 'claim' || request.headers.get('x-upsert') !== 'false' || bytes.length !== fixture.length || !bytes.every((value, i) => value === fixture[i])) return bad();
      writes++; return Response.json({ Key: 'recipe-images/' + path });
    }
    if (route === '/storage/v1/object/recipe-images' && request.method === 'DELETE') {
      const body = await request.json();
      if (held || calls.at(-1) !== 'begin_delete' || body.prefixes?.length !== 1 || body.prefixes[0] !== path) return bad();
      deletes++; removed = true;
      return uncertain ? new Response(null, { status: 503 }) : Response.json([{ id: objectId, name: path }]);
    }
    return bad();
  }
  const name = route.slice(1) as keyof typeof bundles;
  if (!Object.hasOwn(bundles, name)) return new Response(null, { status: 404 });
  const worker = await EdgeRuntime.userWorkers.create({ servicePath: `/stage/supabase/functions/${name}`, maybeEszip: bundles[name], memoryLimitMb: 256, cpuTimeSoftLimitMs: 2000, cpuTimeHardLimitMs: 2000, workerTimeoutMs: 150000, noNpm: true, allowRemoteModules: false, forceCreate: true, envVars });
  return await worker.fetch(request);
});

setTimeout(async () => {
  try {
    const root = 'http://127.0.0.1:9000';
    const upload = (authorization?: string) => fetch(root + '/upload-recipe-image', { method: 'POST', headers: { 'content-type': 'image/webp', ...(authorization ? { authorization } : {}) }, body: fixture });
    const manage = (action: string, authorization = `Bearer ${token}`) => fetch(root + '/manage-recipe-images', { method: 'POST', headers: { 'content-type': 'application/json', authorization }, body: JSON.stringify({ action, path, objectId }) });
    check((await upload()).status === 401 && calls.length === 0, 'upload rejects missing JWT');
    check((await manage('list', 'Bearer invalid.jwt.signature')).status === 401 && calls.length === 0, 'management rejects invalid JWT');
    const accepted = await upload(`Bearer ${token}`); const result = await accepted.json();
    check(accepted.status === 200 && result.ok && result.width === 64 && result.height === 64 && result.size === fixture.length && writes === 1 && calls.join(',') === 'claim,complete_upload', 'actual packaged decoder and guarded upload');
    const listed = await manage('list'); const inventory = await listed.json();
    check(listed.status === 200 && inventory.inventory.total === 1 && inventory.inventory.images[0].path === path, 'management package inventory');
    check((await manage('remove')).status === 409 && deletes === 0, 'protected deletion refused');
    held = false; uncertain = true;
    check((await manage('remove')).status === 502 && deletes === 1 && calls.at(-1) === 'begin_delete', 'uncertain deletion no automatic retry');
    const reconciled = await manage('reconcile');
    check(reconciled.status === 200 && (await reconciled.json()).deleted && deletes === 1, 'reconcile without second deletion');
    console.log('KINGAS_LIFECYCLE_ESZIP_SMOKE_OK');
  } catch (error) { console.error('KINGAS_LIFECYCLE_ESZIP_SMOKE_FAILED', String(error)); }
}, 1000);
