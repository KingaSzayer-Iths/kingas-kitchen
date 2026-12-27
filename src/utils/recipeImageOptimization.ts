export const MAX_ORIGINAL_IMAGE_BYTES = 20_000_000;
export const MAX_ORIGINAL_IMAGE_PIXELS = 50_000_000;
const TARGET_IMAGE_BYTES = 400_000;
const QUALITIES = [0.82, 0.76, 0.7];

type ImageFormat = 'image/jpeg' | 'image/png' | 'image/webp';
type Dimensions = { width: number; height: number };

// Vite laddar den rena, verifierade serverparsern utan att ändra dess TypeScript-källkod.
const { inspectWebp, MAX_IMAGE_BYTES, MAX_IMAGE_SIDE } = import.meta.glob<{
  inspectWebp: (bytes: Uint8Array) => Dimensions;
  MAX_IMAGE_BYTES: number;
  MAX_IMAGE_SIDE: number;
}>('../../supabase/functions/upload-recipe-image/webp.ts', { eager: true })['../../supabase/functions/upload-recipe-image/webp.ts'];

export interface OptimizedRecipeImage extends Dimensions {
  blob: Blob;
  originalSize: number;
}

const formatError = 'Bildformatet stöds inte. Välj JPEG, PNG eller WebP.';
const invalidImage = 'Bilden kunde inte läsas. Välj en annan bild.';
const processingError = 'Bilden kunde inte bearbetas. Välj en annan bild.';

function requireImage(condition: unknown, message = invalidImage): asserts condition {
  if (!condition) throw new Error(message);
}

function checkDimensions({ width, height }: Dimensions) {
  requireImage(Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0);
  requireImage(width * height <= MAX_ORIGINAL_IMAGE_PIXELS, 'Originalbilden får vara högst 50 megapixlar. Välj en mindre bild.');
}

function fourCC(bytes: Uint8Array, offset: number) {
  return String.fromCharCode(...bytes.subarray(offset, offset + 4));
}

// Läs komprimerade bildhuvuden innan webbläsaren får avkoda pixeldata.
function jpegDimensions(bytes: Uint8Array, view: DataView): Dimensions {
  const frameMarkers = [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf];
  let offset = 2;
  while (offset < bytes.length) {
    requireImage(bytes[offset++] === 0xff);
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    requireImage(marker !== undefined && marker !== 0xda && marker !== 0xd9 && offset + 2 <= bytes.length);
    const length = view.getUint16(offset);
    requireImage(length >= 2 && offset + length <= bytes.length);
    if (frameMarkers.includes(marker)) {
      requireImage(length >= 8);
      return { width: view.getUint16(offset + 5), height: view.getUint16(offset + 3) };
    }
    offset += length;
  }
  throw new Error(invalidImage);
}

function pngDimensions(bytes: Uint8Array, view: DataView): Dimensions {
  requireImage(bytes.length >= 33 && view.getUint32(8) === 13 && fourCC(bytes, 12) === 'IHDR');
  const dimensions = { width: view.getUint32(16), height: view.getUint32(20) };
  checkDimensions(dimensions);
  let ended = false;
  for (let offset = 8; offset < bytes.length;) {
    requireImage(offset + 12 <= bytes.length);
    const length = view.getUint32(offset);
    const type = fourCC(bytes, offset + 4);
    const end = offset + length + 12;
    requireImage(end <= bytes.length);
    requireImage(type !== 'acTL', 'Animerade bilder stöds inte. Välj en statisk bild.');
    if (type === 'IEND') {
      requireImage(length === 0 && end === bytes.length);
      ended = true;
    }
    offset = end;
  }
  requireImage(ended);
  return dimensions;
}

// Samma RIFF-avgränsning används både för original och nygenererad WebP.
function* webpChunks(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  requireImage(bytes.length >= 20 && fourCC(bytes, 0) === 'RIFF' && fourCC(bytes, 8) === 'WEBP' &&
    view.getUint32(4, true) === bytes.length - 8);
  for (let offset = 12; offset < bytes.length;) {
    requireImage(offset + 8 <= bytes.length);
    const length = view.getUint32(offset + 4, true);
    const start = offset + 8;
    const end = start + length + length % 2;
    requireImage(end <= bytes.length && (length % 2 === 0 || bytes[end - 1] === 0));
    yield { type: fourCC(bytes, offset), offset, start, length, end };
    offset = end;
  }
}

