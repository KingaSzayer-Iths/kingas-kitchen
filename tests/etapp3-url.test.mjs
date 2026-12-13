import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';

let server;
let url;
let categories;
let occasions;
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
  ({ OCCASIONS: occasions } = await server.ssrLoadModule('/src/data/occasions.ts'));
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
  assert.equal(url.parseRecipeSearchParams('kategori=soppor&underkategori=fisk').subcategory, 'fisk');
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

test('Uppslag klarar kodade mellanslag och ampersand i syntetiska visningsnamn', () => {
  const option = { slug: 'saser-tillbehor', name: 'Såser & tillbehör' };
  const params = new URLSearchParams('kategori=S%C3%A5ser%20%26%20tillbeh%C3%B6r');
  assert.equal(url.findCatalogOption([option], params.get('kategori')), option);
  assert.equal(url.parseRecipeSearchParams(params).category, undefined);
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
  const expected = '/recept?q=%C3%84rt+%26+%C3%B6rt&kategori=soppor&underkategori=fisk&tillfalle=pask&svarighetsgrad=latt&sortering=kortast-totaltid';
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
  assert.equal(new Set(Object.values(url.RECIPE_SEARCH_PARAMS)).size, 7);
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
  const expectedCategories = [
    ['Förrätter', 'forratter', ['Kalla', 'Varma']],
    ['Huvudrätter', 'huvudratter', ['Kyckling', 'Fisk', 'Nötkött', 'Fläskkött', 'Vegetariskt', 'Pasta']],
    ['Soppor', 'soppor', ['Vegetariska', 'Kyckling', 'Fisk', 'Kött']],
    ['Grytor', 'grytor', ['Kött', 'Fisk', 'Kyckling', 'Vegetariskt']],
    ['Efterrätter', 'efterratter', ['Tårtor', 'Kakor', 'Pajer', 'Småkakor', 'Glass och parfait']],
    ['Grillat', 'grillat', ['Kyckling', 'Nötkött', 'Fläskkött', 'Fisk', 'Grönsaker']],
    ['Buffé', 'buffe', ['Kyckling', 'Ost', 'Korv', 'Frukt', 'Smårätter']],
    ['Bakning', 'bakning', ['Bröd', 'Bullar', 'Muffins', 'Småkakor']],
  ];
  assert.deepEqual(categories.map(({ name, slug, subcategories }) => [name, slug, subcategories]), expectedCategories);
  assert.deepEqual(categories.map(({ id }) => id), expectedCategories.map(([name]) => name));
  assert.deepEqual(occasions.map(({ name, slug }) => [name, slug]), [
    ['Vardagsmiddag', 'vardagsmiddag'], ['Helgmiddag', 'helgmiddag'], ['Frukost', 'frukost'],
    ['Brunch', 'brunch'], ['Födelsedag', 'fodelsedag'], ['Sommarfest', 'sommarfest'],
    ['Buffé', 'buffe'], ['Midsommar', 'midsommar'], ['Påsk', 'pask'], ['Jul', 'jul'], ['Nyår', 'nyar'],
  ]);
  assert.deepEqual(occasions.map(({ id }) => id), occasions.map(({ name }) => name));
});

test('Alla befintliga underkategorier behåller sina uttryckliga URL-identifierare', () => {
  assert.deepEqual(Object.fromEntries(categories.map(({ slug, subcategoryOptions }) => [
    slug, subcategoryOptions.map((option) => option.slug),
  ])), {
    forratter: ['kalla', 'varma'],
    huvudratter: ['kyckling', 'fisk', 'notkott', 'flaskkott', 'vegetariskt', 'pasta'],
    soppor: ['vegetariska', 'kyckling', 'fisk', 'kott'],
    grytor: ['kott', 'fisk', 'kyckling', 'vegetariskt'],
    efterratter: ['tartor', 'kakor', 'pajer', 'smakakor', 'glass-och-parfait'],
    grillat: ['kyckling', 'notkott', 'flaskkott', 'fisk', 'gronsaker'],
    buffe: ['kyckling', 'ost', 'korv', 'frukt', 'smaratter'],
    bakning: ['brod', 'bullar', 'muffins', 'smakakor'],
  });
});

function assertUnambiguousLookup(options) {
  const owners = new Map();
  for (const option of options) {
    for (const value of [option.slug, option.name, ...(option.aliases ?? [])]) {
      const key = value.trim().normalize('NFC');
      assert.ok(!owners.has(key) || owners.get(key) === option, `Tvetydigt URL-värde ${key}`);
      owners.set(key, option);
    }
  }
}

test('Sluggar och normaliserade visningsnamn kolliderar inte inom samma uppslag', () => {
  assertUnambiguousLookup(categories);
  assertUnambiguousLookup(occasions);
  for (const category of categories) assertUnambiguousLookup(category.subcategoryOptions);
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
