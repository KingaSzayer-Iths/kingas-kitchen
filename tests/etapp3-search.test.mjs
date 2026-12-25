import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

let server;
let searchRecipes;
let filterRecipes;
let sortCatalogRecipes;
let parseRecipeSearchParams;
let buildRecipeCatalogHref;
let CategoriesPage;
let SearchBar;
let RecipeProvider;
let AuthProvider;
let getNextOptionIndex;
let getOptionScrollTop;
let getSearchMessage;
let unexpectedRequests = 0;
const originalFetch = globalThis.fetch;

before(async () => {
  globalThis.fetch = async () => {
    unexpectedRequests += 1;
    throw new Error('Oväntat nätverksanrop i söktest.');
  };
  server = await createServer({
    configFile: false,
    envDir: false,
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('https://etapp3.supabase.invalid'),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('isolated-test-key'),
    },
    server: { middlewareMode: true, ws: false, watch: null },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
    logLevel: 'silent',
  });
  ({ searchRecipes, filterRecipes } = await server.ssrLoadModule('/src/utils/recipeSearch.ts'));
  ({ sortCatalogRecipes } = await server.ssrLoadModule('/src/utils/sorting.ts'));
  ({ parseRecipeSearchParams, buildRecipeCatalogHref } = await server.ssrLoadModule('/src/utils/recipeSearchParams.ts'));
  ({ default: CategoriesPage } = await server.ssrLoadModule('/src/pages/Categories/CategoriesPage.tsx'));
  ({ default: SearchBar } = await server.ssrLoadModule('/src/components/SearchBar/SearchBar.tsx'));
  ({ RecipeProvider } = await server.ssrLoadModule('/src/context/RecipeContext.tsx'));
  ({ AuthProvider } = await server.ssrLoadModule('/src/context/AuthContext.tsx'));
  ({ getNextOptionIndex, getOptionScrollTop, getSearchMessage } =
    await server.ssrLoadModule('/src/components/SearchBar/searchPopup.ts'));
});

