import type { ImageDimensions } from './webp.ts';
import { ImageValidationError, MAX_IMAGE_SIDE } from './webp.ts';

// Den verifierade WASM-binären och dess JS-modul genereras lokalt från den låsta npm-versionen.
type MagickModule = typeof import('./vendor/magick.js');
let decoder: Promise<MagickModule> | undefined;

function loadDecoder(): Promise<MagickModule> {
  decoder ??= (async () => {
    const magick = await import('./vendor/magick.js');
    await magick.initializeImageMagick(await Deno.readFile(new URL('./vendor/magick.wasm', import.meta.url)));
    const limits = magick.ResourceLimits;
    limits.width = BigInt(MAX_IMAGE_SIDE);
    limits.height = BigInt(MAX_IMAGE_SIDE);
    // ImageMagicks exklusiva gränser kräver en extra enhet; förkontrollen är strikt.
    limits.area = BigInt(MAX_IMAGE_SIDE * MAX_IMAGE_SIDE + 1);
    limits.listLength = 2n;
    limits.disk = 0n;
    limits.memory = 96n * 1024n * 1024n;
    limits.maxMemoryRequest = 64n * 1024n * 1024n;
    return magick;
  })();
  return decoder;
}

export async function decodeWebp(bytes: Uint8Array, expected: ImageDimensions): Promise<void> {
  // Initiera inte WASM förrän behörighet, storlek och struktur har godkänts.
  const { MagickImage, MagickReadSettings, MagickFormat } = await loadDecoder();
  const image = MagickImage.create();
  let warning = false;
  try {
    image.onWarning = () => { warning = true; };
    image.read(bytes, new MagickReadSettings({ format: MagickFormat.WebP }));
    if (warning || image.format !== MagickFormat.WebP || image.width !== expected.width || image.height !== expected.height) {
      throw new ImageValidationError('decode');
    }
    if (image.profileNames.length !== 0) throw new ImageValidationError('metadata');

    // Läs ut samtliga pixlar för att verifiera hela bildströmmen utan omkomprimering.
    image.getPixels(collection => {
      const pixels = collection.toByteArray(0, 0, image.width, image.height, 'RGBA');
      if (!pixels || pixels.length !== image.width * image.height * 4) throw new ImageValidationError('decode');
    });
    if (warning) throw new ImageValidationError('decode');
  } catch (error) {
    if (error instanceof ImageValidationError) throw error;
    throw new ImageValidationError('decode');
  } finally {
    image.dispose();
  }
}
