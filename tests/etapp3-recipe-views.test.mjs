import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { createServer } from 'vite';

const recipes = [{
  id: 'test-1', slug: 'dillsoppa', title: 'Dillsoppa',
  category: 'Soppor', subcategory: 'Vegetariska', difficulty: 'Lätt',
  description: 'Syntetisk soppa', occasions: [], ingredients: [{ id: 'i1', name: 'Dill' }],
  instructions: ['Rör om.'], servings: 2, totalTimeMinutes: 10, prepTimeMinutes: 4, cookTimeMinutes: 6,
  defaultRating: 3, imageUrl: '/bilder/dill.webp', imageAlt: 'En skål soppa', isFeatured: true,
}];

const ready = { recipes, isLoading: false, isRefreshing: false, hasLoaded: true, error: null };
const loading = { recipes: [], isLoading: true, isRefreshing: false, hasLoaded: false, error: null };
const refreshing = { ...ready, isRefreshing: true };
const initialError = { ...loading, isLoading: false, error: 'INTERN FELTEXT' };
const stale = { ...ready, error: 'INTERN FELTEXT' };
const fixtureKey = Symbol.for('etapp3-recipe-views');
const previousFetch = globalThis.fetch;
const previousWindow = globalThis.window;
let vite;
let storage;
let modules;
let portions;
let sharing;
let buildRecipeCatalogHref;
let returnNavigation;
let requests = 0;

before(async () => {
  globalThis.fetch = async () => {
    requests += 1;
    throw new Error('Nätverksanrop är spärrade i receptvytestet.');
  };
  vite = await createServer({
    configFile: false, envDir: false, appType: 'custom', logLevel: 'silent',
    server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    plugins: [{
      name: 'recipe-view-fixture',
      enforce: 'pre',
      resolveId(source) {
        if (source.endsWith('/RecipeContext')) return '\0recipe-view-fixture';
        if (source.endsWith('/AuthContext')) return '\0recipe-view-auth';
      },
      load(id) {
        if (id === '\0recipe-view-fixture') {
          return 'export function useRecipes() { return globalThis[Symbol.for("etapp3-recipe-views")]; }';
        }
        if (id === '\0recipe-view-auth') {
          return 'export function useAuth() { return { isAdmin: false, isLoading: false }; }';
        }
      },
    }],
  });
  storage = await vite.ssrLoadModule('/src/context/recipeInteractionStorage.ts');
  portions = await vite.ssrLoadModule('/src/utils/recipePortions.ts');
  sharing = await vite.ssrLoadModule('/src/utils/recipeSharing.ts');
  ({ buildRecipeCatalogHref } = await vite.ssrLoadModule('/src/utils/recipeSearchParams.ts'));
  returnNavigation = await vite.ssrLoadModule('/src/utils/recipeReturnNavigation.ts');
  modules = {
    ...(await vite.ssrLoadModule('/src/context/RecipeInteractionContext.tsx')),
    ...(await vite.ssrLoadModule('/src/utils/recipeFetchStatus.ts')),
  };
  for (const [name, path] of Object.entries({
    Card: 'components/RecipeCard/RecipeCard', Image: 'components/RecipeImage/RecipeImage',
    Rating: 'components/Rating/Rating',
    Header: 'components/Header/Header', Featured: 'components/FeaturedCarousel/FeaturedCarousel',
    Recipes: 'pages/Recipes/RecipesPage', Favorites: 'pages/Favorites/FavoritesPage',
    Details: 'pages/RecipeDetails/RecipeDetailsPage',
    Home: 'pages/Home/HomePage', Occasions: 'pages/Occasions/OccasionsPage',
  })) {
    modules[name] = (await vite.ssrLoadModule(`/src/${path}.tsx`)).default;
  }
});

after(async () => {
  try {
    await vite?.close();
    assert.equal(requests, 0);
  } finally {
    globalThis.fetch = previousFetch;
    globalThis.window = previousWindow;
    delete globalThis[fixtureKey];
  }
});

test('Portionsgränser stödjer stora grundportioner och ogiltiga grundvärden', () => {
  assert.deepEqual(portions.getPortionLimits(4), { initial: 4, max: 100 });
  assert.deepEqual(portions.getPortionLimits(120), { initial: 120, max: 120 });
  for (const invalid of [0, -1, 2.5, NaN, Infinity]) {
    assert.deepEqual(portions.getPortionLimits(invalid), { initial: 1, max: 100 });
  }
});

test('Tomt eller ogiltigt portionsutkast behåller senaste värde och heltal begränsas', () => {
  for (const invalid of ['', ' ', '-2', '2,5', '2e3', 'tre']) {
    assert.equal(portions.resolvePortionDraft(invalid, 8, 100), 8);
  }
  assert.equal(portions.resolvePortionDraft('0', 8, 100), 1);
  assert.equal(portions.resolvePortionDraft('121', 8, 120), 120);
});

