import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const supabaseOrigin = 'https://etapp3-tags.supabase.invalid';
const originalFetch = globalThis.fetch;
const row = {
  id: 'existing-id', title: 'Syntetisk soppa', slug: 'syntetisk-soppa', description: 'En testsoppa.',
  category: 'Soppor', subcategory: 'Grönsakssoppor', occasions: ['Vardagsmiddag'],
  prep_time_minutes: 0, cook_time_minutes: 12, total_time_minutes: 12, servings: 2,
  difficulty: 'Lätt', image_url: '/images/soppa.webp', image_alt: 'Soppa',
  is_featured: false, ingredients: [{ id: 'ing-1', name: 'Vatten' }],
  instructions: ['Koka vattnet.'], serving_tips: null, default_rating: null,
  created_at: '2026-01-01T00:00:00.000Z',
};
const fields = {
  title: row.title, slug: row.slug, description: row.description, category: row.category,
  subcategory: row.subcategory, occasions: row.occasions, prepTimeMinutes: '0',
  cookTimeMinutes: '12', servings: '2', difficulty: row.difficulty, imageUrl: row.image_url,
  imageAlt: row.image_alt, isFeatured: false,
  ingredients: [{ id: 'ing-1', rowId: '0', name: 'Vatten', amount: '', unit: '' }],
  instructions: row.instructions,
};

let server;
let tags;
let mapper;
let service;
let prepareRecipeForm;
let getRecipeTagChanges;
let RecipeForm;
let mergeRecipeForUpdate;
let buildImportedRecipeDraft;
let suggestRecipeTags;
let databaseTags;
const requests = [];
let unexpectedRequests = 0;

before(async () => {
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    if (url.origin === supabaseOrigin) {
      if (request.method === 'GET' && url.pathname === '/rest/v1/recipes') {
        requests.push({ selection: url.searchParams.get('select')?.split(',') });
        return Response.json([{ ...row, tag_ids: databaseTags }], {
          headers: { 'Content-Range': '0-0/1' },
        });
      }
      if (request.method === 'POST' && /^\/rest\/v1\/rpc\/(create|update)_recipe$/.test(url.pathname)) {
        const { p_recipe: payload } = await request.json();
        requests.push({ payload });
        databaseTags = payload.tag_ids ?? (url.pathname.endsWith('/create_recipe') ? [] : databaseTags);
        return Response.json({ ...row, ...payload, tag_ids: databaseTags });
      }
    }
    unexpectedRequests += 1;
    throw new Error('Oväntat nätverksanrop i taggtest.');
  };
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
  tags = await server.ssrLoadModule('/src/data/tags.ts');
  mapper = await server.ssrLoadModule('/src/utils/recipeMapper.ts');
  service = await server.ssrLoadModule('/src/services/recipeService.ts');
  ({ prepareRecipeForm, getRecipeTagChanges } = await server.ssrLoadModule('/src/components/RecipeForm/recipeFormData.ts'));
  ({ default: RecipeForm } = await server.ssrLoadModule('/src/components/RecipeForm/RecipeForm.tsx'));
  ({ mergeRecipeForUpdate } = await server.ssrLoadModule('/src/context/recipeContextHelpers.ts'));
  ({ buildImportedRecipeDraft } = await server.ssrLoadModule('/src/utils/recipeImportParser.ts'));
  ({ suggestRecipeTags } = await server.ssrLoadModule('/src/utils/recipeTagSuggestions.ts'));
  const { supabase } = await server.ssrLoadModule('/src/lib/supabase.ts');
  const { ADMIN_USER_ID } = await server.ssrLoadModule('/src/lib/adminAuth.ts');
  supabase.auth.getSession = async () => ({
    data: { session: { access_token: 'synthetic-access-token', user: { id: ADMIN_USER_ID } } },
    error: null,
  });
});

