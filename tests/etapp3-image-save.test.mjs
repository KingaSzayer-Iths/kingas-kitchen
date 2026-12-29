import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { createServer } from 'vite';
import { readFile } from 'node:fs/promises';

const origin = 'https://image-save.supabase.invalid';
const path = 'recipes/00000000-0000-4000-8000-000000000001.webp';
const imageUrl = `${origin}/storage/v1/object/public/recipe-images/${path}`;
const id = 'synthetic-recipe';
const createdAt = '2026-01-01T12:00:00.000Z';
const sourceUrl = 'https://synthetic-source.invalid/recipe';
const image = { blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/webp' }), width: 64, height: 32, originalSize: 10 };
const fields = {
  title: 'Syntetisk soppa', slug: 'syntetisk-soppa', description: 'En testsoppa.', category: 'Soppor',
  subcategory: 'Grönsakssoppor', occasions: ['Vardagsmiddag'], prepTimeMinutes: '2', cookTimeMinutes: '10',
  servings: '2', difficulty: 'Lätt', imageUrl: '', imageAlt: 'Soppa', isFeatured: false,
  ingredients: [{ id: 'ing-1', rowId: '0', name: 'Vatten', amount: '2', unit: 'dl' }], instructions: ['Koka vattnet.'],
};
const originalFetch = globalThis.fetch;
let server, service, workflow, checks, mapper, prepareRecipeForm, RecipeServiceError, auth, respond;
let requests = [], unexpectedRequests = 0;

before(async () => {
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    if (request.url !== `${origin}/functions/v1/upload-recipe-image` || request.method !== 'POST') {
      unexpectedRequests++;
      throw new Error('Nätverksanrop spärrat');
    }
    requests.push(request);
    return respond(request);
  };
  server = await createServer({
    configFile: false, envDir: false, appType: 'custom', logLevel: 'silent',
    server: { middlewareMode: true, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(origin),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('synthetic-publishable-key'),
    },
  });
  service = await server.ssrLoadModule('/src/services/recipeImageService.ts');
  workflow = await server.ssrLoadModule('/src/pages/Admin/recipeSaveWorkflow.ts');
  checks = await server.ssrLoadModule('/src/pages/Admin/recipeSaveChecks.ts');
  mapper = await server.ssrLoadModule('/src/utils/recipeMapper.ts');
  ({ prepareRecipeForm } = await server.ssrLoadModule('/src/components/RecipeForm/recipeFormData.ts'));
  ({ RecipeServiceError } = await server.ssrLoadModule('/src/services/recipeService.ts'));
  const { supabase } = await server.ssrLoadModule('/src/lib/supabase.ts');
  const { ADMIN_USER_ID } = await server.ssrLoadModule('/src/lib/adminAuth.ts');
  auth = allowed => { supabase.auth.getSession = async () => ({ data: { session: allowed ? { access_token: 'synthetic-token', user: { id: ADMIN_USER_ID } } : null }, error: null }); };
  auth(true);
});

after(async () => {
  try { await server?.close(); assert.equal(unexpectedRequests, 0); }
  finally { globalThis.fetch = originalFetch; }
});

function success(overrides = {}) {
  return Response.json({ ok: true, path, imageUrl, width: image.width, height: image.height, size: image.blob.size, ...overrides });
}

function dataFor(overrides = {}) {
  const result = prepareRecipeForm({ ...fields, ...overrides }, { hasLocalImage: true });
  assert.ok(result.data);
  return result.data;
}

function makeRecipe(data = dataFor(), reference = imageUrl) {
  const { importedFromUrl, ...publicData } = data;
  void importedFromUrl;
  return { ...publicData, id, createdAt, imageUrl: reference, tagIds: data.tagIds ?? [] };
}