test('Omräkningen avrundas först vid svensk visning och bevarar noll och saknad mängd', () => {
  const scaled = portions.scaleIngredientAmount(1, 1, 3);
  assert.equal(scaled, 1 / 3);
  assert.equal(portions.formatIngredientAmount(scaled), '0,33');
  assert.equal(portions.formatIngredientAmount(portions.scaleIngredientAmount(0, 7, 3)), '0');
  assert.equal(portions.scaleIngredientAmount(undefined, 7, 3), undefined);
  assert.equal(portions.scaleIngredientAmount(2.5, 7, 0), 2.5);
  assert.equal(portions.formatIngredientAmount(2.5), '2,5');
});

test('Delningslänkar använder offentlig receptväg och den befintliga filterserialiseringen', () => {
  assert.equal(sharing.getRecipeSharePath('soppa med örter'), '/recept/soppa%20med%20%C3%B6rter');
  assert.equal(buildRecipeCatalogHref({
    query: 'örtsås', category: 'Soppor', subcategory: 'Vegetariska', occasion: 'Vardagsmiddag',
    difficulty: 'Lätt', sort: 'nyast', imported_from_url: 'https://privat.invalid',
  }), '/recept?q=%C3%B6rts%C3%A5s&kategori=soppor&underkategori=vegetariska&tillfalle=vardagsmiddag&svarighetsgrad=latt&sortering=nyast');
});

test('Detaljen återger portionskontroll, tryckmetadata, ordnade steg och serveringstips', () => {
  const recipe = { ...recipes[0], servings: 120, instructions: ['Rör om.', 'Servera.'], servingTips: 'Servera med bröd.',
    imported_from_url: 'https://privat.invalid/kalla' };
  const html = render(modules.Details, { path: '/recept/dillsoppa', state: { ...ready, recipes: [recipe] } });
  assert.match(html, /input[^>]*inputMode="numeric"[^>]*value="120"/i);
  assert.match(html, /Förberedelse: 4 min · Tillagning: 6 min · Totaltid: 10 min · Portioner: 120/);
  assert.match(html, /0 av 2 steg klara/);
  assert.match(html, /<ol[^>]*>[\s\S]*aria-label="Steg 1"[\s\S]*Rör om\.[\s\S]*aria-label="Steg 2"[\s\S]*Servera\.[\s\S]*<\/ol>/);
  assert.match(html, /Servera med bröd\./);
  assert.doesNotMatch(html, /privat\.invalid/);
});

test('Tvåsiffriga steg har dekorativt nummer och tillgänglig beskrivning utan separat rubrik', () => {
  const recipe = { ...recipes[0], instructions: Array.from({ length: 20 }, (_, i) => `Instruktion ${i + 1}`) };
  const html = render(modules.Details, { path: '/recept/dillsoppa', state: { ...ready, recipes: [recipe] } });
  const steps = html.match(/<ol\b[^>]*>[\s\S]*?<\/ol>/)?.[0];
  assert.ok(steps);
  assert.doesNotMatch(steps, /<h[1-6]\b/);
  const descriptionId = steps.match(/aria-label="Steg 20" aria-describedby="([^"]+)"/)?.[1];
  assert.ok(descriptionId);
  assert.match(steps, /aria-hidden="true">20<\/span>/);
  assert.ok(steps.includes(`id="${descriptionId}"`));
  assert.match(steps, />Instruktion 20<\/span>/);
});

test('Hela tillagningskortet är en label med exakt en checkbox och instruktion som beskrivning', () => {
  const instructions = ['Rör om.', 'Servera.'];
  const recipe = { ...recipes[0], instructions };
  const html = render(modules.Details, { path: '/recept/dillsoppa', state: { ...ready, recipes: [recipe] } });
  const steps = html.match(/<ol\b[^>]*>[\s\S]*?<\/ol>/)?.[0] ?? '';
  const cards = Array.from(steps.matchAll(/<li\b[^>]*>\s*<label\b[^>]*>([\s\S]*?)<\/label>\s*<\/li>/g), ([, content]) => content);
  assert.equal(cards.length, instructions.length);
  cards.forEach((card, index) => {
    assert.equal((card.match(/<input\b[^>]*type="checkbox"[^>]*>/g) ?? []).length, 1);
    const descriptionId = card.match(new RegExp(`aria-label="Steg ${index + 1}" aria-describedby="([^"]+)"`))?.[1];
    assert.ok(descriptionId);
    assert.ok(card.includes(`id="${descriptionId}"`));
    assert.ok(card.endsWith(`${instructions[index]}</span>`));
    assert.doesNotMatch(card, /<button\b|<a\b|<label\b|tabindex=/i);
  });
  assert.match(html, /0 av 2 steg klara/);
});

