import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { ImageMagick, MagickColors, MagickFormat, initializeImageMagick } from '@imagemagick/magick-wasm';

await initializeImageMagick(readFileSync(new URL('./node_modules/@imagemagick/magick-wasm/dist/x86/magick.wasm', import.meta.url)));
const directory = new URL('./fixtures/', import.meta.url);
mkdirSync(directory, { recursive:true });
const cases = [];
const rgba = image => image.getPixels(pixels => Buffer.from(pixels.toByteArray(0, 0, image.width, image.height, 'RGBA')));
const rgbaHash = image => createHash('sha256').update(rgba(image)).digest('hex');
function encode(width, height, quality, noise = 0, format = MagickFormat.WebP) {
    const header = Buffer.from(`P6\n${width} ${height}\n255\n`);
    const pixels = Buffer.alloc(width * height * 3);
    let seed = 123456789;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            const i = (y * width + x) * 3;
            for (let c = 0; c < 3; c++) {
                const pattern = (x * (c + 1) / 8 + y / 6 + 30 * Math.sin(x / 23) * Math.cos(y / 17)) & 255;
                pixels[i + c] = Math.round(pattern * (1 - noise) + ((seed >>> (c * 8)) & 255) * noise);
            }
        }
    }
    return ImageMagick.read(Buffer.concat([header, pixels]), image => {
        image.quality = quality;
        return image.write(format, data => Buffer.from(data));
    });
}
function chunk(name, data) {
    const header = Buffer.alloc(8); header.write(name); header.writeUInt32LE(data.length, 4);
    return Buffer.concat([header, data, Buffer.alloc(data.length % 2)]);
}
function riff(parts) {
    const inner = Buffer.concat([Buffer.from('WEBP'), ...parts]);
    const header = Buffer.alloc(8); header.write('RIFF'); header.writeUInt32LE(inner.length, 4);
    return Buffer.concat([header, inner]);
}
function vp8x(width, height, flags) {
    const bytes = Buffer.alloc(10); bytes[0] = flags; bytes.writeUIntLE(width - 1, 4, 3); bytes.writeUIntLE(height - 1, 7, 3);
    return chunk('VP8X', bytes);
}
function frame(webp, width, height) {
    const header = Buffer.alloc(16); header.writeUIntLE(width - 1, 6, 3); header.writeUIntLE(height - 1, 9, 3); header.writeUIntLE(100, 12, 3);
    return chunk('ANMF', Buffer.concat([header, webp.subarray(12)]));
}
function add(name, bytes, expected, decoded = false, dimensions, profiles = [], frameCount = 1) {
    let pixelHash;
    if (decoded) {
        ImageMagick.readCollection(bytes, MagickFormat.WebP, images => {
            assert.equal(images.length, frameCount, name);
            for (const image of images) {
                assert.deepEqual([image.width, image.height], dimensions, name);
                assert.equal(rgba(image).length, dimensions[0] * dimensions[1] * 4, name);
            }
            for (const profile of profiles) assert.ok(images[0].profileNames.some(value => value.toLowerCase() === profile), `${name}: missing ${profile}`);
            pixelHash = rgbaHash(images[0]);
        });
    }
    writeFileSync(new URL(name + '.bin', directory), bytes);
    cases.push({ name, expected, bytes: bytes.length, decoded, dimensions, frameCount, profiles, pixelHash, sha256: createHash('sha256').update(bytes).digest('hex') });
    console.log(name, bytes.length, expected, decoded ? 'host-decode-ok' : '');
}

const small = encode(32, 32, 82);
const medium = encode(1200, 900, 82, 0.24);
const max = encode(1600, 1600, 82, 0.16);
let nearLimit;
let lowerNoise = 0, upperNoise = 1;
for (let attempt = 0; attempt < 8; attempt++) {
    const noise = (lowerNoise + upperNoise) / 2;
    const candidate = encode(1600, 1600, 82, noise);
    console.log('fixture-search', noise, candidate.length);
    if (candidate.length <= 1000000 && (!nearLimit || candidate.length > nearLimit.length)) nearLimit = candidate;
    if (candidate.length <= 1000000) lowerNoise = noise; else upperNoise = noise;
    if (nearLimit?.length > 900000) break;
}
assert.ok(nearLimit && nearLimit.length > 700000, 'Near-limit real fixture missing');
const overLimit = encode(1600, 1600, 95, 1);
assert.ok(overLimit.length > 1000000, 'Oversized real fixture missing');
add('small', small, 'ok', true, [32,32]);
add('representative', medium, 'ok', true, [1200,900]);
add('max_dimensions', max, 'ok', true, [1600,1600]);
add('near_limit', nearLimit, 'ok', true, [1600,1600]);
add('over_limit', overLimit, 'size', true, [1600,1600]);
add('over_width', encode(1601, 32, 82), 'dimensions', true, [1601,32]);
add('over_height', encode(32, 1601, 82), 'dimensions', true, [32,1601]);
const alpha = ImageMagick.read(MagickColors.Transparent, 64, 64, image => { image.quality = 82; return image.write(MagickFormat.WebP, data => Buffer.from(data)); });
add('alpha', alpha, 'ok', true, [64,64]);
// Bygg validerbara metadata- och animationsfixturer från faktiskt kodade bildramar.
assert.equal(small.toString('ascii', 12, 16), 'VP8 ');
const exif = Buffer.from('49492a0008000000010012010300010000000100000000000000', 'hex');
const xmp = Buffer.from('<?xpacket begin=""?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/" dc:description="synthetic-test"/></rdf:RDF></x:xmpmeta><?xpacket end="w"?>');
add('exif', riff([vp8x(32,32,8), small.subarray(12), chunk('EXIF', exif)]), 'metadata', true, [32,32], ['exif']);
add('xmp', riff([vp8x(32,32,4), small.subarray(12), chunk('XMP ', xmp)]), 'metadata', true, [32,32], ['xmp']);
add('animation', riff([vp8x(32,32,2), chunk('ANIM', Buffer.alloc(6)), frame(small,32,32), frame(encode(32,32,82,0.3),32,32)]), 'animation', true, [32,32], [], 2);
add('text', Buffer.from('This is synthetic text, not an image.'), 'structure');
add('jpeg', encode(32,32,82,0,MagickFormat.Jpeg), 'structure');
add('png', encode(32,32,82,0,MagickFormat.Png), 'structure');
add('truncated', small.subarray(0, small.length - 5), 'structure');
add('trailing_bytes', Buffer.concat([small, Buffer.from('extra')]), 'structure');
add('dimension_mismatch', riff([vp8x(31,32,0), small.subarray(12)]), 'structure');
const corrupt = Buffer.from(small);
corrupt.fill(0xff, 30); // Bevara RIFF och ramhuvudet men förstöra bildens komprimerade data.
add('corrupt_payload', corrupt, 'decode');
const wrongRiff = Buffer.from(small); wrongRiff.writeUInt32LE(4294967295,4);
add('wrong_riff_length', wrongRiff, 'structure');
writeFileSync(new URL('manifest.json', directory), JSON.stringify(cases, null, 2));