function harness({ data = dataFor(), editingRecipe, chosenImage = image, sources = [], recipes = [], afterRecipes, afterSources, onWrite, onUpload, onRead, active = () => true } = {}) {
  const calls = [];
  let stored = recipes;
  let storedSources = sources;
  const input = { data, id, createdAt, editingRecipe, image: chosenImage };
  const deps = {
    isActive: active,
    status() {},
    async read() { calls.push('read'); return onRead ? onRead(calls, stored, storedSources) : { recipes: stored, sources: storedSources }; },
    async upload(value) { calls.push('upload'); assert.equal(value, chosenImage); return onUpload ? onUpload() : imageUrl; },
    async write(value) {
      calls.push('write');
      const saved = makeRecipe(value, value.imageUrl);
      saved.tagIds = value.tagIds ?? editingRecipe?.tagIds ?? [];
      stored = afterRecipes ?? [saved];
      storedSources = afterSources ?? (value.importedFromUrl ? [{ recipeId: id, importedFromUrl: value.importedFromUrl }] : storedSources);
      return onWrite ? onWrite(value, saved) : saved;
    },
  };
  return { calls, input, deps, run: () => workflow.runRecipeSave(input, deps) };
}

test('Bildupload använder exakt den färdiga blobben och endast användarens syntetiska autentisering', async () => {
  requests = [];
  respond = () => success();
  assert.equal(await service.uploadRecipeImage(image), imageUrl);
  assert.equal(requests.length, 1);
  const request = requests[0];
  assert.equal(request.headers.get('authorization'), 'Bearer synthetic-token');
  assert.equal(request.headers.get('apikey'), 'synthetic-publishable-key');
  assert.equal(request.headers.get('content-type'), 'image/webp');
  assert.deepEqual(new Uint8Array(await request.arrayBuffer()), new Uint8Array(await image.blob.arrayBuffer()));
  assert.equal(request.redirect, 'error');
});

test('Obehörig session och ogiltig lokal bild stoppas före nätverksanrop', async () => {
  requests = [];
  auth(false);
  try { await assert.rejects(service.uploadRecipeImage(image), /Logga in/); }
  finally { auth(true); }
  await assert.rejects(service.uploadRecipeImage({ ...image, width: 1601 }), /ogiltig/);
  assert.equal(requests.length, 0);
});

test('Felaktig bildadress, sökväg, storlek eller dimension samt oläsbart svar är osäkra', async () => {
  for (const overrides of [
    { imageUrl: 'https://other.invalid/image.webp' }, { path: '../image.webp' },
    { imageUrl: `${imageUrl}?extra=true` }, { size: 2 }, { width: 65 },
  ]) {
    requests = [];
    respond = () => success(overrides);
    await assert.rejects(service.uploadRecipeImage(image), /kunde inte bekräftas/);
    assert.equal(requests.length, 1);
  }
  respond = () => new Response('invalid', { status: 200 });
  await assert.rejects(service.uploadRecipeImage(image), /kunde inte bekräftas/);
});

test('Känd serveravvisning ger svenskt meddelande och osäkert svar upprepas aldrig automatiskt', async () => {
  requests = [];
  respond = () => Response.json({ ok: false, code: 'SIZE', message: 'raw secret' }, { status: 413 });
  await assert.rejects(service.uploadRecipeImage(image), /högst 1 MB/);
  respond = () => Response.json({ ok: false, code: 'UPLOAD_UNCONFIRMED' }, { status: 502 });
  await assert.rejects(service.uploadRecipeImage(image), /extra bild/);
  respond = () => { throw new Error('synthetic network failure'); };
  await assert.rejects(service.uploadRecipeImage(image), /kunde inte bekräftas/);
  assert.equal(requests.length, 3);
});

test('Gatewayns 401/403 avvisas begripligt även utan funktionens JSON-format', async () => {
  requests = [];
  respond = () => Response.json({ message: 'synthetic gateway' }, { status: 401 });
  await assert.rejects(service.uploadRecipeImage(image), /Logga in igen/);
  respond = () => new Response('synthetic gateway', { status: 403 });
  await assert.rejects(service.uploadRecipeImage(image), /behörighet/);
  assert.equal(requests.length, 2);
});

test('Bekräftad uppladdning återanvänds endast för samma blob och dimensioner', async () => {
  let count = 0;
  const cache = service.createRecipeImageUploadCache(async () => { count++; return imageUrl; });
  await cache.resolve(image);
  await cache.resolve({ ...image });
  assert.equal(count, 1);
  await cache.resolve({ ...image, blob: new Blob([image.blob], { type: 'image/webp' }) });
  assert.equal(count, 2);
  await cache.resolve(image);
  cache.clear();
  await cache.resolve(image);
  assert.equal(count, 4);
});