test('Detaljen använder samma kryssrutestil för ingredienser och steg', () => {
  const html = render(modules.Details, { path: '/recept/dillsoppa' });
  const checkboxes = html.match(/<input\b[^>]*type="checkbox"[^>]*>/g) ?? [];
  assert.equal(checkboxes.length, 2);
  const classes = checkboxes.map(input => input.match(/class="([^"]+)"/)?.[1]);
  assert.ok(classes[0]);
  assert.equal(classes[0], classes[1]);
  assert.match(html, /0 av 1 steg klara/);
  assert.doesNotMatch(html, /Avmarkera alla bockade (ingredienser|steg)/);
});

test('Timersektionen har ett centrerat tomlägeskommando och separata timerknappar för relevanta tider', () => {
  const instruction = 'Grädda 25–30 minuter, låt vila 30 sekunder och koka i 5 minuter.';
  const recipe = { ...recipes[0], instructions: [instruction] };
  const html = render(modules.Details, { path: '/recept/dillsoppa', state: { ...ready, recipes: [recipe] } });
  assert.match(html, /<section[^>]*aria-label="Matlagningstimer"/);
  assert.doesNotMatch(html, />Matlagningstimer<|Inga aktiva timers/);
  assert.equal((html.match(/\+ Ny timer/g) ?? []).length, 1);
  const steps = html.match(/<ol\b[^>]*>[\s\S]*?<\/ol>/)?.[0] ?? '';
  const label = steps.match(/<label\b[^>]*>[\s\S]*?<\/label>/)?.[0] ?? '';
  assert.ok(label.includes(instruction));
  assert.doesNotMatch(label, /<button/);
  assert.match(steps, /Starta timer: 25 min/);
  assert.match(steps, /Starta timer: 5 min/);
  assert.doesNotMatch(steps, /Starta timer: 30 sek/);
  assert.equal((steps.match(/type="checkbox"/g) ?? []).length, 1);
});

test('Receptutskriften markeras i detaljen och behåller den ordinarie logotypen i sidhuvudet', () => {
  const header = render(modules.Header, { props: { searchResetKey: 0 } });
  const detail = render(modules.Details, { path: '/recept/dillsoppa' });
  assert.match(header, /id="site-header"[\s\S]*👩‍🍳[\s\S]*Kingas Kitchen[\s\S]*Digital receptbok/);
  assert.match(detail, /<article\b[^>]*data-print-recipe/);
  assert.doesNotMatch(render(modules.Details, { path: '/recept/saknas' }), /data-print-recipe/);
});

test('Automatisk kopiering återger lyckat resultat eller aviserar manuell reservväg', async () => {
  const url = 'https://kok.invalid/recept/dillsoppa';
  assert.equal(await sharing.copyShareUrl(url, { clipboard: { writeText: async value => assert.equal(value, url) } }), true);
  assert.equal(await sharing.copyShareUrl(url, {}), false);
  assert.equal(await sharing.copyShareUrl(url, { clipboard: { writeText: async () => { throw Error('Spärrad'); } } }), false);
});

test('Systemdelning skiljer avbrott från fel', async () => {
  const data = { title: 'Soppa', url: 'https://kok.invalid/recept/dillsoppa' };
  assert.equal(await sharing.sharePublicUrl(data, { share: async passed => assert.deepEqual(passed, data) }), 'shared');
  assert.equal(await sharing.sharePublicUrl(data, { share: async () => { throw new DOMException('Avbruten', 'AbortError'); } }), 'cancelled');
  assert.equal(await sharing.sharePublicUrl(data, { share: async () => { throw new Error('Spärrad'); } }), 'failed');
});

function render(View, { state = ready, path = '/', data = {}, props = {}, routerState } = {}) {
  globalThis[fixtureKey] = {
    ...state,
    getRecipeBySlug: slug => state.recipes.find(recipe => recipe.slug === slug),
    refreshRecipes: () => assert.fail('Frivillig omhämtning får inte ske vid rendering.'),
  };
  globalThis.window = {
    localStorage: {
      getItem: key => data[key] ?? null,
      setItem: () => assert.fail('Lagring får inte skrivas om vid rendering.'),
    },
  };
  const view = createElement(View, props);
  const routes = createElement(Routes, null,
    createElement(Route, { path: '/recept/:slug', element: view }),
    createElement(Route, { path: '*', element: view }),
  );
  return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [routerState === undefined ? path : { pathname: path, state: routerState }] },
    createElement(modules.RecipeInteractionProvider, null, routes),
  ));
}

const completeCatalogSearch = '?q=dill&kategori=soppor&underkategori=gronsakssoppor&tillfalle=vardagsmiddag&svarighetsgrad=latt&sortering=nyast&tagg=vegetarian&tagg=oven&sida=2&sidstorlek=30';

