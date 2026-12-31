export type RecipeImageInput = File | (() => File | Promise<File>);

export class RecipeImageInputError extends Error {}

const imageTypes = ['image/png', 'image/webp', 'image/jpeg'];
const noImage = 'Inga bilddata hittades. Kopiera själva bilden eller klistra in bildadressen i Bild-URL.';
const multipleImages = 'Välj en bild i taget.';

export function hasTransferFiles(transfer: DataTransfer) {
  return transfer.files.length > 0 || Array.from(transfer.items).some(item => item.kind === 'file');
}

export function getTransferImage(transfer: DataTransfer): File {
  // Läs filen direkt medan webbläsaren ger åtkomst till överföringen.
  const files = transfer.files.length ? Array.from(transfer.files) :
    Array.from(transfer.items).filter(item => item.kind === 'file').map(item => item.getAsFile());
  if (files.length > 1) throw new RecipeImageInputError(multipleImages);
  if (!files[0]) throw new RecipeImageInputError(noImage);
  return files[0];
}

export function shouldHandleImagePaste(target: EventTarget | null, transfer: DataTransfer) {
  if (!(target instanceof Element)) return false;
  if (target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return false;
  return hasTransferFiles(transfer) || Boolean(target.closest('[data-recipe-image-input]'));
}

export async function readClipboardImage(clipboard: Pick<Clipboard, 'read'>): Promise<File> {
  try {
    const items = await clipboard.read();
    const images = items.filter(item => item.types.some(type => type.startsWith('image/')));
    if (images.length > 1) throw new RecipeImageInputError(multipleImages);
    if (!images.length) throw new RecipeImageInputError(noImage);
    const type = imageTypes.find(candidate => images[0].types.includes(candidate));
    if (!type) throw new RecipeImageInputError('Bildformatet stöds inte. Välj JPEG, PNG eller WebP.');
    const blob = await images[0].getType(type);
    return new File([blob], 'urklipp', { type: blob.type });
  } catch (error) {
    if (error instanceof RecipeImageInputError) throw error;
    if (error instanceof Error && error.name === 'NotAllowedError') {
      throw new RecipeImageInputError('Urklippsåtkomst nekades. Försök igen eller använd filväljaren.');
    }
    throw new RecipeImageInputError('Bilden kunde inte läsas från urklippet. Använd filväljaren.');
  }
}
