import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';

let server;
let ScrollController;

before(async () => {
  server = await createServer({
    configFile: false, envDir: false, appType: 'custom', logLevel: 'silent',
    server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  ({ ScrollController } = await server.ssrLoadModule('/src/components/PageScroll/PageScroll.tsx'));
});

after(async () => server?.close());

function location(pathname, key, search = '', hash = '') {
  return { pathname, key, search, hash };
}

function setup(t, initial, storage = new Map(), navigation = 'navigate') {
  const win = Object.assign(new EventTarget(), {
    history: { scrollRestoration: 'auto' }, scrollY: 0, scrollCalls: [],
    scrollTo(options) {
      this.scrollCalls.push(options);
      this.scrollY = Math.min(options.top, height);
    },
    setTimeout, clearTimeout,
  });
  let height = 3000;
  let resize;
  const descriptors = new Map();
  for (const [key, value] of Object.entries({
    window: win, document: { body: {} },
    performance: { getEntriesByType: () => [{ type: navigation }] },
    sessionStorage: { getItem: (key) => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    ResizeObserver: class {
      constructor(callback) { resize = callback; }
      observe() {}
      disconnect() { resize = undefined; }
    },
  })) {
    descriptors.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, value });
  }
  const controller = new ScrollController({ location: initial, navigationType: 'POP' });
  controller.componentDidMount();
  t.after(() => {
    controller.componentWillUnmount();
    for (const [key, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });

  return {
    win,
    change(destination, navigationType, clampAfterSnapshot = win.scrollY) {
      const previous = controller.props;
      controller.props = { location: destination, navigationType };
      const snapshot = controller.getSnapshotBeforeUpdate(previous);
      win.scrollY = clampAfterSnapshot;
      controller.componentDidUpdate(previous, undefined, snapshot);
    },
    resizeTo(limit) {
      height = limit;
      resize?.();
    },
  };
}

test('Ny sida och nytt recept börjar överst, historiken återställer varje position', (t) => {
  const catalog = location('/recept', 'catalog');
  const first = location('/recept/carbonara', 'first');
  const second = location('/recept/soppa', 'second');
  const { win, change } = setup(t, catalog);
  assert.equal(win.history.scrollRestoration, 'manual');
  win.scrollY = 1900;
  change(first, 'PUSH', 900);
  assert.equal(win.scrollY, 0);
  win.scrollY = 460;
  change(second, 'PUSH');
  assert.equal(win.scrollY, 0);
  win.scrollY = 740;
  change(first, 'POP');
  assert.equal(win.scrollY, 460);
  change(catalog, 'POP');
  assert.equal(win.scrollY, 1900);
  change(first, 'POP');
  assert.equal(win.scrollY, 460);
  change(second, 'POP');
  assert.equal(win.scrollY, 740);
  assert.ok(win.scrollCalls.every(({ behavior }) => behavior === 'instant'));
});

test('Filter, sortering, söktext och skip-länk kan ändras utan scrollåterställning', (t) => {
  const initial = location('/recept', 'initial');
  const filter = location('/recept', 'filter', '?kategori=bakning');
  const sorted = location('/recept', 'sorted', '?kategori=bakning&sortering=nyast');
  const searched = location('/recept', 'searched', '?q=kaka&kategori=bakning&sortering=nyast');
  const { win, change } = setup(t, initial);
  win.scrollY = 540;
  change(filter, 'PUSH');
  change(sorted, 'PUSH');
  change(searched, 'REPLACE');
  change(location('/recept', 'skip', searched.search, '#main-content'), 'POP');
  assert.equal(win.scrollY, 540);
  assert.deepEqual(win.scrollCalls, []);
});

test('Intern återgångslänk återställer tidigare listposition även utan historikåtergång', (t) => {
  const catalog = location('/recept', 'catalog', '?sida=2&sidstorlek=30');
  const detail = location('/recept/carbonara', 'detail');
  const { win, change } = setup(t, catalog);
  win.scrollY = 1700;
  change(detail, 'PUSH');
  assert.equal(win.scrollY, 0);
  change({ ...catalog, key: 'return', state: { restoreRecipeList: catalog } }, 'PUSH');
  assert.equal(win.scrollY, 1700);
  change(detail, 'PUSH');
  change({ ...catalog, key: 'other', search: '?sida=3', state: { restoreRecipeList: catalog } }, 'PUSH');
  assert.equal(win.scrollY, 0);
});

test('Omladdning återställer samma historikpost när innehållet har vuxit', (t) => {
  const details = location('/recept/carbonara', 'detail');
  const key = JSON.stringify(['detail', '/recept/carbonara', '', '']);
  const storage = new Map([['kingas-kitchen:page-scroll', JSON.stringify([[key, 1900]])]]);
  const { win, change, resizeTo } = setup(t, details, storage, 'reload');
  assert.equal(win.scrollY, 1900);
  change(location('/favoriter', 'favorites'), 'PUSH');
  resizeTo(200);
  change(details, 'POP');
  assert.equal(win.scrollY, 200);
  resizeTo(2500);
  assert.equal(win.scrollY, 1900);
  win.dispatchEvent(new Event('pagehide'));
  assert.equal(new Map(JSON.parse(storage.get('kingas-kitchen:page-scroll'))).get(key), 1900);
});

test('Egen scrollning avbryter väntan på att återställa positionen', (t) => {
  const initial = location('/recept', 'catalog');
  const { win, change, resizeTo } = setup(t, initial);
  win.scrollY = 1000;
  change(location('/kategorier', 'categories'), 'PUSH');
  resizeTo(250);
  change(initial, 'POP');
  assert.equal(win.scrollY, 250);
  win.dispatchEvent(new Event('wheel'));
  win.scrollY = 80;
  resizeTo(1500);
  assert.equal(win.scrollY, 80);
});