test('Tillbaka-länken bevarar hela katalogens URL och ursprungliga historiknyckel', () => {
  const location = { pathname: '/recept', search: completeCatalogSearch, hash: '', key: 'catalog-2' };
  const state = returnNavigation.createRecipeReturnState(location);
  const target = returnNavigation.getRecipeReturnTarget(state);
  assert.equal(target.to, '/recept' + completeCatalogSearch);
  assert.equal(target.label, 'Tillbaka till receptlistan');
  assert.deepEqual(target.previous, location);
  const html = render(modules.Details, { path: '/recept/dillsoppa', routerState: state });
  const link = html.match(/<a\b[^>]*>[^<]*<span aria-hidden="true">←<\/span> Tillbaka till receptlistan<\/a>/)?.[0];
  assert.ok(link);
  assert.ok(link.includes(`href="${target.to.replaceAll('&', '&amp;')}"`));
});

test('Återgång från favoriter, startsida, kategori, sökförslag och direktbesök har rätt destination', () => {
  const get = (pathname, search = '', query) => returnNavigation.getRecipeReturnTarget(
    returnNavigation.createRecipeReturnState({ pathname, search, hash: '', key: 'source' }, query),
  );
  assert.equal(get('/favoriter').to, '/favoriter');
  assert.equal(get('/favoriter').label, 'Tillbaka till favoriter');
  for (const path of ['/', '/kategorier', '/tillfallen', '/admin']) assert.equal(get(path).to, '/recept');
  assert.equal(get('/recept', '?kategori=soppor').to, '/recept?kategori=soppor');
  assert.equal(get('/', '', '  Dill  ').to, '/recept?q=Dill');
  assert.equal(get('/favoriter', '', 'dill').to, '/recept?q=dill');
  assert.equal(get('/recept', completeCatalogSearch, 'annan sökning').to, '/recept' + completeCatalogSearch);
  assert.equal(returnNavigation.getRecipeReturnTarget(undefined).to, '/recept');
  const favorites = render(modules.Details, { path: '/recept/dillsoppa', routerState: returnNavigation.createRecipeReturnState({ pathname: '/favoriter', search: '', hash: '', key: 'fav' }) });
  assert.match(favorites, /href="\/favoriter"[^>]*><span aria-hidden="true">←<\/span> Tillbaka till favoriter/);
  assert.match(render(modules.Details, { path: '/recept/dillsoppa' }), /href="\/recept"[^>]*><span aria-hidden="true">←<\/span> Tillbaka till receptlistan/);
});

test('Ogiltiga eller externa återgångsmål avvisas och historik används bara vid verifierad föregående adress', () => {
  for (const pathname of ['https://external.invalid', '//external.invalid', '/recept/annat', '/admin', '/\\external.invalid']) {
    assert.equal(returnNavigation.getRecipeReturnTarget({ recipeReturn: { pathname, search: '', hash: '', key: 'x' } }).to, '/recept');
  }
  const target = returnNavigation.getRecipeReturnTarget(returnNavigation.createRecipeReturnState({ pathname: '/recept', search: '?sida=2', hash: '', key: 'list' }));
  const browser = url => ({ location: { origin: 'https://kok.invalid' }, navigation: { currentEntry: { index: 1 }, entries: () => [{ index: 0, url }] } });
  assert.equal(returnNavigation.canReturnThroughHistory(target, browser('https://kok.invalid/recept?sida=2')), true);
  assert.equal(returnNavigation.canReturnThroughHistory(target, browser('https://kok.invalid/recept?sida=3')), false);
  assert.equal(returnNavigation.canReturnThroughHistory(target, browser('https://external.invalid/recept?sida=2')), false);
  assert.equal(returnNavigation.canReturnThroughHistory(target, { location: { origin: 'https://kok.invalid' } }), false);
  assert.equal(returnNavigation.canReturnThroughHistory(returnNavigation.getRecipeReturnTarget(undefined), browser('https://kok.invalid/recept')), false);
});

function getRadio(html, star) {
  return html.match(/<input\b[^>]*type="radio"[^>]*>/g)
    ?.find(input => input.includes(`aria-label="${star} av 5 stjärnor"`)) ?? '';
}

test('Publika tagglänkar följer registret och receptkortet begränsas till tre', () => {
  const recipe = { ...recipes[0], tagIds: ['winter', 'oven', 'quick-and-easy', 'vegetarian'] };
  const card = render(modules.Card, { props: { recipe } });
  const detail = render(modules.Details, { path: '/recept/dillsoppa', state: { ...ready, recipes: [recipe] } });
  const linkedTags = html => Array.from(html.matchAll(/href="\/recept\?tagg=([^"]+)"/g), ([, id]) => id);
  assert.deepEqual(linkedTags(card), ['vegetarian', 'quick-and-easy', 'oven']);
  assert.deepEqual(linkedTags(detail), ['vegetarian', 'quick-and-easy', 'oven', 'winter']);
  assert.ok(card.indexOf('</a>') < card.indexOf('aria-label="Recepttaggar"'));
  assert.doesNotMatch(render(modules.Card, { props: { recipe: recipes[0] } }), /aria-label="Recepttaggar"/);
  assert.doesNotMatch(render(modules.Details, { path: '/recept/dillsoppa', state: { ...ready, recipes: [{ ...recipe, tagIds: [] }] } }), /aria-label="Recepttaggar"/);
});