after(async () => {
  try {
    await server?.close();
    assert.equal(unexpectedRequests, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

const recipes = [
  {
    id: 'soppa', title: 'Ärtsoppa & bröd', category: 'Soppor', subcategory: 'Vegetariska',
    occasions: ['Vardagsmiddag', 'Påsk'], difficulty: 'Lätt', ingredients: [{ name: 'Gula  ärtor' }],
    cookTimeMinutes: 10, totalTimeMinutes: 70, createdAt: '2026-01-02T00:00:00Z',
  },
  {
    id: 'fisk', title: 'Ångad fisk', category: 'Huvudrätter', subcategory: 'Fisk',
    occasions: ['Påsk'], difficulty: 'Lätt', ingredients: [{ name: 'Citron' }],
    cookTimeMinutes: 20, totalTimeMinutes: 25, createdAt: '2026-02-02T00:00:00Z',
  },
  {
    id: 'kaka', title: 'Örtkaka', category: 'Bakning', subcategory: 'Småkakor',
    occasions: ['Frukost'], difficulty: 'Medel', ingredients: [{ name: 'Ägg' }],
    cookTimeMinutes: 15, totalTimeMinutes: 45, createdAt: '2026-01-10T00:00:00Z',
  },
];

const ids = (results) => results.map(({ id }) => id);

test('Taggfilter kräver alla valda taggar tillsammans med övriga filter', () => {
  const fixture = [
    { ...recipes[0], id: 'both', tagIds: ['vegetarian', 'oven'] },
    { ...recipes[0], id: 'one', tagIds: ['vegetarian'] },
    { ...recipes[0], id: 'empty', tagIds: [] },
    { ...recipes[0], id: 'missing' },
    { ...recipes[1], id: 'wrong-category', tagIds: ['vegetarian', 'oven'] },
  ];
  assert.deepEqual(ids(filterRecipes(fixture, parseRecipeSearchParams('tagg=oven&tagg=vegetarian'))), ['both', 'wrong-category']);
  assert.deepEqual(ids(filterRecipes(fixture, parseRecipeSearchParams('tagg=oven&tagg=vegetarian&kategori=soppor&q=ärtor&tillfalle=pask&svarighetsgrad=latt'))), ['both']);
  assert.deepEqual(ids(filterRecipes(fixture, parseRecipeSearchParams('tagg=winter'))), []);
  assert.deepEqual(ids(filterRecipes(fixture, parseRecipeSearchParams(''))), ids(fixture));
});

test('Fest-filtret matchar äldre och nya sparvärden tillsammans med övriga filter', () => {
  const fixture = [
    { ...recipes[0], id: 'legacy', occasions: ['Sommarfest', 'Påsk'] },
    { ...recipes[0], id: 'current', occasions: ['Fest'] },
    { ...recipes[0], id: 'both', occasions: ['Sommarfest', 'Fest'] },
    { ...recipes[1], id: 'other-category', occasions: ['Fest'] },
    { ...recipes[0], id: 'other-occasion', occasions: ['Fika'] },
  ];
  assert.deepEqual(ids(filterRecipes(fixture, parseRecipeSearchParams('tillfalle=sommarfest&kategori=soppor&q=ärtsoppa'))),
    ['legacy', 'current', 'both']);
  assert.deepEqual(fixture.map(({ occasions }) => occasions), [
    ['Sommarfest', 'Påsk'], ['Fest'], ['Sommarfest', 'Fest'], ['Fest'], ['Fika'],
  ]);
});

test('Förslagspilar väljer ändpunkter och går runt utan att ge index för tom lista', () => {
  assert.equal(getNextOptionIndex('ArrowDown', -1, 3), 0);
  assert.equal(getNextOptionIndex('ArrowUp', -1, 3), 2);
  assert.equal(getNextOptionIndex('ArrowDown', 2, 3), 0);
  assert.equal(getNextOptionIndex('ArrowUp', 0, 3), 2);
  assert.equal(getNextOptionIndex('ArrowUp', 2, 3), 1);
  assert.equal(getNextOptionIndex('ArrowDown', 0, 3), 1);
  assert.equal(getNextOptionIndex('ArrowDown', -1, 0), undefined);
  assert.equal(getNextOptionIndex('ArrowUp', -1, 0), undefined);
  assert.equal(getNextOptionIndex('ArrowLeft', 0, 3), undefined);
});

test('Listans rullning flyttar bara det som krävs för att visa ett aktivt förslag', () => {
  assert.equal(getOptionScrollTop(25, 100, 40, 30), 25);
  assert.equal(getOptionScrollTop(25, 100, 120, 35), 55);
  assert.equal(getOptionScrollTop(85, 100, 50, 25), 50);
  assert.equal(getOptionScrollTop(25, 100, 65, 140), 65);
});

test('Sökstatus skiljer mellan laddning, uppdatering, fel och bekräftat tomma resultat', () => {
  assert.match(getSearchMessage('loading'), /Hämtar/);
  assert.match(getSearchMessage('refreshing'), /Uppdaterar/);
  assert.match(getSearchMessage('error'), /Kunde inte hämta/);
  assert.match(getSearchMessage('stale'), /Kunde inte hämta/);
  assert.match(getSearchMessage('ready'), /Inga recept matchade/);
});

test('Sökningen matchar titel, kategori, underkategori och ingrediens', () => {
  for (const query of ['ÄRTSOPPA', 'soppor', 'VEGETARISKA', 'gula ärtor']) {
    assert.deepEqual(ids(searchRecipes(recipes, query)), ['soppa']);
  }
});

test('Svenska bokstäver kan sökas oberoende av skiftläge och Unicode-form', () => {
  assert.deepEqual(ids(searchRecipes(recipes, 'ÅNGAD'.normalize('NFD'))), ['fisk']);
  assert.deepEqual(ids(searchRecipes([{ ...recipes[0], title: 'Ärtsoppa'.normalize('NFD') }], 'ärtsoppa')), ['soppa']);
  assert.deepEqual(ids(searchRecipes(recipes, 'ÖRTKAKA')), ['kaka']);
});

test('a, å och ä är olika tecken i sökningen', () => {
  assert.deepEqual(searchRecipes(recipes, 'angad'), []);
  assert.deepEqual(searchRecipes(recipes, 'artsoppa'), []);
  assert.deepEqual(searchRecipes(recipes, 'ortkaka'), []);
});

test('Sökning normaliserar mellanslag och bevarar meningsbärande specialtecken', () => {
  assert.deepEqual(ids(searchRecipes(recipes, ' Ärtsoppa   &\tbröd ')), ['soppa']);
  assert.deepEqual(searchRecipes(recipes, 'ärtsoppa + bröd'), []);
  assert.deepEqual(searchRecipes(recipes, ' \t '), recipes);
});

test('Katalogen kombinerar söktext, kategori, underkategori, tillfälle och svårighetsgrad', () => {
  const filters = parseRecipeSearchParams('q=fisk&kategori=huvudratter&underkategori=fisk&tillfalle=pask&svarighetsgrad=latt');
  assert.deepEqual(ids(filterRecipes(recipes, filters)), ['fisk']);
  assert.deepEqual(filterRecipes(recipes, { ...filters, occasion: 'frukost' }), []);
  assert.deepEqual(filterRecipes(recipes, { ...filters, difficulty: 'medel' }), []);
  assert.deepEqual(filterRecipes(recipes, { ...filters, query: 'ärtor' }), []);
});

test('Byte av huvudkategori behåller en delad underkategori och tar bort en inkompatibel', () => {
  const filters = parseRecipeSearchParams('kategori=grillat&underkategori=fisk-och-skaldjur');
  assert.equal(buildRecipeCatalogHref({ ...filters, category: 'huvudratter' }),
    '/recept?kategori=huvudratter&underkategori=fisk-och-skaldjur');
  assert.equal(buildRecipeCatalogHref({ ...filters, category: 'bakning' }), '/recept?kategori=bakning');
  assert.equal(buildRecipeCatalogHref({ ...filters, category: '' }), '/recept');
});

test('Rensad sökning lämnar filter kvar och fullständig återställning visar alla recept', () => {
  const filters = parseRecipeSearchParams('kategori=soppor&q=okand');
  assert.deepEqual(filterRecipes(recipes, filters), []);
  const cleared = { ...filters, query: '' };
  assert.equal(buildRecipeCatalogHref(cleared), '/recept?kategori=soppor');
  assert.deepEqual(ids(filterRecipes(recipes, cleared)), ['soppa']);
  assert.equal(buildRecipeCatalogHref(), '/recept');
  assert.deepEqual(filterRecipes(recipes, parseRecipeSearchParams('')), recipes);
});

test('Katalogen använder rätt fält för alla fyra sorteringsalternativen', () => {
  for (const [sort, expected] of [
    ['nyast', ['fisk', 'kaka', 'soppa']],
    ['alfabetiskt', ['fisk', 'soppa', 'kaka']],
    ['kortast-totaltid', ['fisk', 'kaka', 'soppa']],
    ['kortast-tillagningstid', ['soppa', 'kaka', 'fisk']],
  ]) {
    assert.deepEqual(ids(sortCatalogRecipes(recipes, parseRecipeSearchParams('sortering=' + sort).sort)), expected);
  }
  assert.deepEqual(ids(recipes), ['soppa', 'fisk', 'kaka']);
});

test('Lika sorteringsvärden avgörs av svensk titelordning och sedan recept-ID', () => {
  const sample = [
    { ...recipes[0], id: 'z', title: 'Ärta' },
    { ...recipes[0], id: 'a', title: 'Ärta' },
    { ...recipes[0], id: 'b', title: 'Åbol' },
  ];
  for (const order of ['nyast', 'alfabetiskt', 'kortast-totaltid', 'kortast-tillagningstid']) {
    assert.deepEqual(ids(sortCatalogRecipes(sample, order)), ['b', 'a', 'z']);
  }
});

test('Ogiltiga datum hamnar sist och deras inbördes ordning är deterministisk', () => {
  const sample = [
    { ...recipes[0], createdAt: 'ogiltigt' },
    recipes[1],
    { ...recipes[2], createdAt: '' },
  ];
  assert.deepEqual(ids(sortCatalogRecipes(sample, 'nyast')), ['fisk', 'soppa', 'kaka']);
});

test('Äldre svenska länkar och nya kategori-, underkategori- och tillfälleslänkar väljer samma recept', () => {
  const legacy = parseRecipeSearchParams('kategori=Soppor&underkategori=Vegetariska&tillfalle=P%C3%A5sk');
  assert.deepEqual(ids(filterRecipes(recipes, legacy)), ['soppa']);
  assert.equal(buildRecipeCatalogHref(legacy), '/recept?kategori=soppor&underkategori=vegetariska&tillfalle=pask');
  assert.equal(buildRecipeCatalogHref({ occasion: 'Påsk' }), '/recept?tillfalle=pask');
  assert.equal(buildRecipeCatalogHref({ category: 'bakning' }), '/recept?kategori=bakning');
});

test('Kategorisidan renderar underkategorin som en direktlänk med båda filtren', () => {
  const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(CategoriesPage)));
  assert.match(html, /<a [^>]*aria-label="Visa recept inom Soppor: Grönsakssoppor"[^>]*href="\/recept\?kategori=soppor&amp;underkategori=gronsakssoppor"[^>]*>Grönsakssoppor<\/a>/);
  assert.doesNotMatch(html, /Visa recept inom Soppor: Vegetariska/);
});

test('Sökkomponenten behåller söksemantiken och visar en namngiven egen knapp vid text', () => {
  const renderSearch = (props) => renderToStaticMarkup(createElement(MemoryRouter, null,
    createElement(AuthProvider, null, createElement(RecipeProvider, null,
      createElement(SearchBar, { label: 'Sök recept', ...props }),
    )),
  ));
  const empty = renderSearch();
  assert.match(empty, /<input [^>]*type="search"[^>]*role="combobox"/);
  assert.doesNotMatch(empty, /aria-label="Rensa sökfält"/);

  const populated = renderSearch({
    query: 'ärtor', suggestions: recipes, onSearchChange() {}, onSearchEnd() {}, onShowResults() {},
  });
  assert.equal(populated.match(/<button type="button"[^>]*aria-label="Rensa sökfält"/g)?.length, 1);
});

test('Katalogens filter begränsar katalogresultaten men global sökning använder hela samlingen', () => {
  const filters = parseRecipeSearchParams('kategori=soppor&q=fisk');
  assert.deepEqual(filterRecipes(recipes, filters), []);
  assert.deepEqual(ids(searchRecipes(recipes, filters.query)), ['fisk']);
  const reset = parseRecipeSearchParams(new URL(buildRecipeCatalogHref(), 'https://etapp3.app.invalid').search);
  assert.equal(reset.sort, 'alfabetiskt');
  assert.deepEqual(ids(sortCatalogRecipes(filterRecipes(recipes, reset), reset.sort)), ['fisk', 'soppa', 'kaka']);
});
