import { ImageMagick, MagickImage, MagickFormat, MagickReadSettings, ResourceLimits, initializeImageMagick } from './magick.js';

const bootStart = performance.now();
await initializeImageMagick(await Deno.readFile(new URL('./magick.wasm', import.meta.url)));
ResourceLimits.width = 1600n;
ResourceLimits.height = 1600n;
// ImageMagicks cachegräns är exklusiv. Förkontrollen begränsar fortfarande bilden till 2 560 000 pixlar.
ResourceLimits.area = 2560001n;
ResourceLimits.disk = 0n;
ResourceLimits.memory = 96n * 1024n * 1024n;
ResourceLimits.maxMemoryRequest = 64n * 1024n * 1024n;
// ImageMagick kräver plats för sin interna bildlista; animation blockeras före avkodningen.
ResourceLimits.listLength = 2n;
const bootMs = performance.now() - bootStart;

class Rejected extends Error {}
function requireValid(condition: unknown, code = 'structure'): asserts condition {
    if (!condition) throw new Rejected(code);
}
function inspect(bytes: Uint8Array) {
    requireValid(bytes.length <= 1000000, 'size');
    requireValid(bytes.length >= 20);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const four = (offset: number) => String.fromCharCode(...bytes.subarray(offset, offset + 4));
    const u24 = (offset: number) => bytes[offset] + bytes[offset+1] * 256 + bytes[offset+2] * 65536;
    requireValid(four(0) === 'RIFF' && four(8) === 'WEBP' && view.getUint32(4, true) === bytes.length - 8);
    let canvas: [number, number] | undefined;
    let dimensions: [number, number] | undefined;
    let flags = 0;
    let alpha = false;
    let lossless = false;
    for (let offset = 12; offset < bytes.length;) {
        requireValid(offset + 8 <= bytes.length);
        const type = four(offset);
        const length = view.getUint32(offset + 4, true);
        const start = offset + 8;
        const end = start + length;
        requireValid(end <= bytes.length && end + length % 2 <= bytes.length);
        if (length % 2) requireValid(bytes[end] === 0);
        if (type === 'VP8X') {
            requireValid(offset === 12 && length === 10 && !canvas);
            flags = bytes[start];
            requireValid((flags & 2) === 0, 'animation');
            requireValid((flags & 44) === 0, 'metadata');
            requireValid((flags & 0xc1) === 0 && bytes[start+1] === 0 && bytes[start+2] === 0 && bytes[start+3] === 0);
            canvas = [u24(start + 4) + 1, u24(start + 7) + 1];
            requireValid(canvas.every(value => value <= 1600), 'dimensions');
        } else if (type === 'ANIM' || type === 'ANMF') {
            throw new Rejected('animation');
        } else if (type === 'EXIF' || type === 'XMP ' || type === 'ICCP') {
            throw new Rejected('metadata');
        } else if (type === 'ALPH') {
            requireValid(canvas && (flags & 16) && !alpha && !dimensions && length > 0);
            alpha = true;
        } else if (type === 'VP8 ') {
            requireValid(!dimensions && length >= 10 && (bytes[start] & 1) === 0 && bytes[start+3] === 0x9d && bytes[start+4] === 0x01 && bytes[start+5] === 0x2a);
            dimensions = [view.getUint16(start + 6, true) & 0x3fff, view.getUint16(start + 8, true) & 0x3fff];
        } else if (type === 'VP8L') {
            requireValid(!dimensions && !alpha && length >= 5 && bytes[start] === 0x2f);
            const bits = view.getUint32(start + 1, true);
            requireValid((bits >>> 29) === 0);
            dimensions = [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
            lossless = true;
        } else {
            throw new Rejected('structure');
        }
        offset = end + length % 2;
    }
    requireValid(dimensions && dimensions.every(value => value > 0));
    requireValid(dimensions.every(value => value <= 1600), 'dimensions');
    requireValid(!canvas || (canvas[0] === dimensions[0] && canvas[1] === dimensions[1]));
    requireValid(!canvas || lossless || Boolean(flags & 16) === alpha);
    return dimensions;
}

Deno.serve(async (request: Request) => {
    const start = performance.now();
    let decoded = false;
    let stage = 'structure';
    try {
        const bytes = new Uint8Array(await request.arrayBuffer());
        const expected = inspect(bytes);
        stage = 'decode';
        decoded = true;
        let warningCount = 0;
        const image = MagickImage.create();
        let pixels: Uint8Array;
        let decodeMemory;
        const decodeStart = performance.now();
        try {
            image.onWarning = () => { warningCount++; };
            image.read(bytes, new MagickReadSettings({ format: MagickFormat.WebP }));
            requireValid(image.format === MagickFormat.WebP && image.width === expected[0] && image.height === expected[1] && warningCount === 0, 'decode');
            requireValid(image.profileNames.length === 0, 'metadata');
            pixels = image.getPixels(collection => {
                const result = collection.toByteArray(0,0,image.width,image.height,'RGBA');
                requireValid(result && result.length === image.width * image.height * 4, 'decode');
                return Uint8Array.from(result);
            });
            decodeMemory = Deno.memoryUsage();
            requireValid(warningCount === 0, 'decode');
        } finally { image.dispose(); }
        const decodeMs = performance.now() - decodeStart;
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', pixels));
        const pixelHash = [...digest].map(value => value.toString(16).padStart(2,'0')).join('');
        return Response.json({ code:'ok', decoded, dimensions:expected, pixelHash, bootMs, decodeMs, elapsedMs:performance.now()-start, decodeMemory, memory:Deno.memoryUsage() });
    } catch (error) {
        const code = error instanceof Rejected ? error.message : stage === 'decode' ? 'decode' : 'error';
        return Response.json({code, decoded, bootMs, elapsedMs:performance.now()-start, memory:Deno.memoryUsage(), detail: error instanceof Rejected ? undefined : String(error)}, {status:422});
    }
});