test('Katalogens taggfilter visar valda taggar även när sektionen är stängd', () => {
  const recipe = { ...recipes[0], tagIds: ['vegetarian', 'oven'] };
  const state = { ...ready, recipes: [recipe] };
  const html = render(modules.Recipes, { path: '/recept?tagg=oven&tagg=vegetarian', state });
  assert.match(html, /Taggar \(2 valda\)/);
  assert.match(html, /<details[^>]*><summary/);
  assert.equal((html.match(/<input\b[^>]*type="checkbox"/g) ?? []).length, 21);
  const checked = (html.match(/<input\b[^>]*type="checkbox"[^>]*>/g) ?? []).filter(input => input.includes('checked=""'));
  assert.equal(checked.length, 2);
  assert.ok(checked[0].includes('value="vegetarian"'));
  assert.ok(checked[1].includes('value="oven"'));
  const tagSection = html.match(/<details[^>]*>.*?<\/details>/s)?.[0] ?? '';
  assert.match(tagSection, /<button type="button"[^>]*>Stäng taggar<svg[^>]*aria-hidden="true"[^>]*>/);
  assert.ok(tagSection.lastIndexOf('</fieldset>') < tagSection.indexOf('Stäng taggar'));
  assert.match(html, /Återställ alla filter/);
  const empty = render(modules.Recipes, { path: '/recept?tagg=winter', state });
  assert.match(empty, /Inga recept matchade din sökning/);
});

const paginationRows = Array.from({ length: 200 }, (_, index) => ({
  ...recipes[0],
  id: `page-test-${index + 1}`,
  slug: `page-test-${index + 1}`,
  title: `Test ${String(index + 1).padStart(3, '0')}`,
  tagIds: index % 2 === 0 ? ['oven'] : [],
  createdAt: new Date(Date.UTC(2026, 0, index + 1)).toISOString(),
}));

function catalogRecipeLinks(html) {
  return Array.from(html.matchAll(/href="\/recept\/page-test-(\d+)"/g), ([, id]) => Number(id));
}

test('Katalogen visar endast aktuell sida och två synkroniserade sidkontroller', () => {
  const state = { ...ready, recipes: paginationRows };
  const html = render(modules.Recipes, { path: '/recept?sida=2', state });
  assert.deepEqual(catalogRecipeLinks(html), Array.from({ length: 15 }, (_, index) => index + 16));
  assert.match(html, /Visar <strong>16–30<\/strong> av 200 recept/);
  assert.equal((html.match(/aria-current="page"><span class="visually-hidden">Sida <\/span>2<\/span>/g) ?? []).length, 2);
  assert.match(html, /aria-label="Receptsidor överst"/);
  assert.match(html, /aria-label="Receptsidor nederst"/);
  assert.match(html, /Recept per sida/);
  assert.match(html, /<option value="15" selected="">15<\/option>/);
  const last = render(modules.Recipes, { path: '/recept?sida=999&sidstorlek=60', state });
  assert.equal(catalogRecipeLinks(last).length, 20);
  assert.match(last, /Visar <strong>181–200<\/strong> av 200 recept/);
  assert.equal((last.match(/aria-current="page"><span class="visually-hidden">Sida <\/span>4<\/span>/g) ?? []).length, 2);
  assert.equal((last.match(/disabled="">Nästa<\/button>/g) ?? []).length, 2);
});

test('Filtrering och sortering sker på hela samlingen före sidindelningen', () => {
  const state = { ...ready, recipes: paginationRows };
  const html = render(modules.Recipes, { path: '/recept?tagg=oven&sortering=nyast&sida=2&sidstorlek=30', state });
  assert.deepEqual(catalogRecipeLinks(html), Array.from({ length: 30 }, (_, index) => 139 - index * 2));
  assert.match(html, /Visar <strong>31–60<\/strong> av 100 recept \(200 totalt\)/);
  assert.match(html, /<option value="30" selected="">30<\/option>/);
});

