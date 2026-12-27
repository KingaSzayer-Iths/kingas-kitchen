// Fortsättning efter lokalt godkänd ICCP-kontroll. Kör endast efter separat godkännande.
(async () => {
  const state = globalThis.__kingasRecipeImageVerification;
  if (state?.stage !== 'Förkontroll' || state.uploadAttempts !== 0 || state.path || state.continuationStarted) {
    console.log('Fortsättning nekad: ursprunglig testmarkör avviker eller försök har redan påbörjats.');
    return;
  }
  state.continuationStarted = true;
  state.detail = 'Anslutningskontroll';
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
    state.detail = 'sRGB-canvas';
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const context = canvas.getContext('2d', { alpha: false, colorSpace: 'srgb' });
    check(context?.getContextAttributes().colorSpace === 'srgb');
    context.fillStyle = '#519571';
    context.fillRect(0, 0, 64, 64);
    context.fillStyle = '#ffffff';
    context.fillRect(16, 16, 32, 32);
    const sourceBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.82));
    check(sourceBlob?.type === 'image/webp' && sourceBlob.size >= 20 && sourceBlob.size <= 1000000);

    state.detail = 'RIFF och ICCP';
    const input = new Uint8Array(await sourceBlob.arrayBuffer());
    const view = new DataView(input.buffer);
    const four = offset => String.fromCharCode(...input.subarray(offset, offset + 4));
    check(four(0) === 'RIFF' && four(8) === 'WEBP' && view.getUint32(4, true) === input.length - 8);
    const chunks = [];
    for (let offset = 12; offset < input.length;) {
      check(offset + 8 <= input.length);
      const type = four(offset);
      const length = view.getUint32(offset + 4, true);
      const end = offset + 8 + length + length % 2;
      check(['VP8X', 'ICCP', 'ALPH', 'VP8 ', 'VP8L'].includes(type) && end <= input.length);
      if (length % 2) check(input[end - 1] === 0);
      chunks.push({ type, offset, length, end });
      offset = end;
    }
    const profiles = chunks.filter(chunk => chunk.type === 'ICCP');
    const extended = chunks.filter(chunk => chunk.type === 'VP8X');
    check(profiles.length <= 1 && extended.length <= 1);
    if (extended.length) check(extended[0].offset === 12 && extended[0].length === 10);
    const profileFlag = extended.length === 1 && Boolean(input[extended[0].offset + 8] & 0x20);
    check(profileFlag === (profiles.length === 1));
    if (profiles.length) check(profiles[0] === chunks[1] && profiles[0].length > 0);

    // Ta enbart bort den nygenererade profilchunken och dess motsvarande flagga.
    const profile = profiles[0];
    const output = new Uint8Array(input.length - (profile ? profile.end - profile.offset : 0));
    if (profile) {
      output.set(input.subarray(0, profile.offset));
      output.set(input.subarray(profile.end), profile.offset);
      output[extended[0].offset + 8] &= ~0x20;
      new DataView(output.buffer).setUint32(4, output.length - 8, true);
    } else output.set(input);

    state.detail = 'Befintlig serverparser';
    const { inspectWebp } = await import('/supabase/functions/upload-recipe-image/webp.ts');
    const dimensions = inspectWebp(output);
    check(dimensions.width === 64 && dimensions.height === 64);

    state.detail = 'Avkodade sRGB-pixlar';
    const readPixels = async imageBlob => {
      const image = await createImageBitmap(imageBlob);
      try {
        check(image.width === 64 && image.height === 64);
        const target = document.createElement('canvas');
        target.width = image.width;
        target.height = image.height;
        const targetContext = target.getContext('2d', { colorSpace: 'srgb' });
        check(targetContext?.getContextAttributes().colorSpace === 'srgb');
        targetContext.drawImage(image, 0, 0);
        return targetContext.getImageData(0, 0, 64, 64).data;
      } finally { image.close(); }
    };
    const before = await readPixels(sourceBlob);
    const after = await readPixels(new Blob([output], { type: 'image/webp' }));
    check(before.length === after.length && before.every((value, index) => value === after[index]));

    // Den lokalt verifierade sRGB-bilden på 586 byte gav 122 byte utan ICCP.
    check(input.length === 586 && output.length === 122 && profiles.length === 1, 'Den syntetiska bildens tidigare verifierade egenskaper avviker');
    const blob = new Blob([output], { type: 'image/webp' });
    state.size = blob.size;
    state.sha256 = await sha256(output);
    console.log('Normaliserad syntetisk bild', { bytes: state.size, sha256: state.sha256, width: 64, height: 64, removedProfiles: profiles.length, pixelsIdentical: true });
    state.detail = 'Administratörens utgångslista';
    const beforeUpload = await list(true);
    check(beforeUpload.status === 200 && Array.isArray(beforeUpload.items) && beforeUpload.items.length === 0,
      'Administratörens utgångslista är inte verifierat tom');
    check(globalThis.__kingasRecipeImageVerification === state && state.uploadAttempts === 0 && state.stage === 'Förkontroll', 'Testmarkören avviker');
    // Räkna försöket före anropet. Vid osäkerhet får anropet aldrig upprepas automatiskt.
    state.stage = 'Uppladdning';
    state.detail = 'Ett enda godkänt uppladdningsanrop';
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
    state.detail = 'Publik hämtning och SHA-256';
    const downloaded = await request(publicPath);
    check(downloaded.status === 200 && downloaded.headers.get('content-type')?.split(';')[0] === 'image/webp', 'Publik hämtning misslyckades');
    const received = await downloaded.arrayBuffer();
    check(received.byteLength === blob.size && await sha256(received) === state.sha256, 'Bildens byteintegritet avviker');
    console.log('Publik hämtning HTTP 200, MIME och SHA-256 matchar.');

    state.stage = 'Administratörslistning';
    state.detail = 'Objektmetadata och RLS-listning';
    const admin = await list(true);
    check(admin.status === 200 && Array.isArray(admin.items) && admin.items.length === 1, 'Administratörslistning avviker');
    const item = admin.items[0];
    check(item.name === state.path.split('/')[1] && typeof item.id === 'string' &&
      /^[0-9a-f-]{36}$/i.test(item.id) && item.metadata?.size === blob.size &&
      item.metadata?.mimetype === 'image/webp', 'Listad objektmetadata avviker');
    state.objectId = item.id;
    console.log('Verifierat Storage-objekt', { path: state.path, objectId: state.objectId, bytes: state.size, sha256: state.sha256 });

    state.stage = 'Anonym listning';
    state.detail = 'Spärrad anonym listning';
    const anon = await list(false);
    check((anon.status === 200 && Array.isArray(anon.items) && anon.items.length === 0) ||
      [401, 403].includes(anon.status), 'Anonym listning avviker');
    console.log('Anonym listning spärrad', { status: anon.status, synligaObjekt: anon.items?.length ?? 0 });
    state.stage = 'Godkänd';
    state.detail = 'Samtliga Console-kontroller passerade';
    console.log('KINGAS_POSITIVE_UPLOAD_VERIFICATION_OK', { ...state });
  } catch {
    // Skriv enbart känd testmetadata, aldrig råa svar eller felobjekt.
    console.log('KINGAS_POSITIVE_UPLOAD_VERIFICATION_STOPPED', { ...state });
  }
})();