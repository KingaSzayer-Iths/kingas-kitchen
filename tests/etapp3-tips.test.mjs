import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { createServer } from 'vite';

const row = {
  id: 'existing-id', title: 'Syntetisk soppa', slug: 'syntetisk-soppa', description: 'En testsoppa.',
  category: 'Soppor', subcategory: 'Grönsakssoppor', occasions: [], tag_ids: [],
  prep_time_minutes: 0, cook_time_minutes: 12, total_time_minutes: 12, servings: 2,
  difficulty: 'Lätt', image_url: '/images/soppa.webp', image_alt: 'Soppa',
  is_featured: false, ingredients: [{ id: 'ing-1', name: 'Vatten' }],
  instructions: ['Koka vattnet.'], serving_tips: 'Servera direkt.', default_rating: null,
  created_at: '2026-01-01T00:00:00.000Z',
};
const fields = {
  title: row.title, slug: row.slug, description: row.description, category: row.category,
  subcategory: row.subcategory, occasions: row.occasions, prepTimeMinutes: '0',
  cookTimeMinutes: '12', servings: '2', difficulty: row.difficulty, imageUrl: row.image_url,
  imageAlt: row.image_alt, isFeatured: false, servingTips: row.serving_tips,
  ingredients: [{ id: 'ing-1', rowId: '0', name: 'Vatten', amount: '', unit: '' }],
  instructions: row.instructions,
};
const origin = 'https://tips-test.supabase.invalid';
const originalFetch = globalThis.fetch;
let server, mapper, form, checks, importer, context, service, RecipeForm, RecipeTips;
let databaseRow = { ...row, tips: null };
const requests = [];

before(async () => {
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    if (url.origin !== origin) throw new Error('Oväntat nätverksanrop.');
    if (request.method === 'GET' && url.pathname === '/rest/v1/recipes') {
      requests.push({ select: url.searchParams.get('select')?.split(',') });
      return Response.json([databaseRow], { headers: { 'Content-Range': '0-0/1' } });
    }
    if (request.method === 'POST' && /^\/rest\/v1\/rpc\/(create|update)_recipe$/.test(url.pathname)) {
      const { p_recipe: payload } = await request.json();
      requests.push({ payload });
      databaseRow = { ...databaseRow, ...payload, tips: 'tips' in payload ? payload.tips :
        url.pathname.endsWith('/create_recipe') ? null : databaseRow.tips };
      return Response.json(databaseRow);
    }
    throw new Error('Oväntat anrop i tipstest.');
  };
  server = await createServer({
    configFile: false, envDir: false, appType: 'custom', logLevel: 'silent',
    server: { middlewareMode: true, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(origin),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('synthetic-publishable-key'),
    },
    plugins: [{
      name: 'synthetic-tips-admin', enforce: 'pre',
      transform(code, id) {
        if (id.replaceAll('\\', '/').endsWith('/src/lib/adminAuth.ts')) {
          return code.replace(/export const ADMIN_USER_ID = '[^']+'/, "export const ADMIN_USER_ID = '11111111-1111-4111-8111-111111111111'");
        }
      },
    }],
  });
  mapper = await server.ssrLoadModule('/src/utils/recipeMapper.ts');
  form = await server.ssrLoadModule('/src/components/RecipeForm/recipeFormData.ts');
  checks = await server.ssrLoadModule('/src/pages/Admin/recipeSaveChecks.ts');
  importer = await server.ssrLoadModule('/src/utils/recipeImportParser.ts');
  context = await server.ssrLoadModule('/src/context/recipeContextHelpers.ts');
  service = await server.ssrLoadModule('/src/services/recipeService.ts');
  ({ default: RecipeForm } = await server.ssrLoadModule('/src/components/RecipeForm/RecipeForm.tsx'));
  ({ default: RecipeTips } = await server.ssrLoadModule('/src/components/RecipeTips/RecipeTips.tsx'));
  const { supabase } = await server.ssrLoadModule('/src/lib/supabase.ts');
  supabase.auth.getSession = async () => ({ data: { session: {
    access_token: 'synthetic-token', user: { id: '11111111-1111-4111-8111-111111111111' },
  } }, error: null });
});

