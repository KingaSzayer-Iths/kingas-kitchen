// tests/etapp1.test.mjs
// Enhetstester för ETAPP 1 (recipeMapper, recipeService, recipeContextHelpers)
// Körs via Vite SSR-modulladdare + Node assert/strict utan extra npm-paket.

import assert from 'node:assert/strict';
import { createServer } from 'vite';

const testSupabaseUrl = 'https://etapp1.supabase.invalid';

function createSampleRow(overrides = {}) {
  return {
    id: 'rec-test-1',
    slug: 'klassisk-soppa',
    title: 'Klassisk soppa',
    description: 'En värmande soppa.',
    category: 'Soppor',
    subcategory: 'Grönsakssoppor',
    occasions: ['Vardagsmiddag', 'Helgmiddag'],
    prep_time_minutes: 15,
    cook_time_minutes: 25,
    total_time_minutes: 40,
    servings: 4,
    difficulty: 'Lätt',
    image_url: '/images/recipes/soppa.webp',
    image_alt: 'Skål med klassisk soppa',
    is_featured: true,
    ingredients: [
      { id: 'ing-1', name: 'Morötter', amount: 300, unit: 'g' },
      { id: 'ing-2', name: 'Salt' },
    ],
    instructions: ['Skala morötterna.', 'Koka i buljong.'],
    serving_tips: 'Toppa med persilja.',
    default_rating: 5,
    created_at: '2026-12-01T12:00:00.000Z',
    ...overrides,
  };
}

function createSampleRecipe(overrides = {}) {
  return {
    id: 'rec-test-1',
    slug: 'klassisk-soppa',
    title: 'Klassisk soppa',
    description: 'En värmande soppa.',
    category: 'Soppor',
    subcategory: 'Grönsakssoppor',
    occasions: ['Vardagsmiddag', 'Helgmiddag'],
    prepTimeMinutes: 15,
    cookTimeMinutes: 25,
    totalTimeMinutes: 40,
    servings: 4,
    difficulty: 'Lätt',
    imageUrl: '/images/recipes/soppa.webp',
    imageAlt: 'Skål med klassisk soppa',
    isFeatured: true,
    ingredients: [
      { id: 'ing-1', name: 'Morötter', amount: 300, unit: 'g' },
      { id: 'ing-2', name: 'Salt' },
    ],
    instructions: ['Skala morötterna.', 'Koka i buljong.'],
    servingTips: 'Toppa med persilja.',
    defaultRating: 5,
    createdAt: '2026-12-01T12:00:00.000Z',
    ...overrides,
  };
}