test('Alla visar det filtrerade urvalet, tomma resultat och en enda sida döljer navigationen', () => {
  const state = { ...ready, recipes: paginationRows };
  const all = render(modules.Recipes, { path: '/recept?tagg=oven&sidstorlek=alla&sida=4', state });
  assert.equal(catalogRecipeLinks(all).length, 100);
  assert.match(all, /Visar <strong>1–100<\/strong> av 100 recept/);
  assert.match(all, /<option value="alla" selected="">Alla<\/option>/);
  assert.doesNotMatch(all, /Receptsidor överst|Receptsidor nederst/);
  const empty = render(modules.Recipes, { path: '/recept?tagg=winter&sida=3&sidstorlek=30', state });
  assert.match(empty, /Visar <strong>0<\/strong> av 0 recept/);
  assert.match(empty, /Inga recept matchade din sökning/);
  assert.equal(catalogRecipeLinks(empty).length, 0);
  assert.match(empty, /<option value="30" selected="">30<\/option>/);
  assert.match(empty, /Återställ alla filter/);
  assert.doesNotMatch(empty, /Receptsidor överst|Receptsidor nederst/);
  const single = render(modules.Recipes, { path: '/recept?sida=2', state: { ...ready, recipes: paginationRows.slice(0, 15) } });
  assert.doesNotMatch(single, /Receptsidor överst|Receptsidor nederst/);
  assert.match(single, /Visar <strong>1–15<\/strong> av 15 recept/);
  const emptyCollection = render(modules.Recipes, { path: '/recept?sida=3&sidstorlek=60', state: { ...ready, recipes: [] } });
  assert.match(emptyCollection, /Visar <strong>0<\/strong> av 0 recept/);
  assert.match(emptyCollection, /Inga recept ännu/);
  assert.doesNotMatch(emptyCollection, /Receptsidor överst|Receptsidor nederst/);
  const pending = render(modules.Recipes, { path: '/recept?sida=3&sidstorlek=60', state: loading });
  assert.doesNotMatch(pending, /Visar|Inga recept|Receptsidor överst|Receptsidor nederst/);
  assert.match(pending, /<option value="60" selected="">60<\/option>/);
});

test('Startsidan behåller sitt tillfällesurval när tillfällesöversikten visar tretton val', () => {
  const home = render(modules.Home);
  const overview = render(modules.Occasions, { state: { ...ready, recipes: [] } });
  const linkedOccasions = (html) => Array.from(html.matchAll(/href="\/recept\?tillfalle=([^"]+)"/g), ([, slug]) => slug);
  assert.deepEqual(linkedOccasions(home), ['vardagsmiddag', 'helgmiddag', 'frukost', 'brunch']);
  assert.deepEqual(linkedOccasions(overview), [
    'frukost', 'brunch', 'fika', 'vardagsmiddag', 'helgmiddag', 'romantisk-middag', 'buffe',
    'fodelsedag', 'fest', 'pask', 'midsommar', 'jul', 'nyar',
  ]);
  assert.equal((overview.match(/<img\b/g) ?? []).length, 11);
  assert.equal((overview.match(/>Kingas Kitchen<\/span>/g) ?? []).length, 2);
});

test('Receptdetaljer visar en enda Fest-länk när båda sparvärdena finns', () => {
  const recipe = { ...recipes[0], occasions: ['Sommarfest', 'Fika', 'Fest'] };
  const html = render(modules.Details, { path: '/recept/dillsoppa', state: { ...ready, recipes: [recipe] } });
  assert.equal((html.match(/href="\/recept\?tillfalle=fest"[^>]*>Fest<\/a>/g) ?? []).length, 1);
  assert.match(html, /href="\/recept\?tillfalle=fika"[^>]*>Fika<\/a>/);
  assert.doesNotMatch(html, /Sommarfest/);
});

test('Favoriter valideras, dubbletter tas bort och befintliga ID-format bevaras', () => {
  assert.deepEqual(storage.parseFavorites('["test-1","test-1",""," ","äldre-id","__proto__",4,null,{}]'),
    ['test-1', 'äldre-id', '__proto__']);
});

test('Saknade, trasiga och felstrukturerade favoritvärden ger en tom lista', () => {
  for (const value of [null, 'null', '[', '{}', 'true', '"favorit"']) {
    assert.deepEqual(storage.parseFavorites(value), []);
  }
});

test('Betyg hålls inom 1–5 och giltiga poster bevaras i en blandad lagring', () => {
  const parsed = storage.parseRatings('{"one":1,"two":2,"three":3,"four":4,"five":5,"zero":0,"high":6,"float":4.5,"str":"4","negative":-1,"empty":null,"":2," ":3,"__proto__":4,"constructor":5}');
  assert.deepEqual(Object.fromEntries(parsed),
    JSON.parse('{"one":1,"two":2,"three":3,"four":4,"five":5,"__proto__":4,"constructor":5}'));
});

test('Saknade, trasiga och felstrukturerade betygsvärden ger en tom uppsättning', () => {
  for (const value of [null, 'null', '{', '[1,2]', '0', '"betyg"']) {
    assert.equal(storage.parseRatings(value).size, 0);
  }
});

