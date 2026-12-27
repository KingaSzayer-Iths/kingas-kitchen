// Testar det färdiga ESZIP-paketet utan källfiler eller externa tjänster.
const adminId = '00000000-0000-4000-8000-000000000001';
const validToken = 'synthetic.admin.token';
const fixture = await Deno.readFile('/service/valid.bin');
const bundle = await Deno.readFile('/service/final.eszip');
let writes = 0;
const envVars = Object.entries({
  SUPABASE_URL: 'http://127.0.0.1:9000',
  SUPABASE_ANON_KEY: 'synthetic-publishable',
  SUPABASE_SERVICE_ROLE_KEY: 'synthetic.server.token',
  RECIPE_IMAGE_ADMIN_USER_ID: adminId,
  RECIPE_IMAGE_ALLOWED_ORIGINS: 'http://localhost:5173',
});

Deno.serve(async request => {
  const path = new URL(request.url).pathname;
  if (path === '/auth/v1/user') {
    return request.headers.get('authorization') === `Bearer ${validToken}`
      ? Response.json({ id: adminId, role: 'authenticated' })
      : new Response(null, { status: 401 });
  }
  if (/^\/storage\/v1\/object\/recipe-images\/recipes\/[0-9a-f-]{36}\.webp$/.test(path)) {
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (request.headers.get('authorization') !== 'Bearer synthetic.server.token' ||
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
    const accepted = await fetch(url, { method: 'POST', headers: {
      authorization: `Bearer ${validToken}`, 'content-type': 'image/webp',
    }, body: fixture });
    const result = await accepted.json();
    if (accepted.status !== 200 || result.ok !== true || result.width !== 64 || result.height !== 64 ||
        result.size !== fixture.length || writes !== 1) throw new Error(`Accepted request mismatch: ${accepted.status} ${result.code ?? ''}`);
    console.log('KINGAS_ESZIP_SMOKE_OK');
  } catch (error) {
    console.error('KINGAS_ESZIP_SMOKE_FAILED', String(error));
  }
}, 1000);
