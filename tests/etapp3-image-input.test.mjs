import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getTransferImage, hasTransferFiles, readClipboardImage } from '../src/utils/recipeImageInput.ts';

const file = new File(['synthetic'], 'test.png', { type: 'image/png' });
const item = (types, getType) => ({ types, getType });
const clipboard = (...items) => ({ read: async () => items });
const transfer = (files = [], items = []) => ({ files, items });

test('Filöverföring använder samma File som filväljaren', () => {
  assert.equal(getTransferImage(transfer([file])), file);
  assert.equal(hasTransferFiles(transfer([file])), true);
  const fallback = transfer([], [{ kind: 'file', getAsFile: () => file }]);
  assert.equal(getTransferImage(fallback), file);
  assert.equal(hasTransferFiles(fallback), true);
});

test('Enbart bildadress och flera filer avvisas', () => {
  const text = transfer([], [{ kind: 'string', type: 'text/uri-list' }]);
  assert.equal(hasTransferFiles(text), false);
  assert.throws(() => getTransferImage(text), /Bild-URL/);
  assert.throws(() => getTransferImage(transfer([file, file])), /en bild i taget/);
});

test('Urklippet läser bilddata och ignorerar alternativa textrepresentationer', async () => {
  const blob = new Blob(['synthetic'], { type: 'image/png' });
  const result = await readClipboardImage(clipboard(item(['text/html', 'image/jpeg', 'image/png'], async type => {
    assert.equal(type, 'image/png');
    return blob;
  })));
  assert.equal(result.type, 'image/png');
  assert.equal(await result.text(), 'synthetic');
});

test('Urklipp utan bilddata, flera bilder och inkompatibla format avvisas', async () => {
  const mustNotRead = () => assert.fail('Ingen representation får läsas');
  await assert.rejects(readClipboardImage(clipboard(item(['text/plain'], mustNotRead))), /Bild-URL/);
  await assert.rejects(readClipboardImage(clipboard(item(['image/gif'], mustNotRead))), /Bildformatet/);
  await assert.rejects(readClipboardImage(clipboard(item(['image/png'], mustNotRead), item(['image/png'], mustNotRead))), /en bild i taget/);
});

test('Behörighetsfel och interna urklippsfel får svenska meddelanden', async () => {
  await assert.rejects(readClipboardImage({ read: async () => { throw new DOMException('private', 'NotAllowedError'); } }), /Urklippsåtkomst nekades/);
  await assert.rejects(readClipboardImage({ read: async () => { throw new Error('private'); } }), /kunde inte läsas/);
});