test('Spärrad lagringsåtkomst och misslyckade skrivningar hanteras utan kastade fel', () => {
  globalThis.window = { get localStorage() { throw new Error('Spärrad lagring'); } };
  assert.equal(storage.readStoredInteraction(storage.FAVORITES_STORAGE_KEY), undefined);
  assert.equal(storage.writeStoredInteraction(storage.RATINGS_STORAGE_KEY, '{}'), false);
  globalThis.window = { localStorage: {
    getItem: () => '["test-1"]',
    setItem() { throw new Error('Lagringen är full'); },
  } };
  assert.equal(storage.writeStoredInteraction(storage.FAVORITES_STORAGE_KEY, '[]'), false);
  assert.equal(storage.readStoredInteraction(storage.FAVORITES_STORAGE_KEY), '["test-1"]');
});

test('Receptkort har en namngiven länk som omfattar titel och dekorativ bild men inga knappar', () => {
  const html = render(modules.Card, { props: { recipe: recipes[0] } });
  const links = html.match(/<a [\s\S]+?<\/a>/g);
  assert.equal(links?.length, 1);
  const [link] = links;
  const titleId = link.match(/aria-labelledby="([^"]+)"/)?.[1];
  assert.ok(titleId);
  assert.match(link, /href="\/recept\/dillsoppa"/);
  assert.match(link, /<img[^>]*alt=""[^>]*loading="lazy"/);
  assert.ok(link.includes(`id="${titleId}"`));
  assert.match(link, />Dillsoppa<\/h2>/);
  assert.doesNotMatch(link, /<button/);
  assert.match(html, /aria-pressed="false"/);
  assert.equal(html.match(/aria-label="[1-5] av 5 stjärnor"/g)?.length, 5);
  assert.equal(link.includes('type="radio"'), false);
});

test('Saknad bild renderar en ändlig reservvy utan bildanrop och med tillgänglig alternativtext', () => {
  const html = render(modules.Image, { props: { src: '', alt: 'En skål soppa', fallbackText: 'Dillsoppa' } });
  assert.match(html, /role="img" aria-label="En skål soppa"/);
  assert.doesNotMatch(html, /<img|src=/);
});

test('Valfri lokal reservbild visas med egen alternativtext när bildadress saknas', () => {
  const html = render(modules.Image, { props: {
    src: '', alt: 'En skål soppa',
    fallbackSrc: '/images/recipes/recipe-placeholder.png',
    fallbackAlt: 'Reservbild – receptbilden kunde inte laddas',
  } });
  assert.match(html, /src="\/images\/recipes\/recipe-placeholder\.png"/);
  assert.match(html, /alt="Reservbild – receptbilden kunde inte laddas"/);
});

test('Mobilens sökförslag tillhör den styrda navigationsytan och desktop behåller overlay-läget', () => {
  const html = render(modules.Header, { props: { searchResetKey: 0 } });
  assert.match(html, /aria-expanded="false" aria-controls="primary-navigation"/);
  const nav = html.match(/<nav id="primary-navigation"[^>]*>[\s\S]*?<\/nav>/)?.[0];
  assert.ok(nav);
  assert.match(nav, /<form[^>]*aria-label="Sök recept i mobilmenyn"[^>]*data-popup-layout="inline"/);
  assert.match(html, /<form[^>]*aria-label="Sök recept i sidhuvudet"/);
  assert.equal((html.match(/data-popup-layout="inline"/g) ?? []).length, 1);
});

test('Header och Favoriter räknar samma tillgängliga recept utan dubbletter eller saknade ID:n', () => {
  const data = { [storage.FAVORITES_STORAGE_KEY]: '["test-1","test-1","saknas"]' };
  assert.match(render(modules.Header, { data }), /aria-label="1 sparade favoriter"/);
  assert.match(render(modules.Favorites, { data }), /Här är dina 1 sparade favoritrecept/);
  assert.doesNotMatch(render(modules.Header, { data, state: initialError }), /sparade favoriter/);
  assert.match(render(modules.Favorites, { data, state: stale }), /Dillsoppa/);
});

test('Ogiltiga lagrade betyg faller tillbaka på receptets standardbetyg', () => {
  const invalid = { [storage.RATINGS_STORAGE_KEY]: '{"test-1":4.5}' };
  const valid = { [storage.RATINGS_STORAGE_KEY]: '{"test-1":5}' };
  assert.match(getRadio(render(modules.Card, { data: invalid, props: { recipe: recipes[0] } }), 3), /checked=""/);
  assert.match(getRadio(render(modules.Card, { data: valid, props: { recipe: recipes[0] } }), 5), /checked=""/);
});

