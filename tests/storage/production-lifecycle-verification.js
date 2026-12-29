// Avgränsad produktionskontroll efter separat godkännande. Inga bilddata eller rensningsåtgärder skickas.
(async () => {
  const marker = '__kingasLifecycleProductionVerification';
  if (globalThis[marker]) {
    console.log('Kontrollen har redan påbörjats i denna flik. Invänta granskning.');
    return;
  }
  const state = { stage: 'Förkontroll', checks: {}, requests: 0 };
  globalThis[marker] = state;
  const check = (condition) => { if (!condition) throw new Error('Verification failed'); };
  const digest = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('');
  try {
    check(location.origin === 'http://localhost:5173');
    const { supabase } = await import('/src/lib/supabase.ts');
    const { requireAdminSession } = await import('/src/lib/adminAuth.ts');
    const origin = new URL(supabase.supabaseUrl).origin;
    const originHash = prompt('Ange origin_sha256 från SQL97 (inte en API-nyckel)')?.trim().toLowerCase();
    check(/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(origin) && /^[0-9a-f]{64}$/.test(originHash ?? '') &&
      await digest(new TextEncoder().encode(origin)) === originHash);
    const key = supabase.supabaseKey;
    check(typeof key === 'string' && key.startsWith('sb_publishable_'));
    const session = await requireAdminSession();
    const authorization = `Bearer ${session.access_token}`;

    async function request(label, route, options) {
      state.stage = label;
      state.requests++;
      const response = await fetch(`${origin}${route}`, { ...options, redirect: 'error', credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(30000) });
      state.checks[label] = response.status;
      return response;
    }
    const manage = '/functions/v1/manage-recipe-images';
    const upload = '/functions/v1/upload-recipe-image';
    const json = (body, auth) => ({ method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json', ...(auth ? { Authorization: auth } : {}) }, body: JSON.stringify(body) });
    const invalidUpload = auth => ({ method: 'POST', headers: { apikey: key, 'Content-Type': 'text/plain', ...(auth ? { Authorization: auth } : {}) }, body: 'invalid-synthetic-input' });
    const rejected = response => [401, 403].includes(response.status);

    // Läsoperationen och en ogiltig textnyttolast används även i de negativa autentiseringstesten.
    for (const [label, auth] of [['anonymous', undefined], ['invalid_token', 'Bearer invalid.synthetic.signature']]) {
      check(rejected(await request(`manage_${label}`, manage, json({ action: 'list' }, auth))));
      check(rejected(await request(`upload_${label}`, upload, invalidUpload(auth))));
    }
    const invalidManagement = await request('manage_invalid_action', manage, json({ action: 'invalid-verification-action' }, authorization));
    check(invalidManagement.status === 400 && (await invalidManagement.json()).code === 'INVALID_REQUEST');
    const invalidImage = await request('upload_invalid_type', upload, invalidUpload(authorization));
    check(invalidImage.status === 415 && (await invalidImage.json()).code === 'INVALID_CONTENT_TYPE');

    const path = 'recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp';
    const id = '1267aaac-2fe8-41e2-8b58-0dd144c194c1';
    const listed = await request('manage_admin_inventory', manage, json({ action: 'list' }, authorization));
    check(listed.status === 200);
    const result = await listed.json();
    const inventory = result.inventory;
    check(result.ok === true && inventory?.total === 1 && inventory.used === 0 && inventory.unused === 1 && inventory.totalBytes === 82 && inventory.sizeComplete === true && Array.isArray(inventory.images) && inventory.images.length === 1);
    const image = inventory.images[0];
    check(image.path === path && image.objectId === id && image.registeredId === id && image.size === 82 && Array.isArray(image.recipes) && image.recipes.length === 0 && Array.isArray(image.reviews) && image.reviews.length === 0 && image.canResume === false && image.canRecoverUpload === false);
    const deadline = Date.parse(image.protectionUntil);
    check(Number.isFinite(deadline) && new Date(deadline).toISOString().slice(0, 19) === '2026-12-29T11:44:49');
    check(image.status === (Date.now() < deadline ? 'protected' : 'ready'));
    state.inventory = { total: 1, used: 0, unused: 1, bytes: 82, identity: true, references: 0, reviews: 0, status: image.status, protectionUntil: image.protectionUntil };

    const publicImage = await request('public_image', `/storage/v1/object/public/recipe-images/${path}`, { method: 'GET' });
    check(publicImage.status === 200 && publicImage.headers.get('content-type')?.split(';')[0] === 'image/webp');
    const blob = await publicImage.blob();
    check(blob.size === 82);
    const bitmap = await createImageBitmap(blob);
    try { check(bitmap.width === 2 && bitmap.height === 2); } finally { bitmap.close(); }
    state.publicImage = { bytes: blob.size, width: 2, height: 2, mime: 'image/webp', sha256: await digest(await blob.arrayBuffer()) };
    state.stage = 'Godkänd';
    console.log('KINGAS_LIFECYCLE_FUNCTIONAL_OK', state);
  } catch {
    console.log('KINGAS_LIFECYCLE_FUNCTIONAL_STOPPED', state);
  }
})();
