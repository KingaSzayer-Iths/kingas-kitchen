import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

let server;
let optimization;
let inspectWebp;
let RecipeForm;
const originalFetch = globalThis.fetch;

before(async () => {
  globalThis.fetch = async () => { throw new Error('Nätverksanrop är spärrade i bildtestet.'); };
  server = await createServer({
    configFile: false, envDir: false, server: { middlewareMode: true, ws: false, watch: null },
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('https://image-optimization.supabase.invalid'),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('synthetic-publishable-key'),
    },
    appType: 'custom', optimizeDeps: { noDiscovery: true }, logLevel: 'silent',
  });
  optimization = await server.ssrLoadModule('/src/utils/recipeImageOptimization.ts');
  ({ inspectWebp } = await server.ssrLoadModule('/supabase/functions/upload-recipe-image/webp.ts'));
  ({ default: RecipeForm } = await server.ssrLoadModule('/src/components/RecipeForm/RecipeForm.tsx'));
});

after(async () => {
  try { await server?.close(); } finally { globalThis.fetch = originalFetch; }
});

function jpeg(width, height) {
  const bytes = Buffer.from([255, 216, 255, 192, 0, 8, 8, 0, 0, 0, 0, 1, 255, 217]);
  bytes.writeUInt16BE(height, 7);
  bytes.writeUInt16BE(width, 9);
  return bytes;
}

function png(width, height) {
  const bytes = Buffer.alloc(45);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(bytes);
  bytes.writeUInt32BE(13, 8);
  bytes.write('IHDR', 12);
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  bytes.write('IEND', 37);
  return bytes;
}

function chunk(type, data) {
  const bytes = Buffer.alloc(8 + data.length + data.length % 2);
  bytes.write(type);
  bytes.writeUInt32LE(data.length, 4);
  data.copy(bytes, 8);
  return bytes;
}

function webp(chunks) {
  const bytes = Buffer.concat([Buffer.from('RIFF\0\0\0\0WEBP'), ...chunks]);
  bytes.writeUInt32LE(bytes.length - 8, 4);
  return bytes;
}

function losslessHeader(width, height) {
  const data = Buffer.alloc(5);
  data[0] = 0x2f;
  data.writeUInt32LE((width - 1) | ((height - 1) << 14), 1);
  return chunk('VP8L', data);
}

function extendedHeader(width, height, flags) {
  const data = Buffer.alloc(10);
  data[0] = flags;
  data.writeUIntLE(width - 1, 4, 3);
  data.writeUIntLE(height - 1, 7, 3);
  return chunk('VP8X', data);
}

test('JPEG, PNG och WebP-dimensioner identifieras före avkodning', () => {
  const { inspectOriginalImage } = optimization;
  assert.deepEqual(inspectOriginalImage(jpeg(6000, 4000), 'image/jpeg'), { width: 6000, height: 4000, format: 'image/jpeg' });
  assert.deepEqual(inspectOriginalImage(png(2000, 1200), 'image/png'), { width: 2000, height: 1200, format: 'image/png' });
  assert.deepEqual(inspectOriginalImage(webp([losslessHeader(64, 32)]), ''), { width: 64, height: 32, format: 'image/webp' });
});

test('50 megapixlar är inkluderande och större bildhuvuden nekas', () => {
  const { inspectOriginalImage } = optimization;
  assert.equal(inspectOriginalImage(jpeg(10000, 5000)).width, 10000);
  for (const image of [jpeg(10001, 5000), png(10000, 5001), webp([extendedHeader(10000, 5001, 0), losslessHeader(64, 64)])]) {
    assert.throws(() => inspectOriginalImage(image), /50 megapixlar/);
  }
});

test('Felaktigt filformat, deklarerad MIME och avkortade huvuden avvisas', () => {
  const { inspectOriginalImage } = optimization;
  assert.throws(() => inspectOriginalImage(Buffer.from('not an image')));
  assert.throws(() => inspectOriginalImage(jpeg(64, 64), 'image/png'), /formatet stöds inte/);
  assert.throws(() => inspectOriginalImage(jpeg(64, 64).subarray(0, 11)));
  assert.throws(() => inspectOriginalImage(png(64, 64).subarray(0, 33)));
  assert.throws(() => inspectOriginalImage(webp([losslessHeader(64, 64)]).subarray(0, 22)));
});