after(async () => {
  try { await server?.close(); } finally { globalThis.fetch = originalFetch; }
});

test('Mappern bevarar radbrytningar, null och utelämnat tipsfält', () => {
  const recipe = mapper.mapRowToRecipe(row);
  assert.equal(recipe.tips, undefined);
  assert.equal(mapper.mapRowToRecipe({ ...row, tips: null }).tips, undefined);
  assert.equal(mapper.mapRowToRecipe({ ...row, tips: 'Frys in.\nTina i kyl.' }).tips, 'Frys in.\nTina i kyl.');
  assert.equal(Object.hasOwn(mapper.mapRecipeToRow(recipe), 'tips'), false);
  assert.equal(mapper.mapRecipeToRow({ ...recipe, tips: null }).tips, null);
  assert.equal(mapper.mapRecipeToRow({ ...recipe, tips: ' Frys in.\nTina i kyl. ' }).tips, 'Frys in.\nTina i kyl.');
  assert.throws(() => mapper.mapRowToRecipe({ ...row, tips: 123 }), /tips/);
});

test('Frivilligt formulärfält skiljer oförändrat, ändrat, rensat och felaktigt tips', () => {
  assert.equal(form.prepareRecipeForm({ ...fields, tips: '  \n ' }).data.tips, null);
  assert.equal(form.prepareRecipeForm({ ...fields, tips: 'Samma' }, { initialTips: 'Samma' }).data.tips, undefined);
  assert.equal(form.prepareRecipeForm({ ...fields, tips: 'Nytt\nRåd' }, { initialTips: 'Samma' }).data.tips, 'Nytt\nRåd');
  assert.equal(form.prepareRecipeForm({ ...fields, tips: '' }, { initialTips: 'Samma' }).data.tips, null);
  assert.equal(form.prepareRecipeForm({ ...fields, tips: 123 }).issues[0].field, 'tips');
});

test('Tips kontrolleras mot privata adresser även när ett befintligt tips bevaras', () => {
  const privateUrl = 'https://source.invalid/recept';
  const existing = mapper.mapRowToRecipe({ ...row, tips: privateUrl });
  const result = form.prepareRecipeForm({ ...fields, tips: privateUrl }, { privateUrls: [privateUrl] });
  assert.equal(result.issues[0].field, 'tips');
  const { data } = form.prepareRecipeForm(fields);
  const issues = checks.checkRecipeSave(data, [existing], [{ recipeId: row.id, importedFromUrl: privateUrl }], row.id);
  assert.ok(issues.some(issue => issue.field === 'tips'));
  assert.doesNotMatch(JSON.stringify(issues), /source\.invalid/);
});

test('RPC-nyttolast och sparverifiering skiljer ändrat, utelämnat och rensat tips', async () => {
  const recipe = mapper.mapRowToRecipe(row);
  await service.getRecipes();
  assert.ok(requests.at(-1).select.some(column => column.trim() === 'tips'));
  const created = await service.createRecipe({ ...recipe, tips: 'Förvara kallt.\nFrys in.' });
  assert.equal(created.tips, 'Förvara kallt.\nFrys in.');
  assert.equal(requests.at(-1).payload.tips, created.tips);
  const { data } = form.prepareRecipeForm({ ...fields, tips: created.tips }, { initialTips: created.tips });
  const preserved = await service.updateRecipe(context.mergeRecipeForUpdate(created, data), created);
  assert.equal(Object.hasOwn(requests.at(-1).payload, 'tips'), false);
  assert.equal(preserved.tips, created.tips);
  const expected = checks.buildRecipeSaveExpectation(data, created.id, created.createdAt, [], created);
  assert.equal(expected.recipe.tips, created.tips);
  assert.equal(checks.checkRecipeSaveResult(expected, [preserved], []), 'match');
  assert.equal(checks.checkRecipeSaveResult(expected, [{ ...preserved, tips: 'Annat' }], []), 'different');
  const cleared = await service.updateRecipe(context.mergeRecipeForUpdate(preserved, { ...data, tips: null }), preserved);
  assert.equal(requests.at(-1).payload.tips, null);
  assert.equal(cleared.tips, undefined);
  assert.equal(checks.buildRecipeSaveExpectation({ ...data, tips: null }, created.id, created.createdAt, [], created).recipe.tips, undefined);
});

