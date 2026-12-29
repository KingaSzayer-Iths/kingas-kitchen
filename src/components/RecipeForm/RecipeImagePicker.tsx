import { useId, useRef } from 'react';
import Button from '../Button/Button';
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
  onImageSelected: () => void;
}

export default function RecipeImagePicker({ draft, imageAlt, canRemove, changed, onRemove, onUndo, onImageSelected }: RecipeImagePickerProps) {
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const chooseButton = useRef<HTMLButtonElement>(null);
  const { image, processing, error, choose } = draft;

  return (
    <div className={styles.picker}>
      <span className={styles.label}>Egen receptbild</span>
      <div className={styles.actions}>
        <input
          ref={fileInput}
          type="file"
          hidden
          accept="image/jpeg,image/png,image/webp,.jpeg,.jpg,.png,.webp"
          onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void choose(file).then(selected => { if (selected) onImageSelected(); });
          }}
        />
        <Button ref={chooseButton} variant="secondary" size="sm" onClick={() => fileInput.current?.click()}
          aria-describedby={`${id}-help ${id}-status${error ? ` ${id}-error` : ''}`}>
          {image || processing ? 'Byt bild' : 'Välj egen bild'}
        </Button>
        {canRemove && <Button variant="secondary" size="sm" onClick={() => { onRemove(); chooseButton.current?.focus(); }}>Ta bort bild</Button>}
        {(changed || processing || error) && (
          <Button variant="secondary" size="sm" onClick={() => { onUndo(); chooseButton.current?.focus(); }}>Ångra bildändring</Button>
        )}
      </div>
      <p className={styles.helpText} id={`${id}-help`}>JPEG, PNG eller WebP. Högst 20 MB och 50 megapixlar.</p>
      <div id={`${id}-status`} role="status" aria-live="polite">
        {processing && <p>Optimerar bilden…</p>}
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
  );
}
