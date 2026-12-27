import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { ImageMagick, MagickFormat, initializeImageMagick } from '@imagemagick/magick-wasm';

await initializeImageMagick(readFileSync(new URL('./node_modules/@imagemagick/magick-wasm/dist/x86/magick.wasm', import.meta.url)));
const directory = new URL('./lossless-fixtures/', import.meta.url);
mkdirSync(directory);
const input = Buffer.concat([Buffer.from('P6\n64 64\n255\n'), Buffer.alloc(64 * 64 * 3, 83)]);
const image = ImageMagick.read(input, item => {
  item.quality = 100;
  item.settings.setDefine(MagickFormat.WebP, 'lossless', true);
  return item.write(MagickFormat.WebP, bytes => Buffer.from(bytes));
});
assert.equal(image.toString('ascii', 12, 16), 'VP8L');
ImageMagick.read(image, MagickFormat.WebP, item => {
  assert.deepEqual([item.width, item.height], [64,64]);
  assert.equal(item.getPixels(pixels => pixels.toByteArray(0,0,64,64,'RGBA').length), 64 * 64 * 4);
});
// Behåll dimensioner och korrekt RIFF-längd men gör VP8L-nyttolasten ofullständig.
const corrupted = Buffer.from(image.subarray(0, 26));
corrupted.writeUInt32LE(corrupted.length - 8, 4);
corrupted.writeUInt32LE(6, 16);
corrupted[25] = 0xff;
assert.throws(() => ImageMagick.read(corrupted, MagickFormat.WebP, () => undefined));
writeFileSync(new URL('valid.bin', directory), image);
writeFileSync(new URL('invalid.bin', directory), corrupted);
writeFileSync(new URL('manifest.json', directory), JSON.stringify({
  valid: { bytes: image.length, sha256: createHash('sha256').update(image).digest('hex') },
  invalid: { bytes: corrupted.length, sha256: createHash('sha256').update(corrupted).digest('hex') },
}, null, 2));
console.log('VP8L valid decode and invalid decoder rejection verified');