test('Animation och motstridiga WebP-dimensioner avvisas', () => {
  const { inspectOriginalImage } = optimization;
  assert.throws(() => inspectOriginalImage(webp([extendedHeader(64, 64, 2), losslessHeader(64, 64)])), /Animerade/);
  assert.throws(() => inspectOriginalImage(webp([extendedHeader(64, 64, 0), losslessHeader(64, 32)])));
});

test('Dimensionsanpassning bevarar proportioner och skalar inte upp', () => {
  const { fitImageDimensions } = optimization;
  assert.deepEqual(fitImageDimensions(6000, 4000), { width: 1600, height: 1067 });
  assert.deepEqual(fitImageDimensions(4000, 6000), { width: 1067, height: 1600 });
  assert.deepEqual(fitImageDimensions(64, 32), { width: 64, height: 32 });
});

test('Nygenererad ICCP tas bort utan att ändra komprimerad bilddata eller alfaflagga', () => {
  const { removeGeneratedIccProfile } = optimization;
  const bitstream = losslessHeader(64, 32);
  const input = webp([extendedHeader(64, 32, 0x30), chunk('ICCP', Buffer.from([1, 2, 3])), bitstream]);
  const original = Buffer.from(input);
  const normalized = removeGeneratedIccProfile(input);
  assert.deepEqual(input, original);
  assert.deepEqual(Buffer.from(normalized), webp([extendedHeader(64, 32, 0x10), bitstream]));
  assert.deepEqual(inspectWebp(normalized), { width: 64, height: 32 });
  assert.deepEqual(removeGeneratedIccProfile(normalized), normalized);
});

test('ICCP med fel placering eller flagga och annan metadata avvisas', () => {
  const { removeGeneratedIccProfile } = optimization;
  const profile = chunk('ICCP', Buffer.from([1, 2, 3]));
  const image = losslessHeader(64, 32);
  assert.throws(() => removeGeneratedIccProfile(webp([extendedHeader(64, 32, 0), profile, image])));
  assert.throws(() => removeGeneratedIccProfile(webp([extendedHeader(64, 32, 0x20), image, profile])));
  assert.throws(() => removeGeneratedIccProfile(webp([extendedHeader(64, 32, 0x20), profile, profile, image])));
  assert.throws(() => removeGeneratedIccProfile(webp([image, chunk('EXIF', Buffer.from([1]))])));
});

test('Storleksgräns och avbrott kontrolleras innan originalfilen läses', async () => {
  const { optimizeRecipeImage } = optimization;
  const file = { size: 20_000_001, arrayBuffer() { assert.fail('Originalfilen ska inte läsas'); } };
  await assert.rejects(optimizeRecipeImage(file, new AbortController().signal), /20 MB/);
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(optimizeRecipeImage({ ...file, size: 100 }, controller.signal), { name: 'AbortError' });
});

test('Befintlig JPEG-fixtur är tillåten och receptformuläret behåller bildadress och alt-text', async () => {
  assert.equal(optimization.inspectOriginalImage(await readFile(new URL('./storage/test.jpg', import.meta.url))).format, 'image/jpeg');
  const markup = renderToStaticMarkup(createElement(RecipeForm, {
    initialData: { id: 'existing-id', imageUrl: '/images/existing.webp', imageAlt: 'Befintlig bild' }, recipes: [],
    sources: { status: 'ready', sources: [] }, onSubmit: async () => [], onDirtyChange() {}, onCancel() {}, onRetrySources() {},
  }));
  assert.match(markup, /value="\/images\/existing.webp"/);
  assert.match(markup, /value="Befintlig bild"/);
  assert.match(markup, /type="file"/);
  assert.match(markup, /Välj egen bild/);
  assert.match(markup, /image\/jpeg,image\/png,image\/webp/);
});
