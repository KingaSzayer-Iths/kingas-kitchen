// Diagnostik av den avbrutna förkontrollen. Ingen uppladdning eller markörändring.
(async () => {
  const marker = globalThis.__kingasRecipeImageVerification;
  const results = [];
  const record = (check, ok, detail = '') => {
    results.push({ kontroll: check, godkänd: Boolean(ok), detalj: detail });
    return Boolean(ok);
  };
  const errorType = error => ['TypeError', 'SyntaxError', 'AbortError', 'TimeoutError', 'SecurityError', 'NotSupportedError'].includes(error?.name)
    ? error.name : 'ANNAT_FEL';

  if (!record('Ursprunglig testmarkör', marker?.stage === 'Förkontroll' && marker.uploadAttempts === 0,
    `Finns: ${Boolean(marker)}; uppladdningsförsök: ${marker?.uploadAttempts === 0 ? 0 : 'okänt/avvikande'}`)) {
    console.table(results);
    console.log('KINGAS_POSITIVE_PRECHECK_DIAGNOSTIC_STOPPED');
    return;
  }

  const originOk = record('Frontend-origin', location.origin === 'http://localhost:5173');
  const fetchOk = record('AbortSignal.timeout', typeof AbortSignal.timeout === 'function');

  let step = 'Supabase-modul';
  try {
    if (!originOk) throw new Error();
    const { supabase } = await import('/src/lib/supabase.ts');
    record('Supabase-modul', Boolean(supabase));
    step = 'Administratörssession';
    const { data, error } = await supabase.auth.getSession();
    const sessionOk = record('Administratörssession finns', !error && Boolean(data?.session?.access_token),
      error ? 'Sessionskontroll returnerade fel' : '');
    const key = supabase.supabaseKey;
    const keyOk = record('Modern publishable key', typeof key === 'string' && key.startsWith('sb_publishable_'));
    let base;
    try { base = new URL(supabase.supabaseUrl); } catch { /* Endast kontrollresultatet visas. */ }
    const urlOk = record('Projektadress', Boolean(base && base.protocol === 'https:' &&
      /^[a-z]{20}\.supabase\.co$/.test(base.hostname) && base.pathname === '/' && !base.search && !base.hash),
      base ? `HTTPS: ${base.protocol === 'https:'}; värdformat: ${/^[a-z]{20}\.supabase\.co$/.test(base.hostname)}; rotadress: ${base.pathname === '/'}; utan query/hash: ${!base.search && !base.hash}` : 'URL kunde inte tolkas');

    if (sessionOk && keyOk && urlOk && fetchOk) {
      try {
        // Samma skrivskyddade listoperation som i den ursprungliga förkontrollen.
        const response = await fetch(`${base.origin}/storage/v1/object/list/recipe-images`, {
          method: 'POST', headers: {
            apikey: key, Authorization: `Bearer ${data.session.access_token}`, 'Content-Type': 'application/json',
          }, body: JSON.stringify({ prefix: 'recipes', limit: 100, offset: 0 }),
          credentials: 'omit', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(30000),
        });
        record('Administratörslistning HTTP', response.status === 200, `HTTP ${response.status}`);
        if (response.ok) {
          const items = await response.json();
          record('Listresultat är en array', Array.isArray(items));
          record('Administratörens utgångslista tom', Array.isArray(items) && items.length === 0,
            Array.isArray(items) ? `Antal: ${items.length}` : 'Oväntat svarsformat');
        }
      } catch (error) {
        record('Administratörslistning', false, `Anrops- eller svarsfel: ${errorType(error)}`);
      }
    } else {
      record('Administratörslistning', false, 'Ej körd: tidigare anslutningsvillkor avviker');
    }
  } catch (error) {
    record(step, false, errorType(error));
  }

  // Den lokala bildkontrollen är oberoende av Storage och använder samma syntetiska motiv.
  step = 'Canvas 2D';
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const context = canvas.getContext('2d', { alpha: false });
    if (!record('Canvas 2D', Boolean(context))) throw new Error();
    context.fillStyle = '#519571';
    context.fillRect(0, 0, 64, 64);
    context.fillStyle = '#ffffff';
    context.fillRect(16, 16, 32, 32);
    step = 'WebP-konvertering';
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.82));
    const blobOk = record('WebP-format och storlek', blob?.type === 'image/webp' && blob.size > 0 && blob.size <= 1000000,
      blob ? `WebP: ${blob.type === 'image/webp'}; byte: ${blob.size}` : 'Ingen blob');
    if (!blobOk) throw new Error();
    step = 'RIFF/WebP-signatur och längd';
    const bytes = await blob.arrayBuffer();
    const view = new DataView(bytes);
    const ascii = (offset, length) => String.fromCharCode(...new Uint8Array(bytes, offset, length));
    if (!record('RIFF/WebP-signatur och längd', bytes.byteLength >= 20 && ascii(0, 4) === 'RIFF' &&
      ascii(8, 4) === 'WEBP' && view.getUint32(4, true) === bytes.byteLength - 8)) throw new Error();
    step = 'WebP-chunkar';
    const chunks = [];
    let chunkOk = true;
    for (let offset = 12; offset < bytes.byteLength;) {
      if (offset + 8 > bytes.byteLength) { chunkOk = false; break; }
      const type = ascii(offset, 4);
      const size = view.getUint32(offset + 4, true);
      chunks.push(type);
      offset += 8 + size + size % 2;
      if (!['VP8 ', 'VP8L', 'VP8X', 'ALPH'].includes(type) || offset > bytes.byteLength) { chunkOk = false; break; }
    }
    record('WebP-chunkar tillåtna och fullständiga', chunkOk, chunks.map(type => /^[A-Za-z0-9 ]{4}$/.test(type) ? type : 'okänd').join(', '));
    step = 'createImageBitmap';
    if (!record('createImageBitmap', typeof createImageBitmap === 'function')) throw new Error();
    const picture = await createImageBitmap(blob);
    try { record('Avkodade dimensioner', picture.width === 64 && picture.height === 64, `${picture.width} × ${picture.height}`); }
    finally { picture.close(); }
    step = 'SHA-256 beräkning';
    if (!record('Web Crypto SHA-256', typeof crypto?.subtle?.digest === 'function')) throw new Error();
    record('SHA-256 beräkning', (await crypto.subtle.digest('SHA-256', bytes)).byteLength === 32);
  } catch (error) {
    record(step, false, errorType(error));
  }

  const markUnchanged = globalThis.__kingasRecipeImageVerification === marker && marker.stage === 'Förkontroll' && marker.uploadAttempts === 0;
  record('Testmarkör oförändrad; ingen uppladdning', markUnchanged);
  console.table(results);
  console.log('KINGAS_POSITIVE_PRECHECK_DIAGNOSTIC_COMPLETE');
})();