test('Osäker uppladdning lagras aldrig som bekräftad och kräver uttryckligt nytt försök', async () => {
  let count = 0;
  const cache = service.createRecipeImageUploadCache(async () => { if (++count === 1) throw Error('osäker'); return imageUrl; });
  await assert.rejects(cache.resolve(image), /osäker/);
  assert.equal(count, 1);
  assert.equal(await cache.resolve(image), imageUrl);
  assert.equal(count, 2);
});

test('Formuläret godtar en saknad bildadress enbart vid lokalt bildval; slutlig validering är strikt', () => {
  assert.ok(prepareRecipeForm(fields).issues.some(issue => issue.field === 'imageUrl'));
  const data = dataFor({ imageUrl: sourceUrl });
  assert.equal(data.imageUrl, '');
  assert.throws(() => mapper.validateRecipeForWrite({ ...data, id, createdAt }), /bildsökväg/);
  assert.ok(prepareRecipeForm({ ...fields, title: '' }, { hasLocalImage: true }).issues.some(issue => issue.field === 'title'));
});

test('CREATE med bild validerar före uppladdning, sparar riktig URL och kontrollerar hela receptet och källan', async () => {
  const h = harness({ data: dataFor({ importedFromUrl: sourceUrl }) });
  const result = await h.run();
  assert.equal(result.kind, 'saved');
  assert.equal(result.recipe.imageUrl, imageUrl);
  assert.deepEqual(h.calls, ['read', 'upload', 'read', 'write', 'read']);
  assert.equal(h.input.data.imageUrl, '');
  assert.equal(Object.hasOwn(result.recipe, 'importedFromUrl'), false);
});

test('UPDATE med bild bevarar ID, datum, befintliga taggar och privat källa', async () => {
  const editingRecipe = { ...makeRecipe(dataFor(), '/images/old.webp'), tagIds: ['oven'] };
  const h = harness({ editingRecipe, recipes: [editingRecipe], sources: [{ recipeId: id, importedFromUrl: sourceUrl }] });
  const result = await h.run();
  assert.equal(result.kind, 'saved');
  assert.deepEqual(result.recipe.tagIds, ['oven']);
  assert.equal(editingRecipe.imageUrl, '/images/old.webp');
});

test('Sparning utan nytt bildval använder befintlig referens utan uppladdning eller extra efterläsning', async () => {
  const h = harness({ data: { ...dataFor(), imageUrl: '/images/old.webp' }, chosenImage: null });
  const result = await h.run();
  assert.equal(result.recipe.imageUrl, '/images/old.webp');
  assert.deepEqual(h.calls, ['read', 'write']);
});

test('Valideringsfel och misslyckad kontroll av privata källor stoppar före uppladdning', async () => {
  for (const options of [
    { data: { ...dataFor(), title: '' } },
    { sources: null },
    { data: dataFor({ importedFromUrl: sourceUrl }), sources: [{ recipeId: 'other', importedFromUrl: sourceUrl }] },
    { data: dataFor({ description: sourceUrl }), sources: [{ recipeId: 'other', importedFromUrl: sourceUrl }] },
  ]) {
    const h = harness(options);
    assert.equal((await h.run()).kind, 'issues');
    assert.deepEqual(h.calls, ['read']);
  }
});

test('Uppladdningsfel stoppar RPC och lämnar receptutkastet oförändrat', async () => {
  const h = harness({ onUpload: () => { throw new service.RecipeImageUploadError('osäker'); } });
  const before = structuredClone(h.input.data);
  await assert.rejects(h.run(), /osäker/);
  assert.deepEqual(h.calls, ['read', 'upload']);
  assert.deepEqual(h.input.data, before);
});

