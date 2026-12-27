export const MAX_IMAGE_BYTES = 1_000_000;
export const MAX_IMAGE_SIDE = 1_600;

export type ImageRejection = 'size' | 'structure' | 'dimensions' | 'animation' | 'metadata' | 'decode';

export class ImageValidationError extends Error {
  constructor(readonly code: ImageRejection) {
    super(code);
  }
}

function requireValid(condition: unknown, code: ImageRejection = 'structure'): asserts condition {
  if (!condition) throw new ImageValidationError(code);
}

export interface ImageDimensions {
  width: number;
  height: number;
}

// Kontrollera RIFF-strukturen och dimensionerna innan avkodaren får filen.
export function inspectWebp(bytes: Uint8Array): ImageDimensions {
  requireValid(bytes.length <= MAX_IMAGE_BYTES, 'size');
  requireValid(bytes.length >= 20);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const four = (offset: number) => String.fromCharCode(...bytes.subarray(offset, offset + 4));
  const u24 = (offset: number) => bytes[offset] + bytes[offset + 1] * 256 + bytes[offset + 2] * 65536;
  requireValid(four(0) === 'RIFF' && four(8) === 'WEBP' && view.getUint32(4, true) === bytes.length - 8);

  let canvas: ImageDimensions | undefined;
  let dimensions: ImageDimensions | undefined;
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
      requireValid((flags & 0xc1) === 0 && bytes[start + 1] === 0 && bytes[start + 2] === 0 && bytes[start + 3] === 0);
      canvas = { width: u24(start + 4) + 1, height: u24(start + 7) + 1 };
      requireValid(canvas.width <= MAX_IMAGE_SIDE && canvas.height <= MAX_IMAGE_SIDE, 'dimensions');
    } else if (type === 'ANIM' || type === 'ANMF') {
      throw new ImageValidationError('animation');
    } else if (type === 'EXIF' || type === 'XMP ' || type === 'ICCP') {
      throw new ImageValidationError('metadata');
    } else if (type === 'ALPH') {
      requireValid(canvas && (flags & 16) && !alpha && !dimensions && length > 0);
      alpha = true;
    } else if (type === 'VP8 ') {
      requireValid(!dimensions && length >= 10 && (bytes[start] & 1) === 0 && bytes[start + 3] === 0x9d && bytes[start + 4] === 0x01 && bytes[start + 5] === 0x2a);
      dimensions = { width: view.getUint16(start + 6, true) & 0x3fff, height: view.getUint16(start + 8, true) & 0x3fff };
    } else if (type === 'VP8L') {
      requireValid(!dimensions && !alpha && length >= 5 && bytes[start] === 0x2f);
      const bits = view.getUint32(start + 1, true);
      requireValid((bits >>> 29) === 0);
      dimensions = { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
      lossless = true;
    } else {
      throw new ImageValidationError('structure');
    }
    offset = end + length % 2;
  }

  requireValid(dimensions && dimensions.width > 0 && dimensions.height > 0);
  requireValid(dimensions.width <= MAX_IMAGE_SIDE && dimensions.height <= MAX_IMAGE_SIDE, 'dimensions');
  requireValid(!canvas || (canvas.width === dimensions.width && canvas.height === dimensions.height));
  requireValid(!canvas || lossless || Boolean(flags & 16) === alpha);
  return dimensions;
}
