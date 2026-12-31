import { useId, useRef, useState, type ReactNode } from 'react';
import Button from '../Button/Button';
import { getTransferImage, hasTransferFiles, readClipboardImage, type RecipeImageInput } from '../../utils/recipeImageInput';
import type { useRecipeImageDraft } from './useRecipeImageDraft';
import styles from './RecipeImagePicker.module.css';

function formatFileSize(bytes: number) {
  const size = bytes >= 1_000_000 ? bytes / 1_000_000 : bytes >= 1_000 ? bytes / 1_000 : bytes;
  const unit = bytes >= 1_000_000 ? 'MB' : bytes >= 1_000 ? 'kB' : 'byte';
  return `${size.toLocaleString('sv-SE', { maximumFractionDigits: unit === 'byte' ? 0 : 1 })} ${unit}`;
}

interface RecipeImagePickerProps {
  draft: ReturnType<typeof useRecipeImageDraft>;
  imageAlt: string;
  canRemove: boolean;
  changed: boolean;
  onRemove: () => void;
  onUndo: () => void;
  onSelectImage: (input: RecipeImageInput, fromClipboard?: boolean) => Promise<void>;
  disabled: boolean;
  existingPreview?: ReactNode;
}

export default function RecipeImagePicker({ draft, imageAlt, canRemove, changed, onRemove, onUndo, onSelectImage, disabled, existingPreview }: RecipeImagePickerProps) {
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const chooseButton = useRef<HTMLButtonElement>(null);
  const [dragging, setDragging] = useState(false);
  const { image, processing, readingClipboard, error } = draft;
  const canReadClipboard = globalThis.isSecureContext && typeof navigator.clipboard?.read === 'function';

  return (
    <div className={styles.imageArea} data-recipe-image-input data-dragging={dragging && !disabled}
        onDragOver={event => {
          event.preventDefault();
          event.dataTransfer.dropEffect = disabled ? 'none' : 'copy';
          setDragging(!disabled && hasTransferFiles(event.dataTransfer));
        }}
        onDragLeave={event => {
          if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false);
        }}
        onDrop={event => {
          event.preventDefault();
          setDragging(false);
          if (!disabled) void onSelectImage(() => getTransferImage(event.dataTransfer));
        }}>
      {existingPreview}
      <div className={styles.picker}>
        <span className={styles.label} id={`${id}-label`}>Egen receptbild</span>
        <div className={styles.dropArea}
          role="group" aria-labelledby={`${id}-label`} aria-describedby={`${id}-help ${id}-input-help`}
          aria-disabled={disabled} tabIndex={disabled ? -1 : 0}>
          <div className={styles.actions}>
            <input
              ref={fileInput}
              type="file"
              hidden
              accept="image/jpeg,image/png,image/webp,.jpeg,.jpg,.png,.webp"
              onChange={event => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                if (file) void onSelectImage(file);
              }}
            />
            <Button ref={chooseButton} variant="secondary" size="sm" onClick={() => fileInput.current?.click()}
              aria-describedby={`${id}-help ${id}-status${error ? ` ${id}-error` : ''}`}>
              {image || processing ? 'Byt bild' : 'Välj egen bild'}
            </Button>
            {canReadClipboard && (
              <Button variant="secondary" size="sm" onClick={() => void onSelectImage(() => readClipboardImage(navigator.clipboard), true)}>
                Klistra in bild
              </Button>
            )}
            {canRemove && <Button variant="secondary" size="sm" onClick={() => { onRemove(); chooseButton.current?.focus(); }}>Ta bort bild</Button>}
            {(changed || processing || error) && (
              <Button variant="secondary" size="sm" onClick={() => { onUndo(); chooseButton.current?.focus(); }}>Ångra bildändring</Button>
            )}
          </div>
          <p className={styles.helpText} id={`${id}-help`}>JPEG, PNG eller WebP. Högst 20 MB och 50 megapixlar.</p>
          <p className={styles.helpText} id={`${id}-input-help`}>Dra och släpp en bild här, klistra in en kopierad bild eller använd filväljaren. Bildadresser klistras in i Bild-URL.</p>
          <p className={styles.dropHint}>Använd Ctrl + V (⌘ + V på Mac) för att klistra in.</p>
        </div>
        <div id={`${id}-status`} role="status" aria-live="polite">
          {processing && <p>{readingClipboard ? 'Läser bild från urklippet…' : 'Optimerar bilden…'}</p>}
          {!processing && image && <p className={styles.success}><span aria-hidden="true">✓ </span>Bilden är optimerad.</p>}
        </div>
        {error && <p className={styles.error} role="alert" id={`${id}-error`}>{error}</p>}
        {image && (
          <div className={styles.preview}>
            <img src={image.previewUrl} alt={imageAlt || 'Förhandsgranskning av vald receptbild'} className={styles.previewImage} />
            <dl className={styles.metadata}>
              <div><dt>Original</dt><dd>{formatFileSize(image.originalSize)}</dd></div>
              <div><dt>Optimerad</dt><dd>{formatFileSize(image.blob.size)}</dd></div>
              <div><dt>Dimensioner</dt><dd>{image.width} × {image.height} px</dd></div>
            </dl>
          </div>
        )}
      </div>
    </div>
  );
}