function webpDimensions(bytes: Uint8Array, view: DataView): Dimensions {
  let canvas: Dimensions | undefined;
  let image: Dimensions | undefined;
  const u24 = (offset: number) => bytes[offset] + bytes[offset + 1] * 256 + bytes[offset + 2] * 65536;
  for (const { type, offset, start, length } of webpChunks(bytes)) {
    if (type === 'VP8X') {
      requireImage(offset === 12 && length === 10 && !canvas);
      requireImage(!(bytes[start] & 2), 'Animerade bilder stöds inte. Välj en statisk bild.');
      canvas = { width: u24(start + 4) + 1, height: u24(start + 7) + 1 };
      checkDimensions(canvas);
    } else if (type === 'ANIM' || type === 'ANMF') {
      throw new Error('Animerade bilder stöds inte. Välj en statisk bild.');
    } else if (type === 'VP8 ') {
      requireImage(!image && length >= 10 && !(bytes[start] & 1) &&
        bytes[start + 3] === 0x9d && bytes[start + 4] === 1 && bytes[start + 5] === 0x2a);
      image = { width: view.getUint16(start + 6, true) & 0x3fff, height: view.getUint16(start + 8, true) & 0x3fff };
      checkDimensions(image);
    } else if (type === 'VP8L') {
      requireImage(!image && length >= 5 && bytes[start] === 0x2f);
      const bits = view.getUint32(start + 1, true);
      requireImage(bits >>> 29 === 0);
      image = { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
      checkDimensions(image);
    }
  }
  requireImage(image && (!canvas || (canvas.width === image.width && canvas.height === image.height)));
  return image;
}

export function inspectOriginalImage(bytes: Uint8Array, declaredType = ''): Dimensions & { format: ImageFormat } {
  requireImage(bytes.length <= MAX_ORIGINAL_IMAGE_BYTES, 'Originalbilden får vara högst 20 MB.');
  requireImage(bytes.length >= 12, invalidImage);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let format: ImageFormat;
  let dimensions: Dimensions;
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    format = 'image/jpeg';
    dimensions = jpegDimensions(bytes, view);
  } else if ([137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value)) {
    format = 'image/png';
    dimensions = pngDimensions(bytes, view);
  } else if (fourCC(bytes, 0) === 'RIFF' && fourCC(bytes, 8) === 'WEBP') {
    format = 'image/webp';
    dimensions = webpDimensions(bytes, view);
  } else {
    throw new Error(formatError);
  }
  requireImage(!declaredType || declaredType === 'application/octet-stream' || declaredType === format, formatError);
  checkDimensions(dimensions);
  return { ...dimensions, format };
}

export function fitImageDimensions(width: number, height: number, maxSide = MAX_IMAGE_SIDE): Dimensions {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

// Anropas endast med nygenererad WebP från en verifierad sRGB-canvas.
export function removeGeneratedIccProfile(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  let profile: { offset: number; end: number } | undefined;
  let extended: { start: number } | undefined;
  let index = 0;
  for (const chunk of webpChunks(bytes)) {
    requireImage(['VP8X', 'ICCP', 'ALPH', 'VP8 ', 'VP8L'].includes(chunk.type), processingError);
    if (chunk.type === 'VP8X') {
      requireImage(index === 0 && chunk.length === 10 && !extended, processingError);
      extended = chunk;
    } else if (chunk.type === 'ICCP') {
      requireImage(index === 1 && extended && !profile && chunk.length > 0, processingError);
      profile = chunk;
    }
    index++;
  }
  const flag = Boolean(extended && bytes[extended.start] & 0x20);
  requireImage(flag === Boolean(profile), processingError);
  if (!profile || !extended) return new Uint8Array(bytes);
  const output = new Uint8Array(bytes.length - (profile.end - profile.offset));
  output.set(bytes.subarray(0, profile.offset));
  output.set(bytes.subarray(profile.end), profile.offset);
  output[extended.start] &= ~0x20;
  new DataView(output.buffer).setUint32(4, output.length - 8, true);
  return output;
}

export async function optimizeRecipeImage(file: File, signal: AbortSignal): Promise<OptimizedRecipeImage> {
  requireImage(file.size <= MAX_ORIGINAL_IMAGE_BYTES, 'Originalbilden får vara högst 20 MB.');
  signal.throwIfAborted();
  const original = inspectOriginalImage(new Uint8Array(await file.arrayBuffer()), file.type);
  signal.throwIfAborted();

  let bitmap: ImageBitmap | undefined;
  let objectUrl: string | undefined;
  const canvas = document.createElement('canvas');
  try {
    let source: CanvasImageSource;
    let width: number;
    let height: number;
    if (typeof createImageBitmap === 'function') {
      bitmap = await createImageBitmap(file, { imageOrientation: 'from-image', colorSpaceConversion: 'default' });
      source = bitmap;
      ({ width, height } = bitmap);
    } else {
      objectUrl = URL.createObjectURL(file);
      const image = new Image();
      image.src = objectUrl;
      await image.decode();
      source = image;
      width = image.naturalWidth;
      height = image.naturalHeight;
    }
    signal.throwIfAborted();
    checkDimensions({ width, height });
    requireImage((width === original.width && height === original.height) ||
      (width === original.height && height === original.width));

    const context = canvas.getContext('2d', { alpha: true, colorSpace: 'srgb' });
    requireImage(context?.getContextAttributes().colorSpace === 'srgb', processingError);
    const maxSide = Math.min(MAX_IMAGE_SIDE, Math.max(width, height));
    // Begränsade försök från samma avkodade original, utan omkomprimering av WebP.
    for (const factor of [1, 0.8, 0.64, 0.512]) {
      const dimensions = fitImageDimensions(width, height, Math.max(1, Math.floor(maxSide * factor)));
      canvas.width = dimensions.width;
      canvas.height = dimensions.height;
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      for (const quality of QUALITIES) {
        signal.throwIfAborted();
        const encoded = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', quality));
        signal.throwIfAborted();
        requireImage(encoded?.type === 'image/webp', 'Webbläsaren kunde inte konvertera bilden till WebP.');
        const output = removeGeneratedIccProfile(new Uint8Array(await encoded.arrayBuffer()));
        signal.throwIfAborted();
        if (output.length > MAX_IMAGE_BYTES || (output.length > TARGET_IMAGE_BYTES && quality !== QUALITIES.at(-1))) continue;
        const verified = inspectWebp(output);
        requireImage(verified.width === dimensions.width && verified.height === dimensions.height, processingError);
        return { ...verified, originalSize: file.size, blob: new Blob([output], { type: 'image/webp' }) };
      }
      if (dimensions.width === 1 && dimensions.height === 1) break;
    }
    throw new Error('Bilden kunde inte optimeras till högst 1 MB. Välj en mindre bild.');
  } finally {
    bitmap?.close();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    canvas.width = canvas.height = 0;
  }
}
