import assert from 'node:assert/strict';
import { createServer } from 'vite';

const appOrigin = 'https://etapp2.app.invalid';
const supabaseOrigin = 'https://etapp2.supabase.invalid';
const privateUrl = 'https://recipes.invalid/original?recipe=42';
const originInput = 'https://recipes.invalid/go?recipe=42';
const sampleTitle = 'Syntetisk soppa';

const row = {
  id: 'existing-id', title: sampleTitle, slug: 'syntetisk-soppa', description: 'En testsoppa.',
  category: 'Soppor', subcategory: 'Grönsakssoppor', occasions: ['Vardagsmiddag'],
  prep_time_minutes: 0, cook_time_minutes: 12, total_time_minutes: 12, servings: 2,
  difficulty: 'Lätt', image_url: '/images/soppa.webp', image_alt: 'Soppa',
  is_featured: false, ingredients: [{ id: 'ing-1', name: 'Vatten' }],
  instructions: ['Koka vattnet.'], serving_tips: null, default_rating: null,
  created_at: '2026-01-01T00:00:00.000Z',
};

const fields = {
  title: sampleTitle, slug: 'syntetisk-soppa', description: 'En testsoppa.',
  category: 'Soppor', subcategory: 'Grönsakssoppor', occasions: ['Vardagsmiddag'],
  prepTimeMinutes: '0', cookTimeMinutes: '12', servings: '2', difficulty: 'Lätt',
  imageUrl: '/images/soppa.webp', imageAlt: 'Soppa', isFeatured: false,
  ingredients: [{ id: 'ing-1', rowId: '0', name: 'Vatten', amount: '0,5', unit: 'dl' }],
  instructions: [' Koka vattnet. ', ' ', 'Servera.'],
};

const recipeNode = {
  '@type': 'Recipe', name: sampleTitle, description: 'En testsoppa.',
  image: '/photos/soppa.webp', prepTime: 'PT0M', cookTime: 'PT12M', recipeYield: '2 portioner',
  recipeIngredient: ['½ dl vatten'], recipeInstructions: ['Koka vattnet.'],
};

const apiBody = { ok: true, finalUrl: privateUrl, jsonLdObjects: [{ '@graph': [recipeNode] }] };
const sourceRow = { recipe_id: row.id, imported_from_url: privateUrl };
// Testfixturerna använder reserverade domäner och varje svar kommer från en lokal mock.

function listResponse(rows) {
  const range = rows.length > 0 ? `0-${rows.length - 1}/${rows.length}` : '*/0';
  return Response.json(rows, { headers: { 'Content-Range': range } });
}

function deferred() {
  let resolve;
  const promise = new Promise((complete) => { resolve = complete; });
  return { promise, resolve };
}

const originalFetch = globalThis.fetch;
const originalSetTimeout = globalThis.setTimeout;
const originalClearTimeout = globalThis.clearTimeout;
const originalConsoleError = console.error;
let mockRequest;
let requests = [];
let errors = [];
let unexpectedRequests = 0;
let passed = 0;
let failed = 0;
let server;
let auth;
let originalGetSession;

function blockRequest() {
  unexpectedRequests += 1;
  throw new Error('Oväntat nätverksanrop i etapp 2-test.');
}

globalThis.fetch = async (input, init) => {
  const target = typeof input === 'string' ? new URL(input, appOrigin) : input;
  const request = new Request(target, init);
  const url = new URL(request.url);
  if (![appOrigin, supabaseOrigin].includes(url.origin) || !mockRequest) return blockRequest();
  requests.push(request);
  return mockRequest(request, url);
};