async function runTests() {
  const results = [];
  const originalConsoleWarn = console.warn;
  const originalConsoleError = console.error;
  const originalFetch = globalThis.fetch;
  let viteServer;
  let auth;
  let client;
  let originalGetSession;
  let originalRpc;
  let mockFetch;
  let unexpectedRequests = 0;

  function blockRequest() {
    unexpectedRequests += 1;
    throw new Error('Oväntat nätverksanrop i testmiljön.');
  }

  function stubRpcFetch(rpcName, respond) {
    let attempts = 0;
    mockFetch = async (request) => {
      if (request.method !== 'POST' || new URL(request.url).pathname !== `/rest/v1/rpc/${rpcName}`) {
        return blockRequest();
      }
      attempts += 1;
      return respond();
    };
    return () => attempts;
  }

  async function test(name, fn) {
    try {
      await fn();
      results.push({ name, passed: true });
      console.log(`PASS: ${name}`);
    } catch (err) {
      results.push({ name, passed: false, error: err });
      originalConsoleError(`FAIL: ${name}\n`, err);
    } finally {
      mockFetch = undefined;
      if (auth) auth.getSession = originalGetSession;
      if (client) client.rpc = originalRpc;
    }
  }

  try {
    // Installera mocken före klienten, som behåller fetch-funktionen vid initiering.
    globalThis.fetch = async (input, init) => {
      const request = new Request(input, init);
      if (new URL(request.url).origin !== testSupabaseUrl || !mockFetch) {
        return blockRequest();
      }
      return mockFetch(request);
    };

    viteServer = await createServer({
      configFile: false,
      envDir: false,
      define: {
        'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(testSupabaseUrl),
        'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('synthetic-publishable-key'),
      },
      server: { middlewareMode: true, ws: false, watch: null },
      appType: 'custom',
      optimizeDeps: { noDiscovery: true },
      logLevel: 'silent',
    });

    const mapper = await viteServer.ssrLoadModule('/src/utils/recipeMapper.ts');
    const supabaseMod = await viteServer.ssrLoadModule('/src/lib/supabase.ts');
    const adminAuth = await viteServer.ssrLoadModule('/src/lib/adminAuth.ts');
    const service = await viteServer.ssrLoadModule('/src/services/recipeService.ts');
    const ctxHelpers = await viteServer.ssrLoadModule('/src/context/recipeContextHelpers.ts');
    client = supabaseMod.supabase;
    auth = client.auth;
    originalGetSession = auth.getSession;
    originalRpc = client.rpc;

    // Tysta avsiktliga varningar/felloggar under negativa tester men samla dem för kontroll
    let capturedWarns = [];
    let capturedErrors = [];
    console.warn = (...args) => {
      capturedWarns.push(args.map(String).join(' '));
    };
    console.error = (...args) => {
      capturedErrors.push(args.map(String).join(' '));
    };

    // --- 1. recipeMapper.ts ---

    await test('Giltiga receptdata & roundtrip camelCase <-> snake_case + privata källor', () => {
      capturedWarns = [];
      const recipe = createSampleRecipe({ importedFromUrl: 'https://example.com/recept/soppa' });
      mapper.validateRecipeForWrite(recipe);

      const row = mapper.mapRecipeToRow(recipe);
      assert.equal(row.id, recipe.id);
      assert.equal(row.prep_time_minutes, 15);
      assert.equal(row.created_at, recipe.createdAt);
      assert.equal('imported_from_url' in row, false);

      const mappedBack = mapper.mapRowToRecipe(row);
      assert.equal(mappedBack.id, recipe.id);
      assert.equal(mappedBack.title, recipe.title);
      assert.equal(mappedBack.servingTips, 'Toppa med persilja.');
      assert.equal(mappedBack.defaultRating, 5);
      assert.equal('importedFromUrl' in mappedBack, false);
      assert.equal(capturedWarns.length, 0);

      const sourceRow = mapper.mapRecipeSourceToRow(recipe);
      assert.deepEqual(sourceRow, {
        recipe_id: 'rec-test-1',
        imported_from_url: 'https://example.com/recept/soppa',
      });

      const mappedSource = mapper.mapRowToRecipeSource(sourceRow);
      assert.deepEqual(mappedSource, {
        recipeId: 'rec-test-1',
        importedFromUrl: 'https://example.com/recept/soppa',
      });
    });

    await test('Valfria receptfält (servingTips, defaultRating, importedFromUrl, amount/unit)', () => {
      const minimalRecipe = createSampleRecipe({
        servingTips: undefined,
        defaultRating: undefined,
        importedFromUrl: undefined,
        ingredients: [{ id: 'ing-1', name: 'Vatten' }],
      });
      mapper.validateRecipeForWrite(minimalRecipe);

      const minimalRow = createSampleRow({
        serving_tips: null,
        default_rating: null,
        ingredients: [{ id: 'ing-1', name: 'Vatten' }],
      });
      const mapped = mapper.mapRowToRecipe(minimalRow);
      assert.equal(mapped.servingTips, undefined);
      assert.equal(mapped.defaultRating, undefined);
      assert.deepEqual(mapped.ingredients, [{ id: 'ing-1', name: 'Vatten' }]);
      assert.equal(mapper.mapRecipeSourceToRow(minimalRecipe), null);
    });

    await test('Ogiltiga datatyper kastar strukturella fel vid läsning', () => {
      assert.throws(() => mapper.mapRowToRecipe(null), mapper.RecipeValidationError);
      assert.throws(
        () => mapper.mapRowToRecipe(createSampleRow({ id: '' })),
        mapper.RecipeValidationError
      );
      assert.throws(
        () => mapper.mapRowToRecipe(createSampleRow({ occasions: 'Vardagsmiddag' })),
        mapper.RecipeValidationError
      );
      assert.throws(
        () => mapper.mapRowToRecipe(createSampleRow({ is_featured: 'ja' })),
        mapper.RecipeValidationError
      );
      assert.throws(
        () => mapper.mapRowToRecipe(createSampleRow({ servings: '4' })),
        mapper.RecipeValidationError
      );
      assert.throws(
        () => mapper.mapRowToRecipe(createSampleRow({ ingredients: 'trasig' })),
        mapper.RecipeValidationError
      );
    });

    await test('Ogiltiga kategorier och tillfällen: varnar vid läsning (bevaras), stoppas vid skrivning', () => {
      capturedWarns = [];
      const legacyRow = createSampleRow({
        category: 'OkändKategori',
        occasions: ['OkäntTillfälle'],
        difficulty: 'SuperSvår',
      });
      const mapped = mapper.mapRowToRecipe(legacyRow);
      assert.equal(mapped.category, 'OkändKategori');
      assert.deepEqual(mapped.occasions, ['OkäntTillfälle']);
      assert.equal(mapped.difficulty, 'SuperSvår');
      assert.equal(capturedWarns.length, 1);

      assert.throws(
        () => mapper.validateRecipeForWrite(createSampleRecipe({ category: 'OkändKategori' })),
        mapper.RecipeValidationError
      );
      assert.throws(
        () => mapper.validateRecipeForWrite(createSampleRecipe({ subcategory: 'Pasta' })),
        mapper.RecipeValidationError
      );
      assert.throws(
        () => mapper.validateRecipeForWrite(createSampleRecipe({ occasions: ['Okänt'] })),
        mapper.RecipeValidationError
      );
    });

    await test('Ogiltiga portionsantal och tidsangivelser: varnas vid läsning, stoppas vid skrivning', () => {
      for (const badServings of [0, -2, 2.5]) {
        capturedWarns = [];
        const mapped = mapper.mapRowToRecipe(createSampleRow({ servings: badServings }));
        assert.equal(mapped.servings, badServings);
        assert.equal(capturedWarns.length, 1);

        assert.throws(
          () => mapper.validateRecipeForWrite(createSampleRecipe({ servings: badServings })),
          mapper.RecipeValidationError
        );
      }

      for (const fieldPair of [
        ['prep_time_minutes', 'prepTimeMinutes'],
        ['cook_time_minutes', 'cookTimeMinutes'],
        ['total_time_minutes', 'totalTimeMinutes'],
      ]) {
        const [dbKey, frontKey] = fieldPair;
        for (const badTime of [-1, 10.5]) {
          capturedWarns = [];
          const mapped = mapper.mapRowToRecipe(createSampleRow({ [dbKey]: badTime }));
          assert.equal(mapped[frontKey], badTime);
          assert.equal(capturedWarns.length, 1);

          assert.throws(
            () => mapper.validateRecipeForWrite(createSampleRecipe({ [frontKey]: badTime })),
            mapper.RecipeValidationError
          );
        }
      }
    });

    await test('Ingrediensvalidering: tomma namn, negativa mängder och dubbla ingrediens-ID:n', () => {
      const badCases = [
        [{ id: 'ing-1', name: '   ' }],
        [{ id: 'ing-1', name: 'Mjöl', amount: -5, unit: 'g' }],
        [
          { id: 'ing-dup', name: 'Salt' },
          { id: 'ing-dup', name: 'Peppar' },
        ],
      ];

      for (const badIngredients of badCases) {
        capturedWarns = [];
        const mapped = mapper.mapRowToRecipe(createSampleRow({ ingredients: badIngredients }));
        assert.equal(mapped.ingredients.length, badIngredients.length);
        assert.equal(capturedWarns.length, 1);

        assert.throws(
          () => mapper.validateRecipeForWrite(createSampleRecipe({ ingredients: badIngredients })),
          mapper.RecipeValidationError
        );
      }
    });

    await test('Avvikande totaltid bevaras vid läsning och avvisas vid sparning', () => {
      capturedWarns = [];
      const recipe = mapper.mapRowToRecipe(createSampleRow({ total_time_minutes: 45 }));
      assert.equal(recipe.prepTimeMinutes, 15);
      assert.equal(recipe.cookTimeMinutes, 25);
      assert.equal(recipe.totalTimeMinutes, 45);
      assert.equal(capturedWarns.length, 1);
      assert.match(capturedWarns[0], /totaltiden motsvarar inte summan/i);
      assert.throws(
        () => mapper.validateRecipeForWrite(recipe),
        { name: 'RecipeValidationError', message: /Totaltiden måste vara summan/ }
      );
    });

    await test('Privat källadress med användarnamn och lösenord avvisas utan läckage', () => {
      const privateUrl = 'https://testnamn:testlosen@example.invalid/recept';
      capturedWarns = [];
      capturedErrors = [];
      assert.throws(
        () => mapper.validateRecipeForWrite(createSampleRecipe({ importedFromUrl: privateUrl })),
        {
          name: 'RecipeValidationError',
          message: 'Webbadresser med inloggningsuppgifter är inte tillåtna.',
        }
      );
      assert.throws(
        () => mapper.mapRowToRecipeSource({ recipe_id: 'rec-test-1', imported_from_url: privateUrl }),
        { name: 'RecipeValidationError', message: 'Ogiltig privat receptkälla från databasen.' }
      );
      assert.deepEqual([...capturedWarns, ...capturedErrors], []);
    });

    await test('Ogiltiga tillagningssteg, standardbetyg, skapandedatum och privat källadress', () => {
      assert.throws(
        () => mapper.validateRecipeForWrite(createSampleRecipe({ instructions: ['   '] })),
        mapper.RecipeValidationError
      );
      assert.throws(
        () => mapper.validateRecipeForWrite(createSampleRecipe({ instructions: [] })),
        mapper.RecipeValidationError
      );

      for (const badRating of [0, 6, 3.5]) {
        capturedWarns = [];
        mapper.mapRowToRecipe(createSampleRow({ default_rating: badRating }));
        assert.equal(capturedWarns.length, 1);

        assert.throws(
          () => mapper.validateRecipeForWrite(createSampleRecipe({ defaultRating: badRating })),
          mapper.RecipeValidationError
        );
      }

      capturedWarns = [];
      mapper.mapRowToRecipe(createSampleRow({ created_at: 'ogiltigt-datum' }));
      assert.equal(capturedWarns.length, 1);
      assert.throws(
        () => mapper.validateRecipeForWrite(createSampleRecipe({ createdAt: 'ogiltigt-datum' })),
        mapper.RecipeValidationError
      );

      assert.throws(
        () =>
          mapper.validateRecipeForWrite(
            createSampleRecipe({ importedFromUrl: 'http://localhost/recept' })
          ),
        mapper.RecipeValidationError
      );
      assert.throws(
        () =>
          mapper.validateRecipeForWrite(
            createSampleRecipe({ importedFromUrl: 'ftp://example.com/recept' })
          ),
        mapper.RecipeValidationError
      );
    });

    // --- 2. recipeService.ts (simulerad Supabase-fetch och session) ---

    const mockAdminSession = {
      access_token: 'synthetic-access-token',
      user: { id: adminAuth.ADMIN_USER_ID },
    };
    const mockAdmin = () => {
      auth.getSession = async () => ({ data: { session: mockAdminSession }, error: null });
    };
    const writeCases = [
      ['create_recipe', () => service.createRecipe(createSampleRecipe())],
      ['update_recipe', () => service.updateRecipe(createSampleRecipe())],
      ['delete_recipe', () => service.deleteRecipe('rec-test-1')],
    ];

    await test('Paginerad hämtning med lägre serverbegränsning & deduplicering (getRecipes + getRecipeSources)', async () => {
      mockAdmin();

      const allRecipeRows = Array.from({ length: 8 }, (_, idx) =>
        createSampleRow({
          id: `rec-${idx + 1}`,
          slug: `recept-${idx + 1}`,
          title: `Recept ${idx + 1}`,
        })
      );

      const allSourceRows = Array.from({ length: 5 }, (_, idx) => ({
        recipe_id: `rec-${idx + 1}`,
        imported_from_url: `https://example.com/r/${idx + 1}`,
      }));

      let recipePagesRequested = 0;
      let sourcePagesRequested = 0;

      mockFetch = async (req) => {
        const url = new URL(req.url);
        if (req.method !== 'GET') return blockRequest();
        const offset = Number(url.searchParams.get('offset') || '0');

        if (url.pathname.endsWith('/rest/v1/recipes')) {
          recipePagesRequested += 1;
          // Simulerar låg servergräns: max 3 rader per svar trots DEFAULT_PAGE_SIZE=500.
          // Simulerar även ett överlapp på rec-3 mellan sida 1 och 2 (t.ex. vid samtidig insättning)
          // för att verifiera deduplicering utan att missa någon rad.
          const slice =
            offset === 0
              ? allRecipeRows.slice(0, 3)
              : offset === 3
                ? [allRecipeRows[2], allRecipeRows[3], allRecipeRows[4]]
                : allRecipeRows.slice(offset - 1, offset + 2);

          return new Response(JSON.stringify(slice), {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              'Content-Range':
                slice.length > 0
                  ? `${offset}-${offset + slice.length - 1}/${allRecipeRows.length + 1}`
                  : `*/${allRecipeRows.length + 1}`,
            },
          });
        }

        if (url.pathname.endsWith('/rest/v1/recipe_sources')) {
          sourcePagesRequested += 1;
          // Simulerar servergräns på max 2 rader per svar
          const slice = allSourceRows.slice(offset, offset + 2);
          return new Response(JSON.stringify(slice), {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              'Content-Range': `${offset}-${offset + slice.length - 1}/${allSourceRows.length}`,
            },
          });
        }

        return blockRequest();
      };

      const recipes = await service.getRecipes();
      assert.equal(recipes.length, 8);
      assert.ok(recipePagesRequested >= 3);

      const sources = await service.getRecipeSources();
      assert.equal(sources.length, 5);
      assert.equal(sourcePagesRequested, 3);
      assert.equal(sources[0].recipeId, 'rec-1');
    });

    await test('getRecipeSources utan session nekas före databasanrop', async () => {
      capturedErrors = [];
      auth.getSession = async () => ({
        data: { session: null },
        error: null,
      });

      await assert.rejects(
        () => service.getRecipeSources(),
        (err) => err instanceof service.RecipeServiceError && err.code === 'FORBIDDEN'
      );
      assert.equal(capturedErrors.some((msg) => msg.includes('http')), false);
    });

    await test('Inloggad användare utan administratörsbehörighet får inte anropa databasen', async () => {
      auth.getSession = async () => ({
        data: { session: { access_token: 'synthetic-user-token', user: { id: 'synthetic-user' } } },
        error: null,
      });

      const attemptsBefore = unexpectedRequests;
      for (const operation of [service.getRecipeSources, ...writeCases.map(([, write]) => write)]) {
        await assert.rejects(operation, { name: 'RecipeServiceError', code: 'FORBIDDEN' });
      }
      assert.equal(unexpectedRequests, attemptsBefore);
    });

    await test('Fel vid hämtning av privata källor exponerar ingen källadress', async () => {
      mockAdmin();
      capturedErrors = [];
      const privateUrl = 'https://example.invalid/privat-recept?token=syntetiskt';
      let attempts = 0;
      mockFetch = async (request) => {
        if (request.method !== 'GET' || new URL(request.url).pathname !== '/rest/v1/recipe_sources') {
          return blockRequest();
        }
        attempts += 1;
        return Response.json({ code: privateUrl, message: privateUrl, details: privateUrl }, { status: 500 });
      };

      await assert.rejects(service.getRecipeSources, {
        name: 'RecipeServiceError',
        code: 'FETCH_FAILED',
        message: 'Det gick inte att hämta privata receptkällor.',
      });
      assert.equal(attempts, 1);
      assert.deepEqual(capturedErrors, ['Fel vid hämtning av privata receptkällor. FETCH_FAILED']);
    });

    await test('Valideringsfel för totaltid stoppas före RPC', async () => {
      mockAdmin();
      const attemptsBefore = unexpectedRequests;
      await assert.rejects(
        () => service.createRecipe(createSampleRecipe({ totalTimeMinutes: 45 })),
        { name: 'RecipeServiceError', code: 'INVALID_DATA', message: /Totaltiden måste vara summan/ }
      );
      assert.equal(unexpectedRequests, attemptsBefore);
    });

    await test('Bekräftad skrivoperation med ogiltigt svar & osäkert nätverksavbrott', async () => {
      mockAdmin();

      // 1. Bekräftad CREATE med ogiltigt svar från databasen
      stubRpcFetch('create_recipe', () =>
        new Response(JSON.stringify({ id: 'rec-1', title: 'Trasig rad' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }));

      await assert.rejects(
        () => service.createRecipe(createSampleRecipe()),
        (err) =>
          err instanceof service.RecipeServiceError && err.code === 'CONFIRMED_INVALID_RESPONSE'
      );

      // 2. Bekräftad UPDATE med tomt svar
      stubRpcFetch('update_recipe', () =>
        new Response(JSON.stringify(null), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }));

      await assert.rejects(
        () => service.updateRecipe(createSampleRecipe()),
        (err) =>
          err instanceof service.RecipeServiceError && err.code === 'CONFIRMED_INVALID_RESPONSE'
      );

      // 3. Nätverksavbrott under CREATE -> UNCERTAIN_RESULT
      const getNetworkAttempts = stubRpcFetch('create_recipe', () => {
        throw new TypeError('Failed to fetch');
      });

      await assert.rejects(
        () => service.createRecipe(createSampleRecipe()),
        (err) => err instanceof service.RecipeServiceError && err.code === 'UNCERTAIN_RESULT'
      );
      assert.equal(getNetworkAttempts(), 1);

      // 4. Tydlig databasavvisning med SQLSTATE 42501 -> FORBIDDEN (inte UNCERTAIN_RESULT)
      stubRpcFetch('create_recipe', () =>
        new Response(
          JSON.stringify({
            code: '42501',
            message: 'sensitive value should not be logged',
          }),
          { status: 403, headers: { 'Content-Type': 'application/json' } }
        ));

      capturedErrors = [];
      await assert.rejects(
        () => service.createRecipe(createSampleRecipe()),
        (err) => err instanceof service.RecipeServiceError && err.code === 'FORBIDDEN'
      );
      assert.equal(
        capturedErrors.some((msg) => msg.includes('sensitive value')),
        false
      );
    });

    for (const [rpcName, write] of writeCases) {
      await test(`${rpcName} med fel recept-ID ger CONFIRMED_INVALID_RESPONSE`, async () => {
        mockAdmin();
        const wrongId = 'annat-recept';
        const response = rpcName === 'delete_recipe' ? wrongId : createSampleRow({ id: wrongId });
        const attempts = stubRpcFetch(rpcName, () => Response.json(response));
        await assert.rejects(write, { name: 'RecipeServiceError', code: 'CONFIRMED_INVALID_RESPONSE' });
        assert.equal(attempts(), 1);
      });

      await test(`${rpcName} med osäker API-felkod upprepas inte`, async () => {
        mockAdmin();
        const attempts = stubRpcFetch(rpcName, () =>
          Response.json({ code: 'PGRST003', message: 'Gateway timeout' }, { status: 504 })
        );
        await assert.rejects(write, { name: 'RecipeServiceError', code: 'UNCERTAIN_RESULT' });
        assert.equal(attempts(), 1);
      });
    }

    await test('Bekräftad databasavvisning skiljs från okänd felkod och okänt transaktionsutfall', async () => {
      mockAdmin();
      const [, create] = writeCases[0];
      for (const [dbCode, expectedCode] of [
        ['23503', 'CREATE_FAILED'],
        ['08007', 'UNCERTAIN_RESULT'],
        ['ZX999', 'UNCERTAIN_RESULT'],
      ]) {
        const attempts = stubRpcFetch('create_recipe', () =>
          Response.json({ code: dbCode, message: 'Simulerat fel' }, { status: 400 })
        );
        await assert.rejects(create, { name: 'RecipeServiceError', code: expectedCode });
        assert.equal(attempts(), 1);
      }
    });

    await test('Oväntat undantag från RPC ger UNCERTAIN_RESULT utan läckage eller upprepning', async () => {
      mockAdmin();
      capturedErrors = [];
      let attempts = 0;
      client.rpc = () => {
        attempts += 1;
        throw new Error('https://example.invalid/privat-kalla?token=syntetiskt');
      };

      const [, create] = writeCases[0];
      await assert.rejects(create, {
        name: 'RecipeServiceError',
        code: 'UNCERTAIN_RESULT',
        message: /^Det gick inte att bekräfta om receptet skapades\./,
      });
      assert.equal(attempts, 1);
      assert.deepEqual(capturedErrors, ['Det gick inte att skapa receptet. UNCERTAIN_RESULT']);
    });

    await test('Lyckad HTTP-status med oläsbart RPC-svar behandlas som bekräftat ogiltigt svar', async () => {
      mockAdmin();
      const attempts = stubRpcFetch('create_recipe', () => new Response('ogiltig JSON'));
      const [, create] = writeCases[0];
      await assert.rejects(create, { name: 'RecipeServiceError', code: 'CONFIRMED_INVALID_RESPONSE' });
      assert.equal(attempts(), 1);
    });

    // --- 3. recipeContextHelpers.ts (samtidiga hämtningar, konflikt, dubblettskydd) ---

    await test('Samtidiga hämtningar, CRUD-konflikt och skydd mot dubbla recept i context', () => {
      const state = ctxHelpers.createFetchCoordinatorState();

      // Äldre hämtning (fetch 1) avslutas efter nyare hämtning (fetch 2)
      const f1 = ctxHelpers.beginFetchAttempt(state);
      const f2 = ctxHelpers.beginFetchAttempt(state);
      assert.equal(ctxHelpers.resolveFetchCompletion(state, f1.fetchId, f1.startMutationEpoch), 'ignore_stale');
      assert.equal(ctxHelpers.resolveFetchCompletion(state, f2.fetchId, f2.startMutationEpoch), 'apply');

      // Konflikt mellan pågående hämtning (f3) och en bekräftad mutation under tiden
      const f3 = ctxHelpers.beginFetchAttempt(state);
      ctxHelpers.recordConfirmedMutation(state);
      assert.equal(state.hasLoaded, false);
      assert.equal(
        ctxHelpers.resolveFetchCompletion(state, f3.fetchId, f3.startMutationEpoch),
        'conflict_resync'
      );
      // hasLoaded har INTE blivit true för det ignorerade svaret
      assert.equal(state.hasLoaded, false);

      // Ny hämtning efter konflikt lyckas
      const f4 = ctxHelpers.beginFetchAttempt(state);
      assert.equal(ctxHelpers.resolveFetchCompletion(state, f4.fetchId, f4.startMutationEpoch), 'apply');

      // Skydd mot dubbla recept vid CREATE (prepend) och UPDATE (replace)
      const r1 = createSampleRecipe({ id: 'rec-1', title: 'Original' });
      const r2 = createSampleRecipe({ id: 'rec-2', title: 'Annan rätt' });
      const r1New = createSampleRecipe({ id: 'rec-1', title: 'Redan i listan' });

      const afterPrepend = ctxHelpers.upsertUniqueRecipe([r2, r1], r1New, 'prepend');
      assert.equal(afterPrepend.length, 2);
      assert.equal(afterPrepend[0].title, 'Redan i listan');

      const r2Updated = createSampleRecipe({ id: 'rec-2', title: 'Uppdaterad' });
      const afterReplace = ctxHelpers.upsertUniqueRecipe(afterPrepend, r2Updated, 'replace');
      assert.equal(afterReplace.length, 2);
      assert.equal(afterReplace[1].title, 'Uppdaterad');

      assert.equal(
        ctxHelpers.shouldResyncAfterWriteError(
          new service.RecipeServiceError('CONFIRMED_INVALID_RESPONSE', 'msg')
        ),
        true
      );
      assert.equal(
        ctxHelpers.shouldResyncAfterWriteError(
          new service.RecipeServiceError('UNCERTAIN_RESULT', 'msg')
        ),
        true
      );
      assert.equal(
        ctxHelpers.shouldResyncAfterWriteError(
          new service.RecipeServiceError('INVALID_DATA', 'msg')
        ),
        false
      );
    });

    await test('UPDATE behåller första positionen och tar bort övriga träffar för samma ID', () => {
      const before = createSampleRecipe({ id: 'före' });
      const after = createSampleRecipe({ id: 'efter' });
      const original = createSampleRecipe();
      const updated = createSampleRecipe({ title: 'Uppdaterat recept' });
      const list = [before, original, after, { ...original }];
      assert.deepEqual(ctxHelpers.upsertUniqueRecipe(list, updated, 'replace'), [before, updated, after]);
      assert.deepEqual(ctxHelpers.upsertUniqueRecipe([after], updated, 'replace'), [updated, after]);
      assert.equal(list.length, 4);
    });

    await test('Konfliktomhämtningen når sin gräns och ett äldre svar kan inte avsluta nästa hämtning', () => {
      const state = ctxHelpers.createFetchCoordinatorState();
      const max = ctxHelpers.MAX_CONFLICT_RESYNC_ATTEMPTS;
      for (let attempt = 0; attempt <= max; attempt += 1) {
        const { fetchId, startMutationEpoch } = ctxHelpers.beginFetchAttempt(state);
        ctxHelpers.recordConfirmedMutation(state);
        const expected = attempt < max ? 'conflict_resync' : 'conflict_limit_reached';
        assert.equal(ctxHelpers.resolveFetchCompletion(state, fetchId, startMutationEpoch, attempt), expected);
        assert.equal(state.hasLoaded, false);

        if (attempt === max) {
          const retry = ctxHelpers.beginFetchAttempt(state);
          assert.equal(ctxHelpers.resolveFetchCompletion(state, fetchId, startMutationEpoch, attempt), 'ignore_stale');
          assert.equal(ctxHelpers.resolveFetchCompletion(state, retry.fetchId, retry.startMutationEpoch, 0), 'apply');
        }
      }
    });

    await test('Testmiljön gjorde inga oväntade nätverksanrop', () => {
      assert.equal(unexpectedRequests, 0);
    });

    const failed = results.filter((r) => !r.passed);
    console.log(`\nSammanfattning: ${results.length - failed.length}/${results.length} tester godkända.`);
    if (failed.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    try {
      await viteServer?.close();
    } finally {
      if (auth) auth.getSession = originalGetSession;
      if (client) client.rpc = originalRpc;
      console.warn = originalConsoleWarn;
      console.error = originalConsoleError;
      globalThis.fetch = originalFetch;
    }
  }
}

await runTests();