test('Betygsgruppen har receptets namn och endast det valda radiovalet som tabbstopp', () => {
  const data = { [storage.RATINGS_STORAGE_KEY]: '{"test-1":2}' };
  const html = render(modules.Card, { data, props: { recipe: recipes[0] } });
  assert.match(html, /role="radiogroup" aria-label="Betyg för Dillsoppa"/);
  assert.match(getRadio(html, 2), /tabindex="0"/i);
  assert.match(getRadio(html, 2), /checked=""/);
  for (const star of [1, 3, 4, 5]) {
    assert.match(getRadio(html, star), /tabindex="-1"/i);
    assert.doesNotMatch(getRadio(html, star), /checked=""/);
  }
  assert.match(html, />2\/5<\/span>/);
});

test('Radiogruppen börjar vid standardbetyget eller stjärna ett när inget betyg finns', () => {
  const defaultRating = render(modules.Card, { props: { recipe: recipes[0] } });
  assert.match(getRadio(defaultRating, 3), /tabindex="0"/i);
  assert.match(getRadio(defaultRating, 3), /checked=""/);
  const withoutRating = render(modules.Rating, { props: { recipeId: 'utan', recipeTitle: 'Utan betyg' } });
  assert.match(getRadio(withoutRating, 1), /tabindex="0"/i);
  assert.doesNotMatch(withoutRating, /checked=""/);
});

test('Flera instanser för samma recept har egna radiogrupper', () => {
  const recipe = recipes[0];
  const html = render(() => createElement('div', null,
    createElement(modules.Card, { recipe }), createElement(modules.Card, { recipe }),
  ));
  const radios = html.match(/<input\b[^>]*type="radio"[^>]*>/g) ?? [];
  assert.equal(radios.length, 10);
  const names = radios.map(input => input.match(/\bname="([^"]+)"/)?.[1]);
  assert.ok(names.every(Boolean));
  assert.deepEqual(names.slice(0, 5), Array(5).fill(names[0]));
  assert.deepEqual(names.slice(5), Array(5).fill(names[5]));
  assert.notEqual(names[0], names[5]);
});

test('Hämtningsstatus skiljer mellan uppstart, omhämtning, framgång och båda typerna av fel', () => {
  for (const [state, expected] of [[loading, 'loading'], [refreshing, 'refreshing'], [ready, 'ready'],
    [initialError, 'error'], [stale, 'stale']]) {
    assert.equal(modules.getRecipeFetchStatus(state), expected);
  }
});

test('Katalogen håller isär initial laddning, tom samling och tomt filtrerat urval', () => {
  assert.match(render(modules.Recipes, { state: loading }), /Hämtar recept/);
  assert.doesNotMatch(render(modules.Recipes, { state: loading }), /Inga recept|Visar/);
  assert.match(render(modules.Recipes, { state: { ...ready, recipes: [] } }), /Inga recept ännu/);
  assert.match(render(modules.Recipes, { path: '/recept?q=peppar' }), /Inga recept matchade din sökning/);
});

test('En tom favoritvy visas först när recepthämtningen har lyckats', () => {
  assert.doesNotMatch(render(modules.Favorites, { state: loading }), /Inga tillgängliga favoritrecept/);
  assert.doesNotMatch(render(modules.Favorites, { state: initialError }), /Inga tillgängliga favoritrecept/);
  assert.match(render(modules.Favorites), /Inga tillgängliga favoritrecept/);
});

test('Publika listor behåller tidigare kort vid uppdatering och visar säkra feltexter med återförsök', () => {
  for (const View of [modules.Recipes, modules.Favorites, modules.Featured]) {
    const data = { [storage.FAVORITES_STORAGE_KEY]: '["test-1"]' };
    const updating = render(View, { state: refreshing, data });
    assert.match(updating, /Uppdaterar recept/);
    assert.match(updating, /Dillsoppa/);
    const error = render(View, { state: stale, data });
    assert.match(error, /Försök igen/);
    assert.match(error, /Dillsoppa/);
    assert.doesNotMatch(error, /INTERN FELTEXT/);
    const firstError = render(View, { state: initialError, data });
    assert.match(firstError, /Det gick inte att hämta recepten/);
    assert.doesNotMatch(firstError, /INTERN FELTEXT|Dillsoppa/);
  }
});

test('Detaljsidan skiljer en saknad slug från pågående eller misslyckad hämtning', () => {
  const path = '/recept/saknas';
  for (const state of [loading, refreshing, initialError, stale]) {
    const html = render(modules.Details, { path, state });
    assert.doesNotMatch(html, /Receptet kunde inte hittas|INTERN FELTEXT/);
    assert.match(html, /<h1/);
  }
  assert.match(render(modules.Details, { path }), /<h1>Receptet kunde inte hittas<\/h1>/);
  assert.match(render(modules.Details, { path }), /href="\/recept"/);
  const existing = render(modules.Details, { path: '/recept/dillsoppa', state: stale });
  assert.match(existing, /<h1[^>]*>Dillsoppa<\/h1>/);
  assert.match(existing, /alt="En skål soppa"[^>]*loading="eager"/);
});
