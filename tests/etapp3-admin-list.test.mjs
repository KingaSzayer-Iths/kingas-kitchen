import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

const fixtureKey = Symbol.for('etapp3-admin-list');
const originalFetch = globalThis.fetch;
let server;
let list;
let sorting;
let categories;
let AdminPage;
let upsertUniqueRecipe;
let requests = 0;

before(async () => {
  globalThis.fetch = async () => {
    requests += 1;
    throw new Error('Nätverksanrop är spärrade i Admin-testet.');
  };
  server = await createServer({
    configFile: false, envDir: false, appType: 'custom', logLevel: 'silent',
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('https://admin-list.supabase.invalid'),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('synthetic-publishable-key'),
    },
    server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    plugins: [{
      name: 'admin-list-fixtures',
      enforce: 'pre',
      resolveId(source) {
        if (source.endsWith('/RecipeContext')) return '\0admin-list-recipes';
        if (source.endsWith('/AuthContext')) return '\0admin-list-auth';
        if (source.endsWith('/recipeService')) return '\0admin-list-service';
      },
      load(id) {
        if (id === '\0admin-list-recipes') return 'export function useRecipes() { return globalThis[Symbol.for("etapp3-admin-list")].context; }';
        if (id === '\0admin-list-auth') return 'export function useAuth() { return globalThis[Symbol.for("etapp3-admin-list")].auth; }';
        if (id === '\0admin-list-service') return 'export class RecipeServiceError extends Error {} export function getRecipeSources() { throw new Error("Oväntad läsning"); }';
      },
    }],
  });
  list = await server.ssrLoadModule('/src/pages/Admin/adminRecipeList.ts');
  sorting = await server.ssrLoadModule('/src/utils/sorting.ts');
  ({ CATEGORIES: categories } = await server.ssrLoadModule('/src/data/categories.ts'));
  ({ upsertUniqueRecipe } = await server.ssrLoadModule('/src/context/recipeContextHelpers.ts'));
  ({ default: AdminPage } = await server.ssrLoadModule('/src/pages/Admin/AdminPage.tsx'));
});

after(async () => {
  try {
    await server?.close();
    assert.equal(requests, 0);
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis[fixtureKey];
  }
});

const recipes = Array.from({ length: 200 }, (_, index) => ({
  id: `admin-test-${index + 1}`, slug: `admin-test-${index + 1}`,
  title: `TEST ${String(index + 1).padStart(3, '0')} – ${index < 100 ? 'Ärtpasta' : 'Ärtsoppa'}`,
  category: index < 100 ? 'Huvudrätter' : 'Soppor', subcategory: index < 100 ? 'Pasta' : 'Grönsakssoppor',
  description: 'Syntetiskt recept', occasions: ['Vardagsmiddag'], tagIds: [], difficulty: 'Lätt',
  ingredients: [{ id: 'ingredient', name: 'Gröna ärtor', amount: 200, unit: 'g' }], instructions: ['Koka ärtorna.'],
  servings: 2, totalTimeMinutes: 15, prepTimeMinutes: 5, cookTimeMinutes: 10,
  imageUrl: '/syntetisk-bild.webp', imageAlt: 'Syntetisk bild', isFeatured: false,
  createdAt: new Date(Date.UTC(2026, 0, index + 1)).toISOString(),
}));

const ids = (rows) => rows.map(({ id }) => id);
const ready = { recipes, isLoading: false, isRefreshing: false, hasLoaded: true, error: null };

function renderAdmin(context = ready, admin = true) {
  function denied() { assert.fail('Läsning eller skrivning får inte ske vid SSR.'); }
  globalThis[fixtureKey] = {
    context: { ...context, refreshRecipes: denied, addRecipe: denied, updateRecipe: denied, deleteRecipe: denied },
    auth: { isAdmin: admin, user: admin ? { id: 'synthetic-admin' } : null },
  };
  return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: ['/admin'] }, createElement(AdminPage)));
}

test('Admin söker med normaliserad svenska och kombinerar sökning med kategori', () => {
  const state = list.createAdminRecipeListState(30);
  assert.equal(state.sort, 'nyast');
  const result = list.getAdminRecipeList(recipes, { ...state, query: '  GRÖNA   ÄRTOR ', category: 'soppor' });
  assert.equal(result.total, 200);
  assert.equal(result.filteredCount, 100);
  assert.equal(result.items.length, 30);
  assert.equal(result.items[0].id, 'admin-test-200');
  assert.ok(result.items.every(({ category }) => category === 'Soppor'));
  assert.equal(list.getAdminRecipeList(recipes, { ...state, query: 'Ärtpasta', category: 'soppor' }).filteredCount, 0);
});