test('Bekräftad RPC-avvisning kan följas av uttryckligt nytt försök med samma uppladdning', async () => {
  let uploads = 0;
  const cache = service.createRecipeImageUploadCache(async () => { uploads++; return imageUrl; });
  const first = harness({ onWrite: () => { throw new RecipeServiceError('CREATE_FAILED', 'avvisad'); } });
  first.deps.upload = cache.resolve;
  await assert.rejects(first.run(), /avvisad/);
  const retry = harness(); retry.deps.upload = cache.resolve;
  assert.equal((await retry.run()).kind, 'saved');
  assert.equal(uploads, 1);
});

test('Osäkert RPC-svar godkänns genom fullständig kontrollhämtning utan ny skrivning', async () => {
  const h = harness({ data: dataFor({ importedFromUrl: sourceUrl }), onWrite: () => { throw new RecipeServiceError('UNCERTAIN_RESULT', 'osäker'); } });
  assert.equal((await h.run()).kind, 'saved');
  assert.equal(h.calls.filter(call => call === 'write').length, 1);
});

test('Osäkert UPDATE med en bevarad privat källa kräver att både ändringen och källan matchar', async () => {
  const editingRecipe = makeRecipe(dataFor(), '/old.webp');
  const data = dataFor({ description: 'En ändrad beskrivning.' });
  const saved = makeRecipe(data);
  const sources = [{ recipeId: id, importedFromUrl: sourceUrl }];
  const rejected = () => { throw new RecipeServiceError('UNCERTAIN_RESULT', 'osäker'); };
  for (const [afterRecipes, afterSources, kind] of [
    [[saved], sources, 'saved'],
    [[saved], [], 'pending'],
    [[{ ...saved, description: editingRecipe.description }], sources, 'pending'],
  ]) {
    const h = harness({ editingRecipe, data, recipes: [editingRecipe], sources, afterRecipes, afterSources, onWrite: rejected });
    assert.equal((await h.run()).kind, kind);
    assert.equal(h.calls.filter(call => call === 'write').length, 1);
  }
});

test('Rätt ID och bildadress räcker inte när receptinnehållet eller källan avviker', async () => {
  const data = dataFor({ importedFromUrl: sourceUrl });
  for (const options of [
    { afterRecipes: [{ ...makeRecipe(data), description: 'Fel beskrivning' }] },
    { afterRecipes: [{ ...makeRecipe(data), ingredients: [{ id: 'wrong', name: 'Fel' }] }] },
    { afterRecipes: [{ ...makeRecipe(data), tagIds: ['oven'] }] },
    { afterRecipes: [{ ...makeRecipe(data), imageUrl: '/wrong.webp' }] },
    { afterSources: [] },
    { afterSources: [{ recipeId: id, importedFromUrl: 'https://other.invalid/recipe' }] },
  ]) {
    const h = harness({ data, ...options, onWrite: () => { throw new RecipeServiceError('UNCERTAIN_RESULT', 'osäker'); } });
    const result = await h.run();
    assert.equal(result.kind, 'pending');
    assert.equal(result.pending.confirmed, false);
    assert.equal(h.calls.filter(call => call === 'write').length, 1);
  }
});

test('Bekräftad skrivning utan verifierbar efterkontroll förblir spärrad', async () => {
  const h = harness({ afterRecipes: [] });
  const result = await h.run();
  assert.equal(result.kind, 'pending');
  assert.equal(result.pending.confirmed, true);
  assert.equal(checks.checkRecipeSaveResult(result.pending.expected, [], []), 'missing');
  assert.equal(checks.checkRecipeSaveResult(result.pending.expected, undefined, []), 'unavailable');
});

test('Kontrollhämtningen jämför skapandedatum även med PostgreSQL:s mikrosekunder', () => {
  const recipe = makeRecipe();
  assert.equal(checks.sameSavedRecipe(recipe, { ...recipe, createdAt: '2026-01-01T12:00:00+00:00' }), true);
  const precise = { ...recipe, createdAt: '2026-01-01T12:00:00.123456+00:00' };
  assert.equal(checks.sameSavedRecipe(precise, { ...precise, createdAt: '2026-01-01T12:00:00.123457+00:00' }), false);
});

