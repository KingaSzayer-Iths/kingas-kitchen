// Skrivskyddad kontroll av den tidigare godkända syntetiska bildens publika frånvaro.
(async () => {
  const marker = '__kingasLifecyclePublicAbsence';
  if (globalThis[marker]) {
    console.log('Kontrollen har redan påbörjats. Invänta granskning.');
    return;
  }
  const state = { stage: 'Förkontroll', requests: 0 };
  globalThis[marker] = state;
  try {
    if (location.origin !== 'http://localhost:5173') throw Error();
    const { supabase } = await import('/src/lib/supabase.ts');
    const origin = new URL(supabase.supabaseUrl).origin;
    const expected = prompt('Ange origin_sha256 från SQL97 (inte en API-nyckel)')?.trim().toLowerCase();
    const actual = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(origin))), b => b.toString(16).padStart(2, '0')).join('');
    if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(origin) || actual !== expected) throw Error();
    const url = new URL('/storage/v1/object/public/recipe-images/recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp', origin);
    // Undvik tidigare cachelagrad bildhämtning.
    url.searchParams.set('cleanup_check', crypto.randomUUID());
    state.stage = 'Publik hämtning';
    state.requests = 1;
    const response = await fetch(url, { method: 'GET', cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(15000) });
    state.http = response.status;
    let storageStatus;
    if (response.status === 400) {
      try { storageStatus = Number((await response.json()).statusCode); } catch { /* Endast entydigt svar godkänns. */ }
    }
    if (storageStatus === 404) state.storageStatus = 404;
    state.absent = response.status === 404 || (response.status === 400 && storageStatus === 404);
    if (!state.absent) throw Error();
    state.stage = 'Godkänd';
    console.log('KINGAS_LIFECYCLE_PUBLIC_ABSENCE_OK', state);
  } catch {
    console.log('KINGAS_LIFECYCLE_PUBLIC_ABSENCE_STOPPED', state);
  }
})();