test('Admin sorterar svenska titlar, datum och lika sorteringsvärden deterministiskt', () => {
  const sameDate = '2026-01-01T00:00:00Z';
  const rows = [
    { ...recipes[0], id: 'oe', title: 'Örter', createdAt: sameDate },
    { ...recipes[0], id: 'z', title: 'Zucchini', createdAt: '2026-02-01T00:00:00Z' },
    { ...recipes[0], id: 'a2', title: 'Åkerbär', createdAt: sameDate },
    { ...recipes[0], id: 'ae', title: 'Ärta', createdAt: sameDate },
    { ...recipes[0], id: 'a1', title: 'Åkerbär', createdAt: sameDate },
    { ...recipes[0], id: 'invalid', title: 'Apelsin', createdAt: 'ogiltigt' },
  ];
  const expected = {
    alfabetiskt: ['invalid', 'z', 'a1', 'a2', 'ae', 'oe'],
    'alfabetiskt-omvant': ['oe', 'ae', 'a1', 'a2', 'z', 'invalid'],
    nyast: ['z', 'a1', 'a2', 'ae', 'oe', 'invalid'],
    aldst: ['a1', 'a2', 'ae', 'oe', 'z', 'invalid'],
  };
  for (const [sort, order] of Object.entries(expected)) {
    assert.deepEqual(ids(sorting.sortAdminRecipes(rows, sort)), order);
    assert.deepEqual(ids(sorting.sortAdminRecipes([...rows].reverse(), sort)), order);
  }
  assert.deepEqual(ids(rows), ['oe', 'z', 'a2', 'ae', 'a1', 'invalid']);
});

test('Admin filtrerar och sorterar hela samlingen före sidindelningen', () => {
  for (const size of [15, 30, 60]) {
    const state = { ...list.createAdminRecipeListState(size), category: 'huvudratter', page: 2 };
    const result = list.getAdminRecipeList(recipes, state);
    assert.equal(result.filteredCount, 100);
    assert.deepEqual(ids(result.items), ids(recipes.slice(0, 100).reverse().slice(size, size * 2)));
    assert.equal(result.first, size + 1);
    assert.equal(result.last, Math.min(size * 2, 100));
  }
  const all = list.getAdminRecipeList(recipes, { ...list.createAdminRecipeListState('alla'), category: 'soppor', page: 8 });
  assert.equal(all.page, 1);
  assert.equal(all.pageCount, 1);
  assert.equal(all.items.length, 100);
});

test('Ändringar återgår till sida ett och återställning behåller sidstorlek', () => {
  const state = { ...list.createAdminRecipeListState(30), query: 'Ärtor', category: 'soppor', sort: 'aldst', page: 3 };
  for (const changes of [{ query: 'pasta' }, { category: 'huvudratter' }, { sort: 'alfabetiskt-omvant' }, { pageSize: 60 }]) {
    assert.deepEqual(list.changeAdminRecipeListFilters(state, changes), { ...state, ...changes, page: 1 });
  }
  assert.deepEqual(list.createAdminRecipeListState(state.pageSize), { query: '', category: '', sort: 'nyast', pageSize: 30, page: 1 });
  assert.equal(state.page, 3);
});