test('Import separerar tydligt märkta tips och behåller tidigare serveringstips', () => {
  const base = { '@type': 'Recipe', name: 'Syntetiskt recept', recipeNotes: 'Servera direkt.', recipeInstructions: ['Koka.'] };
  const old = importer.buildImportedRecipeDraft(base, 'https://recipe.invalid/old').draft;
  assert.equal(old.servingTips, 'Servera direkt.');
  assert.equal(old.tips, undefined);
  const explicit = importer.buildImportedRecipeDraft({ ...base, recipeTips: 'Frys in.\nTina i kyl.' }, 'https://recipe.invalid/new').draft;
  assert.equal(explicit.tips, 'Frys in.\nTina i kyl.');
  assert.equal(explicit.servingTips, old.servingTips);
  const sections = importer.buildImportedRecipeDraft({ ...base, recipeInstructions: [
    { '@type': 'HowToSection', name: 'Tillagning', itemListElement: [{ '@type': 'HowToStep', text: 'Koka.' }] },
    { '@type': 'HowToSection', name: 'Tips', itemListElement: [{ '@type': 'HowToStep', text: 'Frys in.' }, { '@type': 'HowToStep', text: 'Tina i kyl.' }] },
  ] }, 'https://recipe.invalid/sections').draft;
  assert.deepEqual(sections.instructions, ['Koka.']);
  assert.equal(sections.tips, explicit.tips);
  const htmlSection = importer.buildImportedRecipeDraft({ ...base, recipeInstructions: [
    'Koka.', { '@type': 'HowToSection', name: 'Tips', itemListElement: 'Frys in.<br>Tina i kyl.' },
  ] }, 'https://recipe.invalid/html-tips').draft;
  assert.equal(htmlSection.tips, explicit.tips);
});

test('Adminfält och expanderbart tips återger text säkert och i rätt ordning', () => {
  const recipe = mapper.mapRowToRecipe({ ...row, tips: 'Förvara kallt.\nFrys in.' });
  const html = renderToStaticMarkup(createElement(RecipeForm, {
    initialData: recipe, recipes: [], sources: { status: 'ready', sources: [] },
    onSubmit: async () => [], onCancel() {}, onDirtyChange() {},
  }));
  assert.ok(html.indexOf('id="recipe-serving-tips"') < html.indexOf('id="recipe-tips"'));
  assert.ok(html.indexOf('id="recipe-tips"') < html.indexOf('id="recipe-source"'));
  assert.match(html, /id="recipe-tips-heading"[^>]*>6\. Tips \(Valfritt\)<\/h2>/);
  assert.match(html, /<label[^>]*for="recipe-tips"[^>]*>TIPS<\/label>/);
  const tipMarkup = renderToStaticMarkup(createElement(RecipeTips, { tips: 'Rad 1\nRad 2 <b>text</b>' }));
  assert.match(tipMarkup, /aria-expanded="true"/);
  assert.match(tipMarkup, /Rad 1\nRad 2 &lt;b&gt;text&lt;\/b&gt;/);
  assert.equal(renderToStaticMarkup(createElement(RecipeTips, { tips: ' \n ' })), '');
});