after(async () => {
  try {
    await server?.close();
    assert.equal(unexpectedRequests, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Registret har godkänd gruppordning, 21 unika ID:n och samma tillåtelselista som SQL', async () => {
  assert.deepEqual(tags.recipeTagGroups.map(({ id }) => id), ['food-and-everyday', 'cooking-method', 'season']);
  const groupIds = tags.recipeTagGroups.map(({ id }) => id);
  const counts = groupIds.map((id) => tags.recipeTags.filter(({ groupId }) => groupId === id).length);
  assert.deepEqual(counts, [8, 8, 5]);
  const ids = tags.recipeTags.map(({ id }) => id);
  assert.equal(ids.length, 21);
  assert.equal(new Set(ids).size, 21);

  const migration = await readFile(new URL('../supabase/migrations/20261215120000_add_recipe_tag_ids.sql', import.meta.url), 'utf8');
  const sqlList = migration.match(/allowed_ids CONSTANT text\[\] := ARRAY\[([\s\S]+?)\];/)?.[1];
  assert.ok(sqlList);
  const sqlIds = [...sqlList.matchAll(/'([a-z-]+)'/g)].map(([, id]) => id);
  assert.deepEqual(sqlIds, ids);
});

test('Mappern läser taggar och bevarar skillnaden mellan utelämnat fält och tom lista', () => {
  assert.deepEqual(mapper.mapRowToRecipe(row).tagIds, []);
  const recipe = mapper.mapRowToRecipe({ ...row, tag_ids: ['oven', 'winter'] });
  assert.deepEqual(recipe.tagIds, ['oven', 'winter']);
  assert.deepEqual(mapper.mapRecipeToRow(recipe).tag_ids, ['oven', 'winter']);
  assert.deepEqual(mapper.mapRecipeToRow({ ...recipe, tagIds: [] }).tag_ids, []);
  assert.equal(Object.hasOwn(mapper.mapRecipeToRow({ ...recipe, tagIds: undefined }), 'tag_ids'), false);
  for (const invalid of [null, 'oven', ['unknown'], [null], [['oven']], [2]]) {
    assert.throws(() => mapper.mapRowToRecipe({ ...row, tag_ids: invalid }), /ogiltig lista/);
    assert.throws(() => mapper.validateRecipeForWrite({ ...recipe, tagIds: invalid }), /giltiga tagg-ID/);
  }
});

test('Publik hämtning väljer taggkolumnen och mappar den till receptet', async () => {
  databaseTags = ['winter'];
  requests.length = 0;
  const recipes = await service.getRecipes();
  assert.deepEqual(recipes[0].tagIds, ['winter']);
  assert.ok(requests[0].selection.includes('tag_ids'));
  assert.ok(!requests[0].selection.includes('imported_from_url'));
});

test('Adminredigering med äldre receptdata bevarar de senast sparade taggarna', async () => {
  const prepared = prepareRecipeForm({ ...fields, title: 'Redigerad soppa' });
  assert.ok(prepared.data);
  assert.equal(Object.hasOwn(prepared.data, 'tagIds'), false);
  requests.length = 0;
  for (const tagIds of [[], ['spring']]) {
    databaseTags = ['winter'];
    const stale = mapper.mapRowToRecipe({ ...row, tag_ids: tagIds });
    const updated = await service.updateRecipe(mergeRecipeForUpdate(stale, prepared.data), stale);
    assert.equal(Object.hasOwn(requests.at(-1).payload, 'tag_ids'), false);
    assert.deepEqual(updated.tagIds, ['winter']);
  }
});

test('Manuellt skapande och importutkast utelämnar taggar', async () => {
  const { draft, suggestedTagIds } = buildImportedRecipeDraft({
    '@type': 'Recipe', name: row.title, recipeIngredient: ['Vatten'], recipeInstructions: row.instructions,
    keywords: 'vegetarian, oven',
  }, 'https://recipes.invalid/soup');
  assert.ok(draft);
  assert.equal(Object.hasOwn(draft, 'tagIds'), false);
  assert.deepEqual(suggestedTagIds, ['vegetarian', 'oven']);
  assert.equal(Object.hasOwn(draft, 'suggestedTagIds'), false);

  const prepared = prepareRecipeForm(fields);
  assert.ok(prepared.data);
  requests.length = 0;
  const saved = await service.createRecipe({ ...prepared.data, id: row.id, createdAt: row.created_at });
  assert.equal(Object.hasOwn(requests.at(-1).payload, 'tag_ids'), false);
  assert.deepEqual(saved.tagIds, []);
});

test('Klienten skickar uttryckliga taggval och rensning genom samma RPC-flöde', async () => {
  requests.length = 0;
  const recipe = mapper.mapRowToRecipe({ ...row, tag_ids: ['winter'] });
  const created = await service.createRecipe({ ...recipe, tagIds: ['oven', 'summer'] });
  assert.deepEqual(created.tagIds, ['oven', 'summer']);
  assert.deepEqual(requests.at(-1).payload.tag_ids, ['oven', 'summer']);
  const updated = await service.updateRecipe(mergeRecipeForUpdate(created, { tagIds: [] }), created);
  assert.deepEqual(requests.at(-1).payload.tag_ids, []);
  assert.deepEqual(updated.tagIds, []);
});

function renderForm(initialData, suggestedTagIds) {
  return renderToStaticMarkup(createElement(RecipeForm, {
    initialData,
    suggestedTagIds,
    recipes: [],
    sources: { status: 'ready', sources: [] },
    onRetrySources: () => {},
    onSubmit: async () => [],
    onDirtyChange: () => {},
    onCancel: () => {},
  }));
}

function readTagInputs(html) {
  return [...html.matchAll(/<input\b[^>]*\bname="tagIds"[^>]*>/g)]
    .map(([input]) => ({
      id: input.match(/\bvalue="([^"]+)"/)?.[1],
      checked: /\bchecked=""/.test(input),
    }));
}

test('Taggväljaren visar alla grupper och etiketter med semantiska checkboxar', () => {
  const newRecipe = renderForm();
  assert.match(newRecipe, /<fieldset[^>]*aria-describedby="[^"]+"[^>]*><legend[^>]*>Recepttaggar \(valfritt\)<\/legend>/);
  const groups = [...newRecipe.matchAll(
    /<fieldset[^>]*><legend[^>]*>(Mat &amp; vardag|Tillagningssätt|Säsong)<\/legend>([\s\S]*?)<\/fieldset>/g,
  )];
  assert.deepEqual(groups.map(([, label]) => label), ['Mat &amp; vardag', 'Tillagningssätt', 'Säsong']);
  assert.deepEqual(groups.map(([, , html]) => readTagInputs(html).length), [8, 8, 5]);
  assert.deepEqual(readTagInputs(newRecipe), tags.recipeTags.map(({ id }) => ({ id, checked: false })));
  for (const { id, labelSv } of tags.recipeTags) {
    const label = labelSv.replaceAll('&', '&amp;');
    assert.ok(newRecipe.includes(`value="${id}"`));
    assert.ok(newRecipe.includes(`<span>${label}</span>`));
  }

  const editedRecipe = mapper.mapRowToRecipe({ ...row, tag_ids: ['oven', 'winter'] });
  const editedInputs = readTagInputs(renderForm(editedRecipe));
  assert.equal(editedInputs.length, 21);
  assert.deepEqual(editedInputs.filter(({ checked }) => checked).map(({ id }) => id), ['oven', 'winter']);

  const importedInputs = readTagInputs(renderForm({
    title: row.title,
    importedFromUrl: 'https://recipes.invalid/soup',
    tagIds: ['vegetarian'],
  }));
  assert.equal(importedInputs.length, 21);
  assert.ok(importedInputs.every(({ checked }) => !checked));
});

test('Oförändrade och återställda taggval utelämnas från formulär och RPC', async () => {
  const initial = ['winter', 'oven'];
  assert.deepEqual(getRecipeTagChanges([], []), {});
  assert.deepEqual(getRecipeTagChanges(initial, [...initial]), {});
  assert.deepEqual(getRecipeTagChanges(initial, ['oven', 'winter']), {});
  assert.deepEqual(getRecipeTagChanges(initial, ['oven', 'spring']), { tagIds: ['oven', 'spring'] });
  assert.deepEqual(getRecipeTagChanges(initial, []), { tagIds: [] });
  assert.deepEqual(initial, ['winter', 'oven']);

  const originalValues = { ...fields, ...getRecipeTagChanges(initial, initial) };
  const changedValues = { ...fields, ...getRecipeTagChanges(initial, ['oven']) };
  const restoredValues = { ...fields, ...getRecipeTagChanges(initial, ['oven', 'winter']) };
  assert.notEqual(JSON.stringify(changedValues), JSON.stringify(originalValues));
  assert.equal(JSON.stringify(restoredValues), JSON.stringify(originalValues));

  const prepared = prepareRecipeForm({ ...restoredValues, title: 'Redigerad soppa' });
  assert.ok(prepared.data);
  assert.equal(Object.hasOwn(prepared.data, 'tagIds'), false);

  databaseTags = ['spring'];
  requests.length = 0;
  const stale = mapper.mapRowToRecipe({ ...row, tag_ids: initial });
  const updated = await service.updateRecipe(mergeRecipeForUpdate(stale, prepared.data), stale);
  assert.equal(Object.hasOwn(requests.at(-1).payload, 'tag_ids'), false);
  assert.deepEqual(updated.tagIds, ['spring']);
});

test('Formuläret skickar ändrade taggval och uttrycklig rensning genom befintliga RPC', async () => {
  const prepared = prepareRecipeForm({ ...fields, ...getRecipeTagChanges([], ['oven', 'summer']) });
  assert.ok(prepared.data);
  requests.length = 0;
  const created = await service.createRecipe({ ...prepared.data, id: row.id, createdAt: row.created_at });
  assert.deepEqual(requests.at(-1).payload.tag_ids, ['oven', 'summer']);

  const changed = prepareRecipeForm({ ...fields, ...getRecipeTagChanges(created.tagIds, ['winter', 'oven']) });
  assert.ok(changed.data);
  const updated = await service.updateRecipe(mergeRecipeForUpdate(created, changed.data), created);
  assert.deepEqual(requests.at(-1).payload.tag_ids, ['winter', 'oven']);
  assert.deepEqual(updated.tagIds, ['winter', 'oven']);

  const cleared = prepareRecipeForm({ ...fields, ...getRecipeTagChanges(updated.tagIds, []) });
  assert.ok(cleared.data);
  const saved = await service.updateRecipe(mergeRecipeForUpdate(updated, cleared.data), updated);
  assert.deepEqual(requests.at(-1).payload.tag_ids, []);
  assert.deepEqual(saved.tagIds, []);
});

test('Formulärvalideringen avvisar ogiltiga taggval med fel kopplat till taggfältet', () => {
  for (const invalid of [null, 'oven', ['unknown'], [null], [['oven']], [2]]) {
    const result = prepareRecipeForm({ ...fields, tagIds: invalid });
    assert.equal(result.data, undefined);
    assert.equal(result.issues?.length, 1);
    assert.equal(result.issues[0].field, 'tagIds');
    assert.match(result.issues[0].message, /giltiga tagg-ID/);
  }
});

test('Importförslag stödjer alla 21 tagg-ID:n och svenska etiketter', () => {
  for (const { id, labelSv } of tags.recipeTags) {
    assert.deepEqual(suggestRecipeTags({ keywords: id }), [id]);
    assert.deepEqual(suggestRecipeTags({ keywords: `  ${labelSv.toUpperCase()}  ` }), [id]);
  }
});

test('Importförslag normaliserar skiftläge och mellanslag, tar bort dubbletter och sorterar enligt registret', () => {
  const result = suggestRecipeTags({
    keywords: ['  SNABBT   &   Enkelt; WINTER ', 'quick and easy, lunch box', 'Sommar'],
    cookingMethod: ['  AIR   FRYER ', 'slow-cooker', 'sommar'],
    suitableForDiet: { '@id': 'https://schema.org/VegetarianDiet' },
  });
  assert.deepEqual(result, [
    'vegetarian', 'quick-and-easy', 'lunchbox', 'air-fryer', 'slow-cooker', 'summer', 'winter',
  ]);
  assert.deepEqual(suggestRecipeTags({ suitableForDiet: ['http://schema.org/VeganDiet'] }), ['vegetarian']);
});

test('Importförslag matchar hela termer och undviker osäkra slutsatser från receptinnehållet', () => {
  assert.deepEqual(suggestRecipeTags({
    keywords: 'not vegetarian, ovenproof, sommarfest, family-friendly-ish, <b>ugn</b>',
    cookingMethod: 'winter',
    suitableForDiet: 'https://unknown.invalid/VegetarianDiet',
    recipeCategory: 'Vegetariskt',
    name: 'Snabbt och enkelt i ugn',
    description: 'En familjevänlig sommarrätt',
    recipeIngredient: ['Morötter'],
  }), []);
  assert.deepEqual(suggestRecipeTags({
    keywords: [null, 1, {}, ['oven']],
    cookingMethod: {},
    suitableForDiet: [null, { '@id': false }, ['VegetarianDiet']],
  }), []);
  assert.deepEqual(suggestRecipeTags({}), []);
});

test('Negativa importförslag har företräde framför motstridiga tillagningsförslag', () => {
  assert.deepEqual(suggestRecipeTags({ keywords: ' utan   UGN ' }), ['no-oven']);
  assert.deepEqual(suggestRecipeTags({ keywords: 'no-bake, summer', cookingMethod: 'Oven' }), ['no-oven', 'summer']);
  assert.deepEqual(suggestRecipeTags({
    keywords: ['oven', 'utan ugn', 'air fryer', 'without cooking', 'summer'],
    cookingMethod: 'grill',
  }), ['no-oven', 'no-cook', 'summer']);
});

test('Förslagsmarkeringar visas i rätt importutkast och väljer inga checkboxar automatiskt', () => {
  const first = buildImportedRecipeDraft({
    '@type': 'Recipe', name: row.title, keywords: 'vegetarian, oven',
  }, 'https://recipes.invalid/soup');
  const next = buildImportedRecipeDraft({
    '@type': 'Recipe', name: 'Nästa recept', keywords: 'winter',
  }, 'https://recipes.invalid/next');

  const readSuggestedInputs = (html) => [...html.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/g)]
    .map(([, label]) => label)
    .filter((label) => label.includes('name="tagIds"') && label.includes('Förslag'))
    .map((label) => label.match(/\bvalue="([^"]+)"/)?.[1]);

  const firstHtml = renderForm(first.draft, first.suggestedTagIds);
  assert.deepEqual(readSuggestedInputs(firstHtml), ['vegetarian', 'oven']);
  assert.match(firstHtml, /<span class="[^"]+"> Förslag<\/span>/);
  assert.ok(readTagInputs(firstHtml).every(({ checked }) => !checked));

  const nextHtml = renderForm(next.draft, next.suggestedTagIds);
  assert.deepEqual(readSuggestedInputs(nextHtml), ['winter']);
  assert.ok(readTagInputs(nextHtml).every(({ checked }) => !checked));

  const manualHtml = renderForm(undefined, first.suggestedTagIds);
  const editedHtml = renderForm(mapper.mapRowToRecipe(row), first.suggestedTagIds);
  assert.deepEqual(readSuggestedInputs(manualHtml), []);
  assert.deepEqual(readSuggestedInputs(editedHtml), []);

  assert.equal(Object.hasOwn(first.draft, 'tagIds'), false);
  assert.equal(Object.hasOwn(next.draft, 'suggestedTagIds'), false);
  const prepared = prepareRecipeForm({ ...fields, ...getRecipeTagChanges([], ['oven']) });
  assert.deepEqual(prepared.data?.tagIds, ['oven']);
  assert.equal(Object.hasOwn(prepared.data, 'suggestedTagIds'), false);
});
