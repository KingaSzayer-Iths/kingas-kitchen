import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';

let server;
let url;
let categories;
let filterRecipes;
let occasions;
let pagination;
let unexpectedRequests = 0;
const originalFetch = globalThis.fetch;

before(async () => {
  // URL-testerna behöver varken miljöfiler eller nätverksanrop.
  globalThis.fetch = async () => {
    unexpectedRequests += 1;
    throw new Error('Oväntat nätverksanrop i etapp 3-test.');
  };
  server = await createServer({
    configFile: false,
    envDir: false,
    server: { middlewareMode: true, ws: false, watch: null },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
    logLevel: 'silent',
  });
  url = await server.ssrLoadModule('/src/utils/recipeSearchParams.ts');
  ({ CATEGORIES: categories } = await server.ssrLoadModule('/src/data/categories.ts'));
  ({ filterRecipes } = await server.ssrLoadModule('/src/utils/recipeSearch.ts'));
  ({ OCCASIONS: occasions } = await server.ssrLoadModule('/src/data/occasions.ts'));
  pagination = await server.ssrLoadModule('/src/utils/pagination.ts');
});

after(async () => {
  try {
    await server?.close();
    assert.equal(unexpectedRequests, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

const emptyFilters = {
  query: '',
  category: undefined,
  subcategory: undefined,
  occasion: undefined,
  difficulty: undefined,
  sort: 'alfabetiskt',
};

test('Tom parameterlista ger standardtillstånd', () => {
  assert.deepEqual(url.parseRecipeSearchParams(new URLSearchParams()), emptyFilters);
});

test('Sidnummer och sidstorlek kan delas tillsammans med befintliga filter', () => {
  const filters = url.parseRecipeSearchParams('q=dill&kategori=soppor&tagg=oven&sortering=nyast&sida=2&sidstorlek=30');
  assert.equal(filters.page, 2);
  assert.equal(filters.pageSize, 30);
  assert.equal(url.buildRecipeCatalogHref(filters), '/recept?q=dill&kategori=soppor&sortering=nyast&tagg=oven&sida=2&sidstorlek=30');
  assert.deepEqual(url.parseRecipeSearchParams(url.serializeRecipeSearchParams(filters)), filters);
  assert.equal(url.buildRecipeCatalogHref({ pageSize: filters.pageSize, page: 1 }), '/recept?sidstorlek=30');
  assert.equal(url.buildRecipeCatalogHref({ pageSize: 15, page: 1 }), '/recept');
  assert.equal(url.buildRecipeCatalogHref({ pageSize: 'alla', page: 10 }), '/recept?sidstorlek=alla');
});

test('Alla filterändringar börjar på sida ett och behåller den valda sidstorleken', () => {
  const filters = url.parseRecipeSearchParams('q=dill&kategori=soppor&underkategori=gronsakssoppor&tillfalle=pask&svarighetsgrad=latt&sortering=nyast&tagg=oven&sida=4&sidstorlek=30');
  const changes = [
    { query: 'ärtor' }, { category: 'huvudratter' }, { subcategory: 'fisksoppor' },
    { occasion: 'vardagsmiddag' }, { difficulty: 'medel' }, { sort: 'kortast-totaltid' },
    { tagIds: ['vegetarian', 'oven'] },
  ];
  for (const change of changes) {
    const input = { ...filters, ...change };
    const expected = url.parseRecipeSearchParams(url.serializeRecipeSearchParams({ ...input, page: 1 }));
    const params = url.serializeRecipeFilterChange(input);
    assert.equal(params.has('sida'), false);
    assert.equal(params.get('sidstorlek'), '30');
    assert.deepEqual(url.parseRecipeSearchParams(params), expected);
  }
  for (const size of [15, 30, 60, 'alla']) {
    const params = url.serializeRecipeFilterChange({ ...filters, pageSize: size });
    assert.equal(params.has('sida'), false);
    assert.equal(params.get('sidstorlek'), size === 15 ? null : String(size));
    const reset = url.parseRecipeSearchParams(url.serializeRecipeFilterChange({ pageSize: size }));
    assert.deepEqual(reset, { ...emptyFilters, ...(size === 15 ? {} : { pageSize: size }) });
  }
  assert.equal(filters.page, 4);
});

test('Ogiltiga sidparametrar valideras och korrigeringen bevarar andra URL-parametrar', () => {
  for (const value of ['0', '-1', '1.5', '2e3', '02', '9007199254740992', 'abc', '']) {
    assert.deepEqual(url.parseRecipeSearchParams(`sida=${value}&sidstorlek=99`), emptyFilters);
  }
  assert.deepEqual(url.parseRecipeSearchParams('sida=2&sida=3&sidstorlek=60&sidstorlek=30'), { ...emptyFilters, page: 2, pageSize: 60 });
  const input = new URLSearchParams('q=dill&tagg=oven&sida=999&sidstorlek=30&extra=keep');
  const corrected = url.reconcileRecipePagination(input, 7, 30);
  assert.equal(corrected.get('sida'), '7');
  assert.equal(corrected.get('sidstorlek'), '30');
  assert.equal(corrected.get('q'), 'dill');
  assert.equal(corrected.get('tagg'), 'oven');
  assert.equal(corrected.get('extra'), 'keep');
  assert.equal(input.get('sida'), '999');
  assert.equal(url.reconcileRecipePagination(corrected, 7, 30), null);
  assert.equal(url.reconcileRecipePagination(new URLSearchParams('sida=1&sida=3&sidstorlek=15'), 1, 15).toString(), '');
  assert.equal(url.reconcileRecipePagination(new URLSearchParams('sida=2&sidstorlek=alla'), 1, 'alla').toString(), 'sidstorlek=alla');
  const emptyPage = pagination.paginate([], 5, 30);
  assert.equal(url.reconcileRecipePagination(new URLSearchParams('tagg=winter&sida=5&sidstorlek=30'), emptyPage.page, 30).toString(), 'tagg=winter&sidstorlek=30');
});

test('Paginering stöder samtliga sidstorlekar, sista sidan och tomt urval', () => {
  const rows = Array.from({ length: 200 }, (_, index) => index + 1);
  for (const size of [15, 30, 60]) {
    const first = pagination.paginate(rows, 1, size);
    assert.deepEqual(first.items, rows.slice(0, size));
    assert.equal(first.pageCount, Math.ceil(200 / size));
    const last = pagination.paginate(rows, 999, size);
    assert.equal(last.page, first.pageCount);
    assert.equal(last.first, (last.page - 1) * size + 1);
    assert.equal(last.last, 200);
    assert.deepEqual(last.items, rows.slice(last.first - 1));
  }
  assert.deepEqual(pagination.paginate(rows, 5, 'alla'), { page: 1, pageCount: 1, first: 1, last: 200, items: rows });
  for (const size of pagination.PAGE_SIZES) {
    assert.deepEqual(pagination.paginate([], 99, size), { page: 1, pageCount: 0, first: 0, last: 0, items: [] });
  }
  assert.deepEqual(pagination.paginate(rows, 2, 15).items, rows.slice(15, 30));
  assert.deepEqual(pagination.getPageNumbers(50, 100), [1, 'gap', 49, 50, 51, 'gap', 100]);
  assert.deepEqual(pagination.getPageNumbers(2, 4), [1, 2, 3, 4]);
});

test('Alla befintliga kategorisluggar kan läsas', () => {
  for (const { slug } of categories) {
    assert.equal(url.parseRecipeSearchParams(`kategori=${slug}`).category, slug);
  }
});

test('Alla befintliga tillfällessluggar kan läsas', () => {
  for (const { slug } of occasions) {
    assert.equal(url.parseRecipeSearchParams(`tillfalle=${slug}`).occasion, slug);
  }
});

test('Underkategorier tolkas inom rätt huvudkategori', () => {
  for (const category of categories) {
    for (const { slug, name } of category.subcategoryOptions) {
      for (const value of [slug, name]) {
        const params = new URLSearchParams({ kategori: category.slug, underkategori: value });
        assert.equal(url.parseRecipeSearchParams(params).subcategory, slug);
      }
    }
  }
  assert.equal(url.parseRecipeSearchParams('kategori=soppor&underkategori=fisk').subcategory, 'fisksoppor');
  assert.equal(url.parseRecipeSearchParams('kategori=grillat&underkategori=fisk').subcategory, 'fisk');
});

test('Underkategori utan huvudkategori ignoreras', () => {
  assert.deepEqual(url.parseRecipeSearchParams('underkategori=fisk'), emptyFilters);
});

test('Inkompatibel underkategori tas bort men huvudkategori bevaras', () => {
  assert.deepEqual(url.parseRecipeSearchParams('kategori=soppor&underkategori=pasta'), {
    ...emptyFilters, category: 'soppor',
  });
  assert.equal(url.buildRecipeCatalogHref({ category: 'Soppor', subcategory: 'Pasta' }), '/recept?kategori=soppor');
});

test('Äldre svenska kategorinamn ger motsvarande slug', () => {
  for (const { slug, name } of categories) {
    const params = new URLSearchParams({ kategori: name });
    assert.equal(url.parseRecipeSearchParams(params).category, slug);
  }
});

test('Äldre svenska tillfällesnamn ger motsvarande slug', () => {
  for (const { slug, name } of occasions) {
    const params = new URLSearchParams({ tillfalle: name });
    assert.equal(url.parseRecipeSearchParams(params).occasion, slug);
  }
});

test('Uppslag klarar kodade mellanslag och ampersand i visningsnamn', () => {
  const option = { slug: 'saser-tillbehor', name: 'Såser & tillbehör' };
  const params = new URLSearchParams('kategori=S%C3%A5ser%20%26%20tillbeh%C3%B6r');
  assert.equal(url.findCatalogOption([option], params.get('kategori')), option);
  assert.equal(url.parseRecipeSearchParams(params).category, 'saser-och-tillbehor');
  assert.equal(url.parseRecipeSearchParams('kategori=Ok%C3%A4nd+%26+ny').category, undefined);
  assert.equal(url.parseRecipeSearchParams('kategori=efterratter&underkategori=Glass+och+parfait').subcategory,
    'glass-och-parfait');
});

test('Fritext behåller svenska bokstäver, interna mellanslag och specialtecken', () => {
  const query = 'Ål  Äpple Ört & fisk + ris / 50%';
  const encoded = 'q=%C3%85l++%C3%84pple+%C3%96rt+%26+fisk+%2B+ris+%2F+50%25';
  assert.equal(url.parseRecipeSearchParams(encoded).query, query);
  assert.equal(url.serializeRecipeSearchParams({ query }).toString(), encoded);
  assert.equal(url.parseRecipeSearchParams('q=%20%20').query, '');
});

test('Visningsnamn matchas även när svenska tecken har dekomponerad Unicode-form', () => {
  const params = new URLSearchParams({ tillfalle: 'Påsk'.normalize('NFD') });
  assert.equal(url.parseRecipeSearchParams(params).occasion, 'pask');
});

test('Okända parameternamn ignoreras och följer inte med i kataloglänken', () => {
  const filters = url.parseRecipeSearchParams('foo=bar&kategori=soppor&okant=fisk');
  assert.deepEqual(filters, { ...emptyFilters, category: 'soppor' });
  assert.equal(url.buildRecipeCatalogHref(filters), '/recept?kategori=soppor');
});

test('Ogiltiga parametervärden ignoreras vid både läsning och serialisering', () => {
  assert.deepEqual(url.parseRecipeSearchParams(
    'kategori=okand&underkategori=fisk&tillfalle=okant&svarighetsgrad=7&sortering=okand'
  ), emptyFilters);
  assert.equal(url.buildRecipeCatalogHref({
    category: 'okand', subcategory: 'fisk', occasion: 'okant', difficulty: '7', sort: 'okand',
  }), '/recept');
});

test('Första förekomsten avgör även när ett senare dubblettvärde är giltigt', () => {
  const filters = url.parseRecipeSearchParams(
    'q=första&q=andra&kategori=okand&kategori=soppor&sortering=nyast&sortering=alfabetiskt'
  );
  assert.deepEqual(filters, { ...emptyFilters, query: 'första', sort: 'nyast' });
  assert.equal(url.parseRecipeSearchParams('kategori=soppor&kategori=bakning').category, 'soppor');
});

test('Alla fyra godkända sorteringsalternativ kan läsas', () => {
  for (const sort of ['alfabetiskt', 'nyast', 'kortast-totaltid', 'kortast-tillagningstid']) {
    assert.equal(url.parseRecipeSearchParams(`sortering=${sort}`).sort, sort);
    if (sort !== 'alfabetiskt') assert.equal(url.serializeRecipeSearchParams({ sort }).get('sortering'), sort);
  }
});

test('Saknad eller ogiltig sortering ger alfabetisk standard', () => {
  for (const input of ['', 'sortering=', 'sortering=tid']) {
    assert.equal(url.parseRecipeSearchParams(input).sort, 'alfabetiskt');
  }
  assert.equal(url.DEFAULT_RECIPE_SORT, 'alfabetiskt');
});

test('Alla tre svårighetsgrader godtas som slugs och svenska värden', () => {
  for (const [slug, name] of [['latt', 'Lätt'], ['medel', 'Medel'], ['avancerad', 'Avancerad']]) {
    for (const value of [slug, name]) {
      assert.equal(url.parseRecipeSearchParams(new URLSearchParams({ svarighetsgrad: value })).difficulty, slug);
    }
  }
});

test('Standardvärden utelämnas ur kataloglänken', () => {
  assert.equal(url.serializeRecipeSearchParams({ query: ' ', sort: 'alfabetiskt' }).toString(), '');
  assert.equal(url.buildRecipeCatalogHref(emptyFilters), '/recept');
  assert.equal(url.buildRecipeCatalogHref(), '/recept');
});

test('Kataloglänken är deterministisk även när indata har olika ordning och form', () => {
  const expected = '/recept?q=%C3%84rt+%26+%C3%B6rt&kategori=soppor&underkategori=fisksoppor&tillfalle=pask&svarighetsgrad=latt&sortering=kortast-totaltid';
  assert.equal(url.buildRecipeCatalogHref({
    sort: 'kortast-totaltid', difficulty: 'Lätt', occasion: 'Påsk',
    subcategory: 'Fisk', category: 'Soppor', query: ' Ärt & ört ',
  }), expected);
  assert.equal(url.buildRecipeCatalogHref({
    query: 'Ärt & ört', category: 'soppor', subcategory: 'fisk',
    occasion: 'pask', difficulty: 'latt', sort: 'kortast-totaltid',
  }), expected);
});

test('Parsning, serialisering och ny parsning ger samma giltiga tillstånd', () => {
  const params = new URLSearchParams('tillfalle=P%C3%A5sk&kategori=Soppor&underkategori=Fisk&q=%C3%85l');
  const original = params.toString();
  const filters = url.parseRecipeSearchParams(params);
  assert.deepEqual(url.parseRecipeSearchParams(url.serializeRecipeSearchParams(filters)), filters);
  assert.equal(params.toString(), original);
});

test('Tagg är reserverad som upprepad parameter utan att lagras i filtertillståndet', () => {
  const params = new URLSearchParams('tagg=vegetariskt&tagg=matlada&tagg=vegetariskt');
  assert.deepEqual(params.getAll(url.RECIPE_SEARCH_PARAMS.tag), ['vegetariskt', 'matlada', 'vegetariskt']);
  const filters = url.parseRecipeSearchParams(params);
  assert.deepEqual(filters, emptyFilters);
  assert.equal(url.buildRecipeCatalogHref(filters), '/recept');
});

test('Kategori- och tillfällesregistren har unika sluggar, ID:n och namn', () => {
  for (const register of [categories, occasions]) {
    for (const key of ['slug', 'id', 'name']) {
      assert.equal(new Set(register.map((option) => option[key])).size, register.length, key);
    }
  }
  assert.equal(new Set(Object.values(url.RECIPE_SEARCH_PARAMS)).size, 9);
});

test('Underkategorisluggar är unika inom huvudkategorin och använder URL-säkra tecken', () => {
  for (const category of categories) {
    const slugs = category.subcategoryOptions.map(({ slug }) => slug);
    assert.equal(new Set(slugs).size, slugs.length, category.slug);
    for (const slug of [category.slug, ...slugs]) assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  }
  for (const { slug } of occasions) assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
});

test('Befintliga kategorier, tillfällen och svenska receptvärden är bevarade', () => {
  assert.deepEqual(categories.map(({ name, slug, value, subcategoryOptions }) => [name, slug, value, subcategoryOptions.length]), [
    ['Förrätter', 'forratter', 'Förrätter', 5],
    ['Tilltugg & plockmat', 'tilltugg-och-plockmat', 'Tilltugg & plockmat', 6],
    ['Huvudrätter', 'huvudratter', 'Huvudrätter', 8],
    ['Vegetariskt', 'vegetariskt', 'Vegetariskt', 5],
    ['Grytor', 'grytor', 'Grytor', 4],
    ['Soppor', 'soppor', 'Soppor', 5],
    ['Grillat', 'grillat', 'Grillat', 5],
    ['Buffé', 'buffe', 'Buffé', 5],
    ['Sallader', 'sallader', 'Sallader', 7],
    ['Såser & tillbehör', 'saser-och-tillbehor', 'Såser & tillbehör', 8],
    ['Efterrätter', 'efterratter', 'Efterrätter', 7],
    ['Bakning', 'bakning', 'Bakning', 10],
    ['Frukost & brunch', 'frukost-och-brunch', 'Frukost & brunch', 6],
    ['Drycker', 'drycker', 'Drycker', 5],
    ['Sylt & inläggningar', 'sylt-och-inlaggningar', 'Sylt & inläggningar', 6],
  ]);
  assert.equal(categories.flatMap(({ subcategoryOptions }) => subcategoryOptions).length, 92);
  assert.deepEqual(occasions.map(({ name, slug }) => [name, slug]), [
    ['Frukost', 'frukost'], ['Brunch', 'brunch'], ['Fika', 'fika'],
    ['Vardagsmiddag', 'vardagsmiddag'], ['Helgmiddag', 'helgmiddag'], ['Romantisk middag', 'romantisk-middag'],
    ['Buffé', 'buffe'], ['Födelsedag', 'fodelsedag'], ['Fest', 'fest'],
    ['Påsk', 'pask'], ['Midsommar', 'midsommar'], ['Jul', 'jul'], ['Nyår', 'nyar'],
  ]);
  assert.deepEqual(occasions.map(({ id }) => id), occasions.map(({ slug, name }) => slug === 'fest' ? 'Sommarfest' : name));
});

test('Äldre Fest-länkar kan läsas och nya länkar får den stabila Fest-sluggen', () => {
  for (const value of ['sommarfest', 'Sommarfest', 'fest', 'Fest']) {
    assert.equal(url.parseRecipeSearchParams(new URLSearchParams({ tillfalle: value })).occasion, 'fest');
    assert.equal(url.buildRecipeCatalogHref({ occasion: value }), '/recept?tillfalle=fest');
  }
  const fest = occasions.find(({ slug }) => slug === 'fest');
  assert.equal(fest.value, 'Fest');
  assert.deepEqual(fest.legacy, { slug: 'sommarfest', value: 'Sommarfest' });
  assert.match(fest.imageUrl, /photo-1555939594-58d7cb561ad1/);
});

test('Alla befintliga underkategorier behåller sina uttryckliga URL-identifierare', () => {
  const expected = {
    forratter: [['kalla', 'Kalla', 'alias', 'kalla-forratter'], ['varma', 'Varma', 'alias', 'varma-forratter']],
    huvudratter: [
      ['kyckling', 'Kyckling', 'narrow', 'kyckling-och-fagel'], ['fisk', 'Fisk', 'narrow', 'fisk-och-skaldjur'],
      ['notkott', 'Nötkött', 'narrow', 'kott'], ['flaskkott', 'Fläskkött', 'narrow', 'kott'],
      ['vegetariskt', 'Vegetariskt', 'separate'], ['pasta', 'Pasta', 'current'],
    ],
    soppor: [
      ['vegetariska', 'Vegetariska', 'separate'], ['kyckling', 'Kyckling', 'separate'],
      ['fisk', 'Fisk', 'alias', 'fisksoppor'], ['kott', 'Kött', 'alias', 'kottsoppor'],
    ],
    grytor: [
      ['kott', 'Kött', 'alias', 'kottgrytor'], ['fisk', 'Fisk', 'alias', 'fiskgrytor'],
      ['kyckling', 'Kyckling', 'alias', 'kycklinggrytor'], ['vegetariskt', 'Vegetariskt', 'alias', 'vegetariska-grytor'],
    ],
    efterratter: [
      ['tartor', 'Tårtor', 'separate'], ['kakor', 'Kakor', 'separate'], ['pajer', 'Pajer', 'separate'],
      ['smakakor', 'Småkakor', 'separate'], ['glass-och-parfait', 'Glass och parfait', 'separate'],
    ],
    grillat: [
      ['kyckling', 'Kyckling', 'current'], ['notkott', 'Nötkött', 'narrow', 'kott'],
      ['flaskkott', 'Fläskkött', 'narrow', 'kott'], ['fisk', 'Fisk', 'narrow', 'fisk-och-skaldjur'],
      ['gronsaker', 'Grönsaker', 'current'],
    ],
    buffe: [
      ['kyckling', 'Kyckling', 'separate'], ['ost', 'Ost', 'separate'], ['korv', 'Korv', 'separate'],
      ['frukt', 'Frukt', 'separate'], ['smaratter', 'Smårätter', 'separate'],
    ],
    bakning: [
      ['brod', 'Bröd', 'narrow', 'brod-och-frallor'], ['bullar', 'Bullar', 'narrow', 'bullar-och-vetebrod'],
      ['muffins', 'Muffins', 'narrow', 'muffins-och-cupcakes'], ['smakakor', 'Småkakor', 'current'],
    ],
  };
  assert.equal(Object.values(expected).flat().length, 35);
  assert.equal(categories.flatMap(({ legacySubcategories }) => legacySubcategories).length, 31);

  for (const [categorySlug, cases] of Object.entries(expected)) {
    const category = categories.find(({ slug }) => slug === categorySlug);
    for (const [slug, value, kind, target] of cases) {
      const current = category.subcategoryOptions.find((option) => option.slug === (target ?? slug));
      const legacy = category.legacySubcategories.find((option) => option.slug === slug);
      assert.equal(legacy?.kind ?? 'current', kind);
      assert.equal((legacy ?? current).value, value);
      const row = { category: category.value, subcategory: value };
      const other = {
        ...row,
        subcategory: category.subcategoryOptions.find((option) => option !== current).value,
      };
      const crossCategory = { ...row, category: 'Drycker' };
      const fixture = [row, other, crossCategory];
      for (const legacyInput of [slug, value]) {
        const href = url.buildRecipeCatalogHref({ category: category.name, subcategory: legacyInput });
        const filters = url.parseRecipeSearchParams(new URL(href, 'https://test.invalid').search);
        assert.equal(filters.subcategory, kind === 'alias' ? target : slug);
        assert.deepEqual(filterRecipes(fixture, filters), [row]);
      }
      if (target) {
        const currentRow = { ...row, subcategory: current.value };
        const narrow = url.parseRecipeSearchParams(`kategori=${categorySlug}&underkategori=${slug}`);
        assert.deepEqual(filterRecipes([row, currentRow], narrow), kind === 'alias' ? [row, currentRow] : [row]);
        const broader = url.parseRecipeSearchParams(`kategori=${categorySlug}&underkategori=${target}`);
        assert.deepEqual(filterRecipes([row, currentRow, crossCategory], broader), [row, currentRow]);
      }
    }
  }
});

test('Sallader och Vegetariskt har godkänd ordning och stabila identifierare', () => {
  const options = (slug) => categories.find((category) => category.slug === slug).subcategoryOptions
    .map(({ name, slug }) => [name, slug]);
  assert.deepEqual(options('sallader'), [
    ['Varma sallader', 'varma-sallader'], ['Kalla sallader', 'kalla-sallader'],
    ['Matiga sallader', 'matiga-sallader'], ['Pastasallader', 'pastasallader'],
    ['Potatissallader', 'potatissallader'], ['Gröna sallader', 'grona-sallader'],
    ['Fruktsallader', 'fruktsallader'],
  ]);
  assert.deepEqual(options('vegetariskt'), [
    ['Vegetariska huvudrätter', 'vegetariska-huvudratter'], ['Grönsaksrätter', 'gronsaksratter'],
    ['Halloumi & ost', 'halloumi-och-ost'], ['Bönor & linser', 'bonor-och-linser'],
    ['Vegetarisk pasta', 'vegetarisk-pasta'],
  ]);
});

test('Alla åtta befintliga bildreferenser behålls och sju kategorier har reservvisning', () => {
  const image = (name) => `https://images.unsplash.com/${name}?auto=format&fit=crop&w=800&q=80`;
  assert.deepEqual(Object.fromEntries(categories.filter(({ imageUrl }) => imageUrl)
    .map(({ slug, imageUrl }) => [slug, imageUrl])), {
    forratter: image('photo-1541529086526-db283c563270'),
    huvudratter: '/images/recipes/kramig-kycklingpasta.webp',
    grytor: image('photo-1547928576-a4a33237cbc3'),
    soppor: image('photo-1547592166-23ac45744acd'),
    grillat: image('photo-1555939594-58d7cb561ad1'),
    buffe: image('photo-1533777857889-4be7c70b33f7'),
    efterratter: image('photo-1565958011703-44f9829ba187'),
    bakning: image('photo-1509440159596-0249088772ff'),
  });
  assert.equal(categories.filter(({ imageUrl }) => !imageUrl).length, 7);
});

test('Taggparametrar valideras och delas i registrets ordning', () => {
  const filters = url.parseRecipeSearchParams('tagg=winter&tagg=oven&tagg=unknown&tagg=vegetarian&tagg=oven&kategori=soppor&q=dill&sortering=nyast');
  assert.deepEqual(filters.tagIds, ['vegetarian', 'oven', 'winter']);
  assert.equal(url.buildRecipeCatalogHref(filters), '/recept?q=dill&kategori=soppor&sortering=nyast&tagg=vegetarian&tagg=oven&tagg=winter');
  assert.deepEqual(url.parseRecipeSearchParams(url.serializeRecipeSearchParams(filters)), filters);
  assert.deepEqual(url.parseRecipeSearchParams('tagg=unknown&tagg='), emptyFilters);
  assert.equal(url.buildRecipeCatalogHref({ tagIds: [] }), '/recept');
});

function assertUnambiguousLookup(options) {
  const owners = new Map();
  for (const option of options) {
    for (const value of [option.slug, option.name, option.value ?? option.name, ...(option.aliases ?? [])]) {
      const key = value.trim().normalize('NFC');
      assert.ok(!owners.has(key) || owners.get(key) === option, `Tvetydigt URL-värde ${key}`);
      owners.set(key, option);
    }
  }
}

test('Sluggar och normaliserade visningsnamn kolliderar inte inom samma uppslag', () => {
  assertUnambiguousLookup(categories);
  assertUnambiguousLookup(occasions);
  for (const category of categories) {
    const options = [...category.subcategoryOptions, ...category.legacySubcategories];
    assertUnambiguousLookup(options);
    assert.equal(new Set(options.map(({ id }) => id)).size, options.length);
  }
  assert.throws(() => assertUnambiguousLookup([
    { slug: 'fisk', name: 'Fisk' },
    { slug: 'fagel', name: ' fisk ' },
  ]), /Tvetydigt URL-värde fisk/);
});

test('Kollisionskontrollen kan även upptäcka konflikter för framtida alias', () => {
  assert.throws(() => assertUnambiguousLookup([
    { slug: 'forratter', name: 'Förrätter' },
    { slug: 'kalla', name: 'Kalla', aliases: ['Förrätter'.normalize('NFD')] },
  ]), /Tvetydigt URL-värde Förrätter/);
});
