// Endast den isolerade testmiljön: efterlikna de två API-rutterna utan extern gateway.
const envNames = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'RECIPE_IMAGE_ADMIN_USER_ID', 'RECIPE_IMAGE_ALLOWED_ORIGINS'];
const envVars = envNames.map(name => {
  const value = Deno.env.get(name);
  if (!value) throw new Error('Missing local test configuration');
  return [name, value];
});

Deno.serve(async request => {
  const url = new URL(request.url);
  const upstream = url.pathname === '/auth/v1/user'
    ? 'http://auth:9999/user'
    : url.pathname.startsWith('/storage/v1/object/recipe-images/') || url.pathname.startsWith('/storage/v1/object/public/recipe-images/')
      ? 'http://storage:5000' + url.pathname.substring('/storage/v1'.length)
      : undefined;
  if (upstream) {
    const headers = new Headers(request.headers);
    headers.delete('host');
    headers.delete('content-length');
    headers.set('accept-encoding', 'identity');
    try { return await fetch(upstream, { method: request.method, headers, body: request.body, redirect: 'error' }); }
    catch { return Response.json({ code: 'LOCAL_UPSTREAM_FAILED' }, { status: 503 }); }
  }
  if (url.pathname !== '/upload-recipe-image') return new Response('Not found', { status: 404 });
  try {
    await EdgeRuntime.userWorkers.tryCleanupIdleWorkers(0);
    const worker = await EdgeRuntime.userWorkers.create({
      servicePath: '/service/upload-recipe-image',
      memoryLimitMb: 256,
      cpuTimeSoftLimitMs: 2000,
      cpuTimeHardLimitMs: 2000,
      workerTimeoutMs: 150000,
      noModuleCache: false,
      noNpm: true,
      allowRemoteModules: false,
      forceCreate: true,
      envVars,
      staticPatterns: ['/service/upload-recipe-image/vendor/magick.wasm'],
    });
    return await worker.fetch(request);
  } catch {
    return Response.json({ code: 'LOCAL_RUNTIME_FAILED' }, { status: 503 });
  }
});
