// Manuell produktionsverifiering efter separat godkännande. Skapar högst ett syntetiskt objekt.
(async () => {
  const marker = '__kingasRecipeImageVerification';
  if (globalThis[marker]) {
    console.log('Testet har redan påbörjats i denna flik. Ingen omkörning.');
    return;
  }
  const state = { stage: 'Förkontroll', uploadAttempts: 0 };
  globalThis[marker] = state;
  const check = (condition, label) => {
    if (!condition) throw new Error(label);
  };
  const sha256 = async bytes => Array.from(new Uint8Array(
    await crypto.subtle.digest('SHA-256', bytes),
  ), byte => byte.toString(16).padStart(2, '0')).join('');

  try {
    check(location.origin === 'http://localhost:5173', 'Fel frontend-origin');
    const { supabase } = await import('/src/lib/supabase.ts');
    const { data, error } = await supabase.auth.getSession();
    check(!error && data.session, 'Administratörssession saknas');
    const key = supabase.supabaseKey;
    const token = data.session.access_token;
    const base = new URL(supabase.supabaseUrl);
    check(base.protocol === 'https:' && /^[a-z]{20}\.supabase\.co$/.test(base.hostname) &&
      base.pathname === '/' && !base.search && !base.hash, 'Fel projektadress');
    check(key?.startsWith('sb_publishable_'), 'Modern publishable key saknas');

    const request = (path, options = {}) => fetch(`${base.origin}${path}`, {
      ...options, credentials: 'omit', cache: 'no-store', redirect: 'error',
      signal: AbortSignal.timeout(30000),
    });
    const list = async authenticated => {
      const response = await request('/storage/v1/object/list/recipe-images', {
        method: 'POST', headers: {
          apikey: key, 'Content-Type': 'application/json',
          ...(authenticated ? { Authorization: `Bearer ${token}` } : {}),
        }, body: JSON.stringify({ prefix: 'recipes', limit: 100, offset: 0 }),
      });
      return { status: response.status, items: response.ok ? await response.json() : null };
    };
    const before = await list(true);
    check(before.status === 200 && Array.isArray(before.items) && before.items.length === 0,
      'Administratörens utgångslista är inte verifierat tom');

    // Bilden skapas från en tom canvas, utan originalfoto eller importerad metadata.
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const context = canvas.getContext('2d', { alpha: false });
    check(context, 'Canvas saknas');
    context.fillStyle = '#519571';
    context.fillRect(0, 0, 64, 64);
    context.fillStyle = '#ffffff';
    context.fillRect(16, 16, 32, 32);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.82));
    check(blob?.type === 'image/webp' && blob.size > 0 && blob.size <= 1000000, 'WebP-konvertering misslyckades');
    const bytes = await blob.arrayBuffer();
    const view = new DataView(bytes);
    const ascii = (offset, length) => String.fromCharCode(...new Uint8Array(bytes, offset, length));
    check(bytes.byteLength >= 20 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP' &&
      view.getUint32(4, true) === bytes.byteLength - 8, 'Ogiltig WebP-struktur');
    const chunks = [];
    for (let offset = 12; offset < bytes.byteLength;) {
      check(offset + 8 <= bytes.byteLength, 'Avkortad chunk');
      const type = ascii(offset, 4);
      const size = view.getUint32(offset + 4, true);
      check(['VP8 ', 'VP8L', 'VP8X', 'ALPH'].includes(type), 'Oväntad WebP-chunk');
      offset += 8 + size + size % 2;
      check(offset <= bytes.byteLength, 'Ogiltig chunklängd');
      chunks.push(type);
    }
    const picture = await createImageBitmap(blob);
    try { check(picture.width === 64 && picture.height === 64, 'Fel dimensioner'); }
    finally { picture.close(); }
    state.size = blob.size;
    state.sha256 = await sha256(bytes);
    console.log('Syntetisk bild före uppladdning', { bytes: state.size, sha256: state.sha256, width: 64, height: 64, chunks });

    // Räkna försöket före anropet. Vid osäkerhet får anropet aldrig upprepas automatiskt.
    state.stage = 'Uppladdning';
    state.uploadAttempts = 1;
    const uploaded = await request('/functions/v1/upload-recipe-image', {
      method: 'POST', headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'image/webp' }, body: blob,
    });
    state.uploadStatus = uploaded.status;
    check(uploaded.status === 200, 'Uppladdningen kunde inte bekräftas');
    const result = await uploaded.json();
    check(typeof result.path === 'string' && /^recipes\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/.test(result.path), 'Oväntad objektsökväg');
    state.path = result.path;
    console.log('Registrerad objektsökväg', state.path);
    const publicPath = `/storage/v1/object/public/recipe-images/${state.path}`;
    check(result.ok === true && result.size === blob.size && result.width === 64 && result.height === 64 &&
      result.imageUrl === `${base.origin}${publicPath}`, 'Oväntad uppladdningsmetadata');

    state.stage = 'Publik läsning';
    const downloaded = await request(publicPath);
    check(downloaded.status === 200 && downloaded.headers.get('content-type')?.split(';')[0] === 'image/webp', 'Publik hämtning misslyckades');
    const received = await downloaded.arrayBuffer();
    check(received.byteLength === blob.size && await sha256(received) === state.sha256, 'Bildens byteintegritet avviker');
    console.log('Publik hämtning HTTP 200, MIME och SHA-256 matchar.');

    state.stage = 'Administratörslistning';
    const admin = await list(true);
    check(admin.status === 200 && Array.isArray(admin.items) && admin.items.length === 1, 'Administratörslistning avviker');
    const item = admin.items[0];
    check(item.name === state.path.split('/')[1] && typeof item.id === 'string' &&
      /^[0-9a-f-]{36}$/i.test(item.id) && item.metadata?.size === blob.size &&
      item.metadata?.mimetype === 'image/webp', 'Listad objektmetadata avviker');
    state.objectId = item.id;
    console.log('Verifierat Storage-objekt', { path: state.path, objectId: state.objectId, bytes: state.size, sha256: state.sha256 });

    state.stage = 'Anonym listning';
    const anon = await list(false);
    check((anon.status === 200 && Array.isArray(anon.items) && anon.items.length === 0) ||
      [401, 403].includes(anon.status), 'Anonym listning avviker');
    console.log('Anonym listning spärrad', { status: anon.status, synligaObjekt: anon.items?.length ?? 0 });
    state.stage = 'Godkänd';
    console.log('KINGAS_POSITIVE_UPLOAD_VERIFICATION_OK', { ...state });
  } catch {
    // Skriv enbart känd testmetadata, aldrig råa svar eller felobjekt.
    console.log('KINGAS_POSITIVE_UPLOAD_VERIFICATION_STOPPED', { ...state });
  }
})();