test('Skapande, redigering och radering ändrar totalsiffror och korrigerar bara ogiltig sida', () => {
  const state = { ...list.createAdminRecipeListState(15), query: 'Ärtpasta', category: 'huvudratter', page: 7 };
  const before = list.getAdminRecipeList(recipes, state);
  assert.equal(before.page, 7);
  assert.equal(before.items.length, 10);
  const newRecipe = { ...recipes[0], id: 'new', slug: 'new' };
  const added = list.getAdminRecipeList([...recipes, newRecipe], state);
  assert.equal(added.total, 201);
  assert.equal(added.filteredCount, 101);
  assert.equal(list.reconcileAdminRecipeListPage(state, added.page, 'ready'), state);
  const edited = recipes.map((recipe, i) => i < 10 ? { ...recipe, category: 'Soppor' } : recipe);
  const updated = list.getAdminRecipeList(edited, state);
  assert.equal(updated.total, 200);
  assert.equal(updated.filteredCount, 90);
  assert.equal(updated.page, 6);
  for (const status of ['loading', 'refreshing', 'stale', 'error']) {
    assert.equal(list.reconcileAdminRecipeListPage(state, updated.page, status), state);
  }
  assert.deepEqual(list.reconcileAdminRecipeListPage(state, updated.page, 'ready'), { ...state, page: 6 });
  const deleted = list.getAdminRecipeList(recipes.slice(10), state);
  assert.equal(deleted.total, 190);
  assert.equal(deleted.page, 6);
  const empty = list.getAdminRecipeList([], state);
  assert.deepEqual(empty, { total: 0, filteredCount: 0, page: 1, pageCount: 0, first: 0, last: 0, items: [] });
  assert.deepEqual(list.reconcileAdminRecipeListPage(state, empty.page, 'ready'), { ...state, page: 1 });
});

test('Admin visar korrekt standardurval, samtliga kategorier och synkroniserad paginering', () => {
  const html = renderAdmin();
  assert.match(html, /Totalt antal sparade recept: <strong>200<\/strong>/);
  assert.match(html, /Visar <strong>1–15<\/strong> av 200 recept/);
  assert.match(html, /type="search"/);
  assert.match(html, /<option value="nyast" selected="">Nyast först<\/option>/);
  assert.match(html, /<option value="15" selected="">15<\/option>/);
  for (const { slug } of categories) assert.ok(html.includes(`value="${slug}"`));
  assert.deepEqual(Array.from(html.matchAll(/id="admin-edit-(admin-test-\d+)"/g), ([, id]) => id), ids(recipes.slice(-15).reverse()));
  assert.equal((html.match(/aria-current="page"/g) ?? []).length, 2);
  assert.match(html, /aria-label="Receptsidor överst i Admin"/);
  assert.match(html, /aria-label="Receptsidor nederst i Admin"/);
  assert.match(html, /aria-label="Recepttabell"/);
  assert.match(html, /Skapa nytt recept/);
  assert.match(html, /Importera via länk/);
});

test('Admin uppdaterar den renderade totalräknaren efter bekräftat skapande i recepttillståndet', () => {
  assert.match(renderAdmin(), /Totalt antal sparade recept: <strong>200<\/strong>/);
  const created = {
    ...recipes[0], id: 'admin-test-created', slug: 'admin-test-created',
    title: 'Syntetiskt nyskapat recept', createdAt: '2026-12-26T12:00:00Z',
  };
  // Samma listuppdatering som RecipeContext använder efter ett bekräftat CREATE-svar.
  const updatedRecipes = upsertUniqueRecipe(recipes, created, 'prepend');
  const html = renderAdmin({ ...ready, recipes: updatedRecipes });
  assert.match(html, /Totalt antal sparade recept: <strong>201<\/strong>/);
  assert.match(html, /Visar <strong>1–15<\/strong> av 201 recept/);
  assert.match(html, /id="admin-edit-admin-test-created"/);
  assert.equal((html.match(/id="admin-edit-/g) ?? []).length, 15);
  assert.equal(recipes.length, 200);
});

test('Admin skiljer laddning, fel och tom samling och skyddar listan från obehöriga', () => {
  const loading = renderAdmin({ ...ready, recipes: [], isLoading: true, hasLoaded: false });
  assert.match(loading, /Hämtar recept från databasen/);
  assert.doesNotMatch(loading, /Visar|Totalt antal sparade recept|Det finns inga recept/);
  const error = renderAdmin({ ...ready, recipes: [], hasLoaded: false, error: 'Syntetiskt fel' });
  assert.match(error, /Kunde inte hämta recept/);
  assert.doesNotMatch(error, /Visar|Totalt antal sparade recept|Det finns inga recept/);
  const empty = renderAdmin({ ...ready, recipes: [] });
  assert.match(empty, /Totalt antal sparade recept: <strong>0<\/strong>/);
  assert.match(empty, /Visar <strong>0<\/strong> av 0 recept/);
  assert.match(empty, /Det finns inga recept i databasen ännu/);
  assert.doesNotMatch(empty, /Receptsidor överst|Receptsidor nederst/);
  assert.equal(renderAdmin(ready, false), '');
});