test('Samtidig ändring före eller under uppladdning stoppar sparningen', async () => {
  const editingRecipe = makeRecipe(dataFor(), '/old.webp');
  const changed = { ...editingRecipe, description: 'Annan ändring' };
  const first = harness({ editingRecipe, recipes: [changed] });
  assert.equal((await first.run()).kind, 'issues');
  assert.deepEqual(first.calls, ['read']);
  const second = harness({ editingRecipe, recipes: [editingRecipe], onRead: calls => ({ recipes: calls.length > 1 ? [changed] : [editingRecipe], sources: [] }) });
  assert.equal((await second.run()).kind, 'issues');
  assert.deepEqual(second.calls, ['read', 'upload', 'read']);
});

test('Avmontering efter uppladdning stoppar vidare skrivningar', async () => {
  let active = true;
  const h = harness({ active: () => active, onUpload: () => { active = false; return imageUrl; } });
  assert.equal((await h.run()).kind, 'inactive');
  assert.deepEqual(h.calls, ['read', 'upload']);
});

test('Lokalt lås och Web Locks-fallback fungerar utan dubbla anrop', async () => {
  const lock = checks.createRecipeOperationLock();
  assert.equal(lock.acquire(), true);
  assert.equal(lock.acquire(), false);
  lock.release();
  assert.equal(lock.acquire(), true);
  assert.equal(await checks.withRecipeSaveLock(async () => 'saved', 'busy'), 'saved');
  const descriptor = Object.getOwnPropertyDescriptor(globalThis.navigator, 'locks');
  try {
    Object.defineProperty(globalThis.navigator, 'locks', { configurable: true, value: { request: async (_name, _options, callback) => callback(null) } });
    assert.equal(await checks.withRecipeSaveLock(async () => assert.fail('Låset är upptaget'), 'busy'), 'busy');
  } finally {
    if (descriptor) Object.defineProperty(globalThis.navigator, 'locks', descriptor);
    else delete globalThis.navigator.locks;
  }
});

test('Formuläret har en sparknapp och 3D.2:s tillfälliga sparspärr är ersatt', async () => {
  const form = await readFile(new URL('../src/components/RecipeForm/RecipeForm.tsx', import.meta.url), 'utf8');
  const picker = await readFile(new URL('../src/components/RecipeForm/RecipeImagePicker.tsx', import.meta.url), 'utf8');
  assert.equal([...form.matchAll(/type="submit"/g)].length, 1);
  assert.match(form, /disabled=\{isSubmitting \|\| saveBlocked \|\| imageDraft.processing\}/);
  assert.doesNotMatch(picker, /Ångra bildvalet för att kunna spara/);
});

test('Reservbild sparas utan uppladdning och kräver fullständig efterkontroll', async () => {
  const { RECIPE_IMAGE_PLACEHOLDER, RECIPE_IMAGE_PLACEHOLDER_ALT } = await server.ssrLoadModule('/src/utils/recipeImageReference.ts');
  const editingRecipe = makeRecipe();
  const { data } = prepareRecipeForm({ ...fields, imageUrl: RECIPE_IMAGE_PLACEHOLDER, imageAlt: RECIPE_IMAGE_PLACEHOLDER_ALT }, { hasLocalImage: false });
  assert.ok(data);
  const success = harness({ editingRecipe, data, chosenImage: null, recipes: [editingRecipe] });
  assert.equal((await success.run()).kind, 'saved');
  assert.ok(success.calls.includes('read'));
  assert.equal(success.calls.includes('upload'), false);
  const mismatch = harness({ editingRecipe, data, chosenImage: null, recipes: [editingRecipe], afterRecipes: [editingRecipe] });
  assert.equal((await mismatch.run()).kind, 'pending');
  assert.equal(mismatch.calls.filter(call => call === 'write').length, 1);
});

test('Endast den egna kanoniska Storage-adressen identifieras för rensning', async () => {
  const { getRecipeImagePath, getRecipeImagePublicUrl } = await server.ssrLoadModule('/src/utils/recipeImageReference.ts');
  assert.equal(getRecipeImagePath(imageUrl, origin), path);
  assert.equal(getRecipeImagePublicUrl(path), imageUrl);
  for (const other of ['/images/local.png', 'https://other.invalid/image.webp', `${imageUrl}?query=1`, `${imageUrl}/extra`]) {
    assert.equal(getRecipeImagePath(other, origin), undefined);
  }
});