async function test(name, fn) {
  requests = [];
  errors = [];
  try {
    await fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (error) {
    failed += 1;
    originalConsoleError(`FAIL: ${name}`, error);
  } finally {
    auth.getSession = originalGetSession;
    mockRequest = undefined;
    globalThis.setTimeout = originalSetTimeout;
    globalThis.clearTimeout = originalClearTimeout;
  }
}

function mockAdmin(userId) {
  auth.getSession = async () => ({
    data: { session: userId ? { access_token: 'synthetic-access-token', user: { id: userId } } : null },
    error: null,
  });
}

function mockImport(respond) {
  mockRequest = (request, url) => {
    if (url.origin !== appOrigin || url.pathname !== '/api/import-recipe' || request.method !== 'POST') {
      return blockRequest();
    }
    return respond(request);
  };
}

try {
  server = await createServer({
    configFile: false,
    envDir: false,
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(supabaseOrigin),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('synthetic-publishable-key'),
    },
    server: { middlewareMode: true, ws: false, watch: null },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
    logLevel: 'silent',
  });
  const { supabase } = await server.ssrLoadModule('/src/lib/supabase.ts');
  auth = supabase.auth;
  originalGetSession = auth.getSession;
  const { ADMIN_USER_ID } = await server.ssrLoadModule('/src/lib/adminAuth.ts');
  const service = await server.ssrLoadModule('/src/services/recipeService.ts');
  const parser = await server.ssrLoadModule('/src/utils/recipeImportParser.ts');
  const importer = await server.ssrLoadModule('/src/services/recipeImporter.ts');
  const { createRecipeSourceLoader } = await server.ssrLoadModule('/src/pages/Admin/recipeSources.ts');
  const { checkRecipeSave, checkUncertainCreate, createRecipeOperationLock } =
    await server.ssrLoadModule('/src/pages/Admin/recipeSaveChecks.ts');
  const { prepareRecipeForm } = await server.ssrLoadModule('/src/components/RecipeForm/recipeFormData.ts');
  const { restoreDialogFocus } = await server.ssrLoadModule('/src/components/ConfirmDialog/dialogFocus.ts');
  const { mapRowToRecipe, validateRecipeWriteData } = await server.ssrLoadModule('/src/utils/recipeMapper.ts');
  const recipe = mapRowToRecipe(row);
  const data = prepareRecipeForm(fields).data;
  const writeInput = { ...data, id: 'created-id', createdAt: row.created_at };
  console.error = (...args) => errors.push(args.map(String).join(' '));

  await test('Utloggad och inloggad utan behörighet nekas före anrop', async () => {
    for (const id of [null, 'user-without-access']) {
      mockAdmin(id);
      await assert.rejects(service.getRecipeSources, { code: 'FORBIDDEN' });
    }
    assert.equal(requests.length, 0);
  });

  await test('Administratör hämtar källor separat. Publika recept har inga privata källfält', async () => {
    mockAdmin(ADMIN_USER_ID);
    mockRequest = (request, url) => {
      if (url.origin !== supabaseOrigin || request.method !== 'GET') return blockRequest();
      if (url.pathname === '/rest/v1/recipe_sources') return listResponse([sourceRow]);
      if (url.pathname === '/rest/v1/recipes') {
        return listResponse([
          { ...row, imported_from_url: privateUrl },
          { ...row, id: 'without-source', slug: 'utan-kalla' },
        ]);
      }
      return blockRequest();
    };
    const sources = await service.getRecipeSources();
    const publicRecipes = await service.getRecipes();
    assert.deepEqual(sources, [{ recipeId: row.id, importedFromUrl: privateUrl }]);
    assert.equal(sources.some((source) => source.recipeId === 'without-source'), false);
    assert.equal(publicRecipes.length, 2);
    assert.equal(JSON.stringify(publicRecipes).includes(privateUrl), false);
    assert.equal(publicRecipes.some((item) => 'importedFromUrl' in item), false);
    assert.match(new URL(requests[0].url).searchParams.get('select'), /imported_from_url/);
    const selectedPublicColumns = new URL(requests[1].url).searchParams.get('select');
    assert.match(selectedPublicColumns, /id,slug,title/);
    assert.doesNotMatch(selectedPublicColumns, /imported_from_url|\*/);
  });

  await test('Misslyckad källhämtning ger felstatus. Ett omförsök kan bekräfta tom lista', async () => {
    mockAdmin(ADMIN_USER_ID);
    let attempts = 0;
    mockRequest = (request, url) => {
      if (url.pathname !== '/rest/v1/recipe_sources' || request.method !== 'GET') return blockRequest();
      attempts += 1;
      return attempts === 1
        ? Response.json({ code: privateUrl, message: privateUrl }, { status: 500 })
        : listResponse([]);
    };
    const states = [];
    const loader = createRecipeSourceLoader((state) => states.push(state));
    assert.equal(await loader.load(), undefined);
    assert.deepEqual(states, [{ status: 'loading' }, { status: 'error' }]);
    assert.deepEqual(errors, ['Fel vid hämtning av privata receptkällor. FETCH_FAILED']);
    assert.deepEqual(await loader.load(), []);
    assert.deepEqual(states.at(-1), { status: 'ready', sources: [] });
  });

  await test('Källhämtning ersätts av en ny och avbrutet svar publiceras inte efter en sessionsrensning', async () => {
    mockAdmin(ADMIN_USER_ID);
    const firstStarted = deferred();
    const secondStarted = deferred();
    const firstReply = deferred();
    const secondReply = deferred();
    let call = 0;
    mockRequest = (request, url) => {
      if (url.pathname !== '/rest/v1/recipe_sources' || request.method !== 'GET') return blockRequest();
      call += 1;
      if (call === 1) {
        firstStarted.resolve();
        return firstReply.promise;
      }
      secondStarted.resolve();
      return secondReply.promise;
    };
    const states = [];
    const loader = createRecipeSourceLoader((state) => states.push(state));
    const first = loader.load();
    await firstStarted.promise;
    const second = loader.load();
    await secondStarted.promise;
    assert.equal(requests[0].signal.aborted, true);
    firstReply.resolve(listResponse([sourceRow]));
    assert.equal(await first, undefined);
    mockAdmin(null);
    loader.cancel();
    assert.equal(requests[1].signal.aborted, true);
    secondReply.resolve(listResponse([sourceRow]));
    assert.equal(await second, undefined);
    assert.deepEqual(states, [{ status: 'loading' }, { status: 'loading' }]);
    assert.equal(errors.some((line) => line.includes(privateUrl)), false);
  });

  await test('Vanlig uppdatering skickar null till befintlig RPC och lämnar källan utanför receptobjektet', async () => {
    mockAdmin(ADMIN_USER_ID);
    mockRequest = async (request, url) => {
      if (url.pathname === '/rest/v1/recipe_sources' && request.method === 'GET') return listResponse([sourceRow]);
      if (url.pathname !== '/rest/v1/rpc/update_recipe' || request.method !== 'POST') return blockRequest();
      const payload = await request.json();
      assert.equal(payload.p_recipe_id, row.id);
      assert.equal(payload.p_recipe.id, row.id);
      assert.equal(payload.p_recipe.created_at, row.created_at);
      assert.equal(payload.p_source_url, null);
      assert.equal('importedFromUrl' in payload.p_recipe, false);
      assert.equal('imported_from_url' in payload.p_recipe, false);
      return Response.json(row);
    };
    const sources = await service.getRecipeSources();
    assert.deepEqual(checkRecipeSave(data, [recipe], sources, row.id), []);
    const saved = await service.updateRecipe({ ...writeInput, id: row.id });
    assert.equal(saved.id, row.id);
    assert.equal(saved.createdAt, row.created_at);
    assert.equal('importedFromUrl' in saved, false);
    assert.deepEqual(await service.getRecipeSources(), sources);
    assert.equal(requests.filter((request) => request.method === 'POST').length, 1);
  });

  await test('Samtliga nio inventerade kategoripar bevaras genom formulär och simulerad UPDATE', async () => {
    mockAdmin(ADMIN_USER_ID);
    const storedPairs = [
      ['Bakning', 'Bullar'], ['Buffé', 'Smårätter'], ['Efterrätter', 'Kakor'], ['Efterrätter', 'Tårtor'],
      ['Förrätter', 'Varma'], ['Grillat', 'Fisk'], ['Grytor', 'Kött'],
      ['Huvudrätter', 'Kyckling'], ['Huvudrätter', 'Pasta'],
    ];
    for (const [category, subcategory] of storedPairs) {
      const savedRow = { ...row, category, subcategory };
      const savedRecipe = mapRowToRecipe(savedRow);
      const prepared = prepareRecipeForm({ ...fields, category, subcategory, title: 'Uppdaterad titel' }, {
        existingClassification: savedRecipe,
      });
      assert.equal(prepared.issues, undefined);
      mockRequest = async (request, requestUrl) => {
        if (request.method !== 'POST' || requestUrl.pathname !== '/rest/v1/rpc/update_recipe') return blockRequest();
        const payload = await request.json();
        assert.equal(payload.p_source_url, null);
        assert.deepEqual([payload.p_recipe.category, payload.p_recipe.subcategory], [category, subcategory]);
        assert.equal(payload.p_recipe.title, 'Uppdaterad titel');
        return Response.json(payload.p_recipe);
      };
      const updated = await service.updateRecipe({ ...savedRecipe, ...prepared.data }, savedRecipe);
      assert.deepEqual([updated.category, updated.subcategory], [category, subcategory]);
    }
    assert.equal(requests.filter(({ method }) => method === 'POST').length, 9);
  });

  await test('Manuella recept och importutkast kräver aktiva och aktuella kategorival', async () => {
    const draft = { ...fields, importedFromUrl: privateUrl };
    for (const base of [fields, draft]) {
      assert.equal(prepareRecipeForm({ ...base, category: '', subcategory: '' }).issues[0].field, 'category');
      assert.equal(prepareRecipeForm({ ...base, category: 'Sallader', subcategory: '' }).issues[0].field, 'subcategory');
      assert.equal(prepareRecipeForm({ ...base, category: 'Bakning', subcategory: 'Bröd' }).issues[0].field, 'subcategory');
      assert.equal(prepareRecipeForm({ ...base, category: 'Sallader', subcategory: 'Varma sallader' }).data.subcategory, 'Varma sallader');
    }
    mockAdmin(ADMIN_USER_ID);
    const legacy = { ...writeInput, category: 'Bakning', subcategory: 'Bröd' };
    const existing = { ...legacy, subcategory: 'Småkakor' };
    const mismatchedRecipe = { ...legacy, id: 'another-id' };
    await assert.rejects(() => service.createRecipe(legacy), { code: 'INVALID_DATA' });
    await assert.rejects(() => service.updateRecipe(legacy, existing), { code: 'INVALID_DATA' });
    await assert.rejects(() => service.updateRecipe(legacy, mismatchedRecipe), { code: 'INVALID_DATA' });
    assert.equal(requests.length, 0);
  });

  await test('Sommarfest bevaras vid redigering men kan inte läggas till som nytt sparvärde', async () => {
    mockAdmin(ADMIN_USER_ID);
    const saved = mapRowToRecipe({ ...row, occasions: ['Sommarfest', 'Brunch'] });
    const edited = { ...fields, occasions: ['Sommarfest', 'Brunch', 'Fika'] };
    const prepared = prepareRecipeForm(edited, { existingClassification: saved });
    assert.equal(prepareRecipeForm(edited).issues[0].field, 'occasions');
    assert.deepEqual(prepared.data.occasions, edited.occasions);
    const input = { ...saved, ...prepared.data };
    await assert.rejects(() => service.createRecipe(input), { code: 'INVALID_DATA' });
    await assert.rejects(() => service.updateRecipe(input, { ...saved, id: 'other-id' }), { code: 'INVALID_DATA' });
    mockRequest = async (request, requestUrl) => {
      if (request.method !== 'POST' || requestUrl.pathname !== '/rest/v1/rpc/update_recipe') return blockRequest();
      const payload = await request.json();
      assert.deepEqual(payload.p_recipe.occasions, edited.occasions);
      return Response.json(payload.p_recipe);
    };
    assert.deepEqual((await service.updateRecipe(input, saved)).occasions, edited.occasions);
    assert.equal(requests.filter(({ method }) => method === 'POST').length, 1);
  });

  await test('CREATE skickar både tomma tillfälleslistor och aktuella sparvärden som arrayer', async () => {
    mockAdmin(ADMIN_USER_ID);
    const expected = [[], ['Fest', 'Romantisk middag']];
    const received = [];
    mockRequest = async (request, requestUrl) => {
      if (request.method !== 'POST' || requestUrl.pathname !== '/rest/v1/rpc/create_recipe') return blockRequest();
      const payload = await request.json();
      received.push(payload.p_recipe.occasions);
      return Response.json(payload.p_recipe);
    };
    for (const occasions of expected) await service.createRecipe({ ...writeInput, occasions });
    assert.deepEqual(received, expected);
  });

  await test('Tom sida trots återstående rader avvisas vid både publik och privat hämtning', async () => {
    mockAdmin(ADMIN_USER_ID);
    for (const [table, item, getRows] of [
      ['recipes', row, service.getRecipes],
      ['recipe_sources', sourceRow, service.getRecipeSources],
    ]) {
      let page = 0;
      mockRequest = (request, url) => {
        if (url.pathname !== `/rest/v1/${table}` || request.method !== 'GET') return blockRequest();
        return ++page === 1
          ? Response.json([item], { headers: { 'Content-Range': '0-0/2' } })
          : Response.json([], { headers: { 'Content-Range': '*/*' } });
      };
      await assert.rejects(getRows, { code: 'FETCH_FAILED' });
      assert.equal(page, 2);
    }
  });

  await test('Publik ingrediens-JSON innehåller bara tillåtna egenskaper och bevarar noll och valfria värden', async () => {
    mockAdmin(ADMIN_USER_ID);
    const ingredients = [
      { id: 'one', name: 'Vatten', amount: 0, unit: 'dl', importedFromUrl: privateUrl },
      { id: 'two', name: 'Salt', internal: { url: privateUrl } },
    ];
    mockRequest = async (request, url) => {
      if (url.pathname !== '/rest/v1/rpc/create_recipe' || request.method !== 'POST') return blockRequest();
      const { p_recipe } = await request.json();
      assert.deepEqual(p_recipe.ingredients, [{ id: 'one', name: 'Vatten', amount: 0, unit: 'dl' }, { id: 'two', name: 'Salt' }]);
      return Response.json(p_recipe);
    };
    const saved = await service.createRecipe({ ...writeInput, ingredients });
    assert.equal(saved.ingredients.length, 2);
    assert.equal(requests.length, 1);
  });

  await test('Valideringsfel och kvalitetsloggar beskriver raden utan att återge känsliga värden', async () => {
    mockAdmin(ADMIN_USER_ID);
    const ingredient = { id: privateUrl, name: privateUrl, amount: -1 };
    await assert.rejects(
      service.createRecipe({ ...writeInput, ingredients: [ingredient] }),
      { code: 'INVALID_DATA', message: 'Ingrediens på rad 1 får inte ha negativ mängd.' }
    );
    assert.equal(requests.length, 0);

    const warnings = [];
    const originalWarn = console.warn;
    console.warn = (...args) => warnings.push(args.map(String).join(' '));
    try {
      const legacy = mapRowToRecipe({ ...row, id: privateUrl, slug: privateUrl, category: privateUrl, ingredients: [ingredient] });
      assert.equal(legacy.ingredients[0].name, privateUrl);
    } finally {
      console.warn = originalWarn;
    }
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /okänd huvudkategori/);
    assert.match(warnings[0], /ingrediensrad 1/);
    assert.equal([...warnings, ...errors].some((line) => line.includes(privateUrl)), false);
  });

  await test('Normalisering tar bort fragment och spårning men bevarar protokoll, port, snedstreck och queryordning', () => {
    const normalize = parser.normalizeUrlForComparison;
    assert.equal(
      normalize('https://RECIPES.invalid:8443/recept/?x=1&UTM_Source=a&x=2&fbclid=b&gclid=c#prep'),
      'https://recipes.invalid:8443/recept/?x=1&x=2'
    );
    for (const [a, b] of [
      ['https://recipes.invalid:8443/recept', 'https://recipes.invalid/recept'],
      ['https://recipes.invalid/recept/', 'https://recipes.invalid/recept'],
      ['https://recipes.invalid/recept?x=1&x=2', 'https://recipes.invalid/recept?x=2&x=1'],
      ['https://recipes.invalid/recept?x=1', 'https://recipes.invalid/recept?x=2'],
      ['https://recipes.invalid/recept', 'http://recipes.invalid/recept'],
    ]) assert.notEqual(normalize(a), normalize(b));
    for (const url of ['', 'inte-en-url', 'https:recipes.invalid', 'ftp://recipes.invalid', 'https://name:pass@recipes.invalid']) {
      assert.equal(normalize(url), undefined);
    }
  });

  await test('Källträff, slugträff och titelträff hittas oberoende med undantag för receptets eget ID', () => {
    const titleMatch = { ...recipe, id: 'title-id', slug: 'annan-slug' };
    const slugMatch = { ...recipe, id: 'slug-id', title: 'Annat namn' };
    const sourceMatch = { ...recipe, id: 'source-id', title: 'Källrecept', slug: 'annan-kalla' };
    const recipes = [titleMatch, slugMatch, sourceMatch];
    const sources = [{ recipeId: sourceMatch.id, importedFromUrl: privateUrl }];
    const imported = { ...data, title: ' SYNTETISK   SOPPA ', importedFromUrl: `${privateUrl}&fbclid=f#top` };
    const matches = parser.findRecipeDuplicates(imported, recipes, sources);
    assert.equal(matches.sourceId, sourceMatch.id);
    assert.equal(matches.slug.id, slugMatch.id);
    assert.equal(matches.title.id, titleMatch.id);
    assert.deepEqual(checkRecipeSave(imported, recipes, sources).map((issue) => issue.field), [
      'importedFromUrl', 'slug', 'titleConfirmation',
    ]);

    assert.deepEqual(checkRecipeSave({ ...recipe, importedFromUrl: privateUrl }, [recipe], [
      { recipeId: recipe.id, importedFromUrl: privateUrl },
    ], recipe.id), []);
  });

  await test('Titelvarning kan bekräftas. Slug och okontrollerad privat källa kan inte godkännas bort', () => {
    const acknowledged = parser.titleAcknowledgement(recipe, data.title);
    assert.deepEqual(checkRecipeSave(data, [recipe], [], undefined, acknowledged).map((issue) => issue.field), ['slug']);
    const variant = { ...data, slug: 'variant-slug' };
    assert.deepEqual(checkRecipeSave(variant, [recipe], []).map((issue) => issue.field), ['titleConfirmation']);
    assert.deepEqual(checkRecipeSave(variant, [recipe], [], undefined, acknowledged), []);
    assert.deepEqual(checkRecipeSave({ ...variant, importedFromUrl: privateUrl }, [], undefined).map(
      (issue) => issue.field
    ), ['importedFromUrl']);
    assert.deepEqual(checkRecipeSave({ ...variant, importedFromUrl: privateUrl }, [], []), []);
  });

  await test('Titelbekräftelse upphör när titeln eller den berörda dubbletten ändras', () => {
    const variant = { ...data, slug: 'variant-slug' };
    const accepted = parser.titleAcknowledgement(recipe, variant.title);
    assert.deepEqual(checkRecipeSave(variant, [recipe], [], undefined, accepted), []);
    for (const [candidate, duplicate] of [
      [variant, { ...recipe, id: 'new-match' }],
      [variant, { ...recipe, title: recipe.title.toUpperCase() }],
      [{ ...variant, title: variant.title.toUpperCase() }, recipe],
    ]) {
      assert.deepEqual(checkRecipeSave(candidate, [duplicate], [], undefined, accepted).map((issue) => issue.field),
        ['titleConfirmation']);
    }
  });

  await test('Manuellt skapande och redigering kontrollerar alla kända privata källor före sparning', () => {
    const sources = [
      { recipeId: recipe.id, importedFromUrl: privateUrl },
      { recipeId: 'other-id', importedFromUrl: originInput },
    ];
    const candidate = {
      ...data,
      title: privateUrl,
      slug: privateUrl,
      description: `Läs mer (${privateUrl}).`,
      imageUrl: `${originInput}&utm_source=test`,
      ingredients: [{ ...data.ingredients[0], unit: originInput }, { id: 'ing-2', name: privateUrl }],
      instructions: [`Servera enligt ${privateUrl}.`],
    };

    for (const editId of [undefined, recipe.id]) {
      const issues = checkRecipeSave(candidate, [], sources, editId);
      assert.deepEqual(issues.map((issue) => issue.field), ['title', 'slug', 'description', 'imageUrl', 'ingredients', 'instructions']);
      assert.doesNotMatch(JSON.stringify(issues), /recipes\.invalid/);
      assert.deepEqual(checkRecipeSave({ ...data, imageUrl: 'https://photos.invalid/soppa.webp' }, [], sources, editId), []);
    }
  });

  await test('Sparning av import kontrollerar även utkastets slutadress och ursprungslänk', () => {
    const candidate = {
      ...data,
      importedFromUrl: privateUrl,
      imageAlt: originInput,
      servingTips: privateUrl,
    };
    assert.deepEqual(
      checkRecipeSave(candidate, [], [], undefined, undefined, originInput).map((issue) => issue.field),
      ['imageAlt', 'servingTips']
    );
    assert.deepEqual(checkRecipeSave({ ...data, importedFromUrl: privateUrl }, [], []), []);
  });

  await test('Pågående eller misslyckad källhämtning blockerar sparning tills en ny kontroll lyckas', async () => {
    mockAdmin(ADMIN_USER_ID);
    const loader = createRecipeSourceLoader(() => {});
    const nextReply = deferred();
    mockRequest = (request, url) => {
      if (url.pathname !== '/rest/v1/recipe_sources' || request.method !== 'GET') return blockRequest();
      if (requests.length === 1) return listResponse([]);
      if (requests.length === 2) return Response.json({ code: 'FETCH_FAILED' }, { status: 500 });
      return nextReply.promise;
    };
    const values = { ...fields, description: privateUrl };
    const original = JSON.stringify(values);
    const candidate = prepareRecipeForm(values).data;
    const preparedSnapshot = JSON.stringify(candidate);
    assert.deepEqual(checkRecipeSave(candidate, [], await loader.load()), []);
    for (const editId of [undefined, recipe.id]) {
      assert.deepEqual(checkRecipeSave(candidate, [], undefined, editId).map((issue) => issue.field), ['importedFromUrl']);
    }
    assert.deepEqual(checkRecipeSave(candidate, [], await loader.load()).map((issue) => issue.field), ['importedFromUrl']);
    const freshSources = loader.load();
    nextReply.resolve(listResponse([sourceRow]));
    assert.deepEqual(checkRecipeSave(candidate, [], await freshSources).map((issue) => issue.field), ['description']);
    assert.equal(JSON.stringify(values), original);
    assert.equal(JSON.stringify(candidate), preparedSnapshot);
    assert.equal(requests.length, 3);
  });

  await test('Giltig import skapar endast ett utkast med validerad slutadress', async () => {
    mockImport(async (request) => {
      assert.deepEqual(await request.json(), { url: originInput });
      return Response.json(apiBody);
    });
    const outcome = await importer.importRecipeFromUrl(originInput);
    assert.equal(outcome.ok, true);
    assert.equal(outcome.draft.importedFromUrl, privateUrl);
    assert.equal(outcome.draft.requestedUrl, originInput);
    assert.equal(outcome.draft.prepTimeMinutes, 0);
    assert.equal(outcome.draft.totalTimeMinutes, 12);
    assert.equal(outcome.draft.ingredients[0].amount, 0.5);
    assert.deepEqual(outcome.missingFields, []);
    assert.equal(requests.length, 1);
  });

  await test('Importtjänsten vidarebefordrar taggförslag separat och ersätter förslagen vid nästa import', async () => {
    mockImport(() => Response.json({
      ...apiBody,
      jsonLdObjects: [{ ...recipeNode, keywords: 'vegetarian, oven' }],
    }));
    const first = await importer.importRecipeFromUrl(originInput);
    assert.equal(first.ok, true);
    assert.deepEqual(first.suggestedTagIds, ['vegetarian', 'oven']);
    assert.equal(Object.hasOwn(first.draft, 'tagIds'), false);
    assert.equal(Object.hasOwn(first.draft, 'suggestedTagIds'), false);

    mockImport(() => Response.json(apiBody));
    const next = await importer.importRecipeFromUrl(originInput);
    assert.equal(next.ok, true);
    assert.deepEqual(next.suggestedTagIds, []);
    assert.equal(Object.hasOwn(next.draft, 'tagIds'), false);
    assert.equal(requests.length, 2);
  });

  await test('Tom eller otillåten importadress stoppas före nätverksanrop', async () => {
    for (const url of ['', 'inte-en-url', 'file:///local', 'https://user:password@recipes.invalid']) {
      const outcome = await importer.importRecipeFromUrl(url);
      assert.equal(outcome.ok, false);
      assert.ok(outcome.message);
    }
    assert.equal(requests.length, 0);
  });

  await test('URL-valideringen blockerar IPv6-loopback med hakparenteser och accepterar vanliga HTTP-adresser', () => {
    for (const address of [
      'http://[::1]/recept', 'https://[0:0:0:0:0:0:0:1]:8443/recept',
      'https://name:password@recipes.invalid/recept', 'file:///recept',
    ]) {
      assert.equal(parser.validateRecipeUrl(address).valid, false);
    }
    for (const address of ['http://recipes.invalid/recept', 'https://recipes.invalid/recept']) {
      assert.equal(parser.validateRecipeUrl(address).valid, true);
    }
  });

  await test('Import, formulär och mapper respekterar PostgreSQL:s gränser för minuter, total och portioner', () => {
    const max = 2_147_483_647;
    const overflow = max + 1;
    assert.equal(parser.parseDurationMinutes('PT0M'), 0);
    assert.equal(parser.parseDurationMinutes(`PT${max}M`), max);
    for (const value of [-1, 0.5, overflow, `PT${overflow}M`, String(overflow)]) {
      assert.equal(parser.parseDurationMinutes(value), undefined);
    }

    const validValues = { ...fields, prepTimeMinutes: '0', cookTimeMinutes: String(max), servings: String(max) };
    const valid = prepareRecipeForm(validValues).data;
    assert.equal(valid.totalTimeMinutes, max);
    assert.equal(valid.servings, max);
    assert.doesNotThrow(() => validateRecipeWriteData(valid));
    for (const [field, overrides] of [
      ['prepTimeMinutes', { prepTimeMinutes: String(overflow) }],
      ['cookTimeMinutes', { cookTimeMinutes: String(overflow) }],
      ['servings', { servings: String(overflow) }],
      [undefined, { prepTimeMinutes: '1' }],
    ]) {
      const result = prepareRecipeForm({ ...validValues, ...overrides });
      assert.equal(result.data, undefined);
      assert.equal(result.issues[0].field, field);
    }
    assert.throws(() => validateRecipeWriteData({ ...valid, prepTimeMinutes: 1, totalTimeMinutes: overflow }), /Totaltid/);
    const imported = parser.buildImportedRecipeDraft([{ ...recipeNode, prepTime: max, cookTime: 1 }], privateUrl);
    assert.equal(imported.draft.totalTimeMinutes, undefined);
    assert.ok(imported.missingFields.some((field) => field.startsWith('Totaltid')));
  });

  await test('Portioner använder samma gräns för numeriska och textbaserade importer', () => {
    for (const count of [1, 101, 2_147_483_647]) {
      assert.equal(parser.parseServings(count), count);
      assert.equal(parser.parseServings(`${count} portioner`), count);
    }
    for (const count of [0, -1, 1.5, 2_147_483_648]) {
      assert.equal(parser.parseServings(count), undefined);
      assert.equal(parser.parseServings(`${count} portioner`), undefined);
    }
    assert.equal(parser.parseServings(['okänt', '150 portioner']), 150);
  });

  await test('Felaktig JSON, fel svarstyp, ogiltig slutadress och råa serverfel hanteras separat', async () => {
    const responses = [
      [() => new Response('trasig JSON', { headers: { 'Content-Type': 'application/json' } }), /oväntat svar/],
      [() => new Response('<html></html>'), /oväntat svar/],
      [() => Response.json({ ...apiBody, jsonLdObjects: {} }), /oväntat svar/],
      [() => Response.json({ ...apiBody, fallbackMeta: { title: 99 } }), /oväntat svar/],
      [() => Response.json({ ...apiBody, finalUrl: 'ftp://recipes.invalid' }), /ogiltig slutadress/],
      [() => Response.json({ ok: false, code: 'FETCH_ERROR', message: privateUrl }, { status: 502 }), /hämta receptet/],
      [() => { throw new TypeError('Network failure'); }, /nätverksfel/],
    ];
    for (const [respond, message] of responses) {
      mockImport(respond);
      const outcome = await importer.importRecipeFromUrl(originInput);
      assert.equal(outcome.ok, false);
      assert.match(outcome.message, message);
      assert.equal(outcome.message.includes(privateUrl), false);
    }
    assert.equal(errors.length, 0);
  });

  await test('Utebliven och oigenkännlig JSON-LD ger begripligt fel. Ofullständig JSON-LD ger tomma kompletteringsfält', async () => {
    for (const jsonLdObjects of [[], [null, 'trasigt'], [{ '@type': 'RecipeCollection' }]]) {
      mockImport(() => Response.json({ ...apiBody, jsonLdObjects }));
      const outcome = await importer.importRecipeFromUrl(originInput);
      assert.equal(outcome.ok, false);
      assert.match(outcome.message, /saknar strukturerad receptdata/);
    }
    mockImport(() => Response.json({
      ...apiBody,
      jsonLdObjects: [{ '@type': 'Recipe', name: sampleTitle, totalTime: 'PT40M', recipeIngredient: [{}] }],
    }));
    const partial = await importer.importRecipeFromUrl(originInput);
    assert.equal(partial.ok, true);
    assert.deepEqual(partial.draft.ingredients, []);
    assert.deepEqual(partial.draft.instructions, []);
    assert.equal(partial.draft.prepTimeMinutes, undefined);
    assert.equal(partial.draft.cookTimeMinutes, undefined);
    assert.equal(partial.draft.totalTimeMinutes, undefined);
    assert.ok(partial.missingFields.includes('Ingredienser'));
    assert.ok(partial.missingFields.includes('Förberedelsetid'));
  });

  await test('Avbruten import ignorerar ett sent svar och en ny import kan lyckas', async () => {
    const oldRequest = deferred();
    mockImport(() => oldRequest.promise);
    const controller = new AbortController();
    const first = importer.importRecipeFromUrl(originInput, controller.signal);
    controller.abort();
    mockImport(() => Response.json(apiBody));
    const next = await importer.importRecipeFromUrl(originInput);
    assert.equal(next.ok, true);
    oldRequest.resolve(Response.json(apiBody));
    assert.deepEqual(await first, { ok: false, cancelled: true, message: 'Hämtningen avbröts.' });
    assert.equal(requests[0].signal.aborted, true);
    assert.equal(requests.length, 2);
  });

  await test('Importens timeout skiljs från användarens avbrytning', async () => {
    const scheduled = deferred();
    const ownTimer = Symbol('importtimer');
    let cleared = false;
    globalThis.setTimeout = (callback, delay, ...args) => {
      if (delay !== 12000) return originalSetTimeout(callback, delay, ...args);
      scheduled.resolve(callback);
      return ownTimer;
    };
    globalThis.clearTimeout = (timer) => {
      if (timer === ownTimer) cleared = true;
      else originalClearTimeout(timer);
    };
    mockImport((request) => new Promise((_resolve, reject) => {
      request.signal.addEventListener('abort', () => reject(request.signal.reason), { once: true });
    }));
    const execution = importer.importRecipeFromUrl(originInput);
    const expire = await scheduled.promise;
    expire();
    const result = await execution;
    assert.equal(result.ok, false);
    assert.equal(result.cancelled, undefined);
    assert.match(result.message, /tog för lång tid/);
    assert.equal(cleared, true);
  });

  await test('Giltigt formulär stöder decimalmängd, extra tomma rader och ordnade tillagningssteg', () => {
    const result = prepareRecipeForm({
      ...fields, ingredients: [...fields.ingredients, { id: 'blank', rowId: '1', name: '', amount: '' }],
    });
    assert.equal(result.data.ingredients.length, 1);
    assert.equal(result.data.ingredients[0].amount, 0.5);
    assert.equal(result.data.totalTimeMinutes, 12);
    assert.deepEqual(result.data.instructions, ['Koka vattnet.', 'Servera.']);
    assert.equal(prepareRecipeForm({ ...fields, imageUrl: 'https://images.invalid/photo.webp' }).issues, undefined);
  });

  await test('Ogiltiga formulärvärden kopplas till rätt fält och ersätts inte med standardvärden', () => {
    for (const [field, overrides] of [
      ['title', { title: ' ' }], ['description', { description: '' }], ['slug', { slug: 'Fel/slug' }],
      ['category', { category: 'Okänd' }], ['subcategory', { subcategory: 'Pasta' }],
      ['prepTimeMinutes', { prepTimeMinutes: '' }], ['cookTimeMinutes', { cookTimeMinutes: '2,5' }],
      ['cookTimeMinutes', { cookTimeMinutes: '-1' }], ['servings', { servings: '0' }],
      ['servings', { servings: '' }], ['imageUrl', { imageUrl: 'javascript:example' }],
      ['imageUrl', { imageUrl: 'https:example' }], ['instructions', { instructions: [' '] }],
      ['ingredients', { ingredients: [] }],
      ['ingredient-0-name', { ingredients: [{ ...fields.ingredients[0], name: '' }] }],
      ['ingredient-0-amount', { ingredients: [{ ...fields.ingredients[0], amount: '-1' }] }],
      ['ingredient-0-amount', { ingredients: [{ ...fields.ingredients[0], amount: 'Infinity' }] }],
    ]) {
      const result = prepareRecipeForm({ ...fields, ...overrides });
      assert.equal(result.data, undefined);
      assert.ok(result.issues.some((issue) => issue.field === field), field);
    }
  });

  await test('En privat slutadress eller ursprungslänk i publika fält ger fel och utkastet ändras inte', () => {
    const values = {
      ...fields,
      importedFromUrl: privateUrl,
      description: `Läs mer (${originInput}).`,
      imageUrl: `${privateUrl}&utm_source=test`,
    };
    const original = JSON.stringify(values);
    const result = prepareRecipeForm(values, { privateUrls: [privateUrl, originInput] });
    assert.deepEqual(result.issues.map((issue) => issue.field), ['description', 'imageUrl']);
    assert.equal(JSON.stringify(result).includes(privateUrl), false);
    assert.equal(JSON.stringify(values), original);
  });

  await test('Ogiltiga äldre ingredienser och steg behöver rättas uttryckligen vid redigering', () => {
    const savedIngredientIds = new Set(['ing-1', 'legacy']);
    const invalidIngredient = prepareRecipeForm({
      ...fields, ingredients: [...fields.ingredients, { id: 'legacy', rowId: 'legacy', name: '', amount: '' }],
    }, { savedIngredientIds });
    assert.equal(invalidIngredient.data, undefined);
    assert.equal(invalidIngredient.issues[0].field, 'ingredient-legacy-name');

    const invalidStep = prepareRecipeForm(fields, { savedInstructionIndexes: new Set([0, 1, 2]), savedIngredientIds });
    assert.equal(invalidStep.data, undefined);
    assert.equal(invalidStep.issues[0].field, 'instruction-1');
    const validEdit = prepareRecipeForm({ ...fields, slug: 'Original_Slug', instructions: ['Koka.', ' ', 'Servera.'] },
      { savedInstructionIndexes: new Set([0, 2]), savedIngredientIds });
    assert.equal(validEdit.data.slug, 'Original_Slug');
    assert.deepEqual(validEdit.data.instructions, ['Koka.', 'Servera.']);
  });

  await test('En tom titel identifieras före omarkerad kategori och ett ogiltigt ingrediensfält', () => {
    const result = prepareRecipeForm({
      ...fields, title: '', category: '', subcategory: '',
      ingredients: [{ ...fields.ingredients[0], amount: '-1' }],
    });
    assert.equal(result.data, undefined);
    assert.ok(result.issues.some(({ field }) => field === 'title'));
    assert.ok(result.issues.some(({ field }) => field === 'ingredient-0-amount'));
  });

  await test('Skrivlåset släpper bara igenom ett CREATE-försök även vid osäkert resultat', async () => {
    mockAdmin(ADMIN_USER_ID);
    const started = deferred();
    const reply = deferred();
    mockRequest = async (request, url) => {
      if (url.pathname !== '/rest/v1/rpc/create_recipe' || request.method !== 'POST') return blockRequest();
      const payload = await request.json();
      assert.equal(payload.p_source_url, privateUrl);
      assert.equal(JSON.stringify(payload.p_recipe).includes(privateUrl), false);
      started.resolve();
      return reply.promise;
    };
    const lock = createRecipeOperationLock();
    const submit = async () => {
      if (!lock.acquire()) return;
      try {
        return await service.createRecipe({ ...writeInput, importedFromUrl: privateUrl });
      } finally {
        lock.release();
      }
    };
    const execution = assert.rejects(submit(), { code: 'UNCERTAIN_RESULT' });
    await started.promise;
    assert.equal(await submit(), undefined);
    reply.resolve(Response.json({ code: 'PGRST003' }, { status: 504 }));
    await execution;
    assert.equal(requests.length, 1);
    assert.equal(lock.busy, false);
  });

  await test('Osäkert CREATE får ett nytt uttryckligt försök med samma ID efter lyckad kontroll', async () => {
    mockAdmin(ADMIN_USER_ID);
    const submittedIds = [];
    mockRequest = async (request, url) => {
      if (url.pathname === '/rest/v1/recipes' && request.method === 'GET') return listResponse([]);
      if (url.pathname !== '/rest/v1/rpc/create_recipe' || request.method !== 'POST') return blockRequest();
      const { p_recipe } = await request.json();
      submittedIds.push(p_recipe.id);
      if (submittedIds.length === 1) return Response.json({ code: 'PGRST003' }, { status: 504 });
      return Response.json(p_recipe);
    };

    await assert.rejects(service.createRecipe(writeInput), { code: 'UNCERTAIN_RESULT' });
    assert.deepEqual(submittedIds, [writeInput.id]);
    const attempt = { id: writeInput.id, confirmed: false };
    assert.equal(checkUncertainCreate(attempt, await service.getRecipes()), 'retry');
    assert.deepEqual(submittedIds, [writeInput.id]);
    const saved = await service.createRecipe(writeInput);
    assert.deepEqual(submittedIds, [writeInput.id, writeInput.id]);
    assert.equal(saved.id, writeInput.id);
  });

  await test('Nytt CREATE blockeras vid träff, misslyckad kontroll eller bekräftad skrivning utan träff', async () => {
    mockAdmin(ADMIN_USER_ID);
    let responseKind = 'found';
    const attempt = { id: writeInput.id, confirmed: false };
    mockRequest = (request, url) => {
      if (url.pathname !== '/rest/v1/recipes' || request.method !== 'GET') return blockRequest();
      if (responseKind === 'found') return listResponse([{ ...row, id: writeInput.id }]);
      if (responseKind === 'empty') return listResponse([]);
      return Response.json({ code: 'FETCH_FAILED' }, { status: 500 });
    };
    assert.equal(checkUncertainCreate(attempt, await service.getRecipes()), 'found');
    responseKind = 'failed';
    const failedResult = await service.getRecipes().catch((error) => {
      assert.equal(error.code, 'FETCH_FAILED');
      return undefined;
    });
    assert.equal(checkUncertainCreate(attempt, failedResult), 'unavailable');
    responseKind = 'empty';
    assert.equal(checkUncertainCreate({ ...attempt, confirmed: true }, await service.getRecipes()), 'confirmed-missing');
    assert.equal(requests.length, 3);
  });

  await test('Ett oväntat undantag under RPC släpper skrivlåset och råa uppgifter stannar i mocken', async () => {
    mockAdmin(ADMIN_USER_ID);
    mockRequest = (request, url) => {
      if (url.pathname !== '/rest/v1/rpc/create_recipe' || request.method !== 'POST') return blockRequest();
      throw new Error(privateUrl);
    };
    const lock = createRecipeOperationLock();
    assert.equal(lock.acquire(), true);
    const operation = service.createRecipe(writeInput).finally(() => lock.release());
    await assert.rejects(operation, (error) => error.code === 'UNCERTAIN_RESULT' && !error.message.includes(privateUrl));
    assert.equal(lock.busy, false);
    assert.equal(lock.acquire(), true);
    lock.release();
    assert.equal(requests.length, 1);
    assert.equal(errors.some((line) => line.includes(privateUrl)), false);
  });

  await test('Ett oväntat parserfel skiljs från nätverksfel och återger inga importerade uppgifter', async () => {
    const nestedType = '['.repeat(15_000) + JSON.stringify(privateUrl) + ']'.repeat(15_000);
    const body = `{"ok":true,"finalUrl":${JSON.stringify(privateUrl)},"jsonLdObjects":[{"@type":${nestedType}}]}`;
    mockImport(() => new Response(body, { headers: { 'Content-Type': 'application/json' } }));
    const result = await importer.importRecipeFromUrl(originInput);
    assert.equal(result.ok, false);
    assert.match(result.message, /tolkades/);
    assert.equal(result.message.includes(privateUrl), false);
  });

  function dialogFocusFixture() {
    const body = {};
    const document = { body, activeElement: body, querySelector: () => null };
    const dialog = { open: false, ownerDocument: document };
    const opener = {
      isConnected: true,
      checkVisibility: () => true,
      focus: () => { document.activeElement = opener; },
    };
    return { body, document, dialog, opener };
  }

  await test('Dialogens fokushantering använder öppnaren när den faktiskt kan fokuseras', () => {
    const { body, document, dialog, opener } = dialogFocusFixture();
    restoreDialogFocus(dialog, opener, body, () => assert.fail('Reservfokus behövdes inte.'));
    assert.equal(document.activeElement, opener);
  });

  await test('Dialogens reservfokus används när öppnaren har tagits bort, är dold eller avvisar fokus', () => {
    for (const unavailable of [{ isConnected: false }, { checkVisibility: () => false }, { focus: () => {} }]) {
      const { body, dialog, opener } = dialogFocusFixture();
      let fallbacks = 0;
      Object.assign(opener, unavailable);
      restoreDialogFocus(dialog, opener, body, () => { fallbacks += 1; });
      assert.equal(fallbacks, 1);
    }
  });

  await test('Sen återställning lämnar en ny modal eller ett senare fokusval i fred', () => {
    const { body, document, dialog, opener } = dialogFocusFixture();
    const fallback = () => assert.fail('Ett senare fokusval får inte skrivas över.');
    dialog.open = true;
    restoreDialogFocus(dialog, opener, body, fallback);
    assert.equal(document.activeElement, body);
    dialog.open = false;
    document.querySelector = () => ({});
    restoreDialogFocus(dialog, opener, body, fallback);
    assert.equal(document.activeElement, body);
    document.querySelector = () => null;
    const newFocus = {};
    document.activeElement = newFocus;
    restoreDialogFocus(dialog, opener, body, fallback);
    assert.equal(document.activeElement, newFocus);
  });

  await test('Inga oväntade externa anrop gjordes', () => {
    assert.equal(unexpectedRequests, 0);
  });
} finally {
  try {
    await server?.close();
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.setTimeout = originalSetTimeout;
    globalThis.clearTimeout = originalClearTimeout;
    if (auth) auth.getSession = originalGetSession;
    console.error = originalConsoleError;
  }
}

console.log(`\nSammanfattning: ${passed}/${passed + failed} tester godkända.`);
if (failed > 0) process.exitCode = 1;
