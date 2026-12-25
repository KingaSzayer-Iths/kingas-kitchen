// src/components/RecipeImportPanel/RecipeImportPanel.tsx
// Formulärkomponent för att importera receptinformation från en extern webbadress (URL)
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import Button from '../Button/Button';
import { importRecipeFromUrl } from '../../services/recipeImporter';
import type { RecipeTagId } from '../../data/tags';
import type { ImportedRecipeDraft } from '../../utils/recipeImportParser';
import styles from './RecipeImportPanel.module.css';

interface RecipeImportPanelProps {
  onImported: (draft: ImportedRecipeDraft, missingFields: string[], suggestedTagIds: RecipeTagId[]) => void;
  onCancel: () => void;
}

export default function RecipeImportPanel({ onImported, onCancel }: RecipeImportPanelProps) {
  const [url, setUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [wasCancelled, setWasCancelled] = useState(false);
  const currentRequest = useRef<AbortController | null>(null);
  const urlInput = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => () => {
    // Ignorera svaret även om tjänsten hinner svara efter avmonteringen.
    currentRequest.current?.abort();
    currentRequest.current = null;
  }, []);

  useLayoutEffect(() => {
    if (errorMessage || wasCancelled) urlInput.current?.focus();
  }, [errorMessage, wasCancelled]);

  function cancelImport() {
    currentRequest.current?.abort();
    currentRequest.current = null;
    setIsLoading(false);
    setWasCancelled(true);
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (currentRequest.current) return;

    const request = new AbortController();
    currentRequest.current = request;
    setErrorMessage(null);
    setWasCancelled(false);
    setIsLoading(true);

    try {
      const result = await importRecipeFromUrl(url, request.signal);
      if (currentRequest.current !== request) return;
      if (!result.ok) {
        if (result.cancelled) setWasCancelled(true);
        else setErrorMessage(result.message);
        return;
      }
      onImported(result.draft, result.missingFields, result.suggestedTagIds);
    } catch {
      if (currentRequest.current === request) {
        setErrorMessage('Ett oväntat fel uppstod vid importen. Försök igen.');
      }
    } finally {
      if (currentRequest.current === request) {
        currentRequest.current = null;
        setIsLoading(false);
      }
    }
  };

  return (
    <section className={styles.panel} aria-labelledby="import-heading">
      <div className={styles.header}>
        <h2 id="import-heading" className={styles.title}>
          Importera recept via länk
        </h2>
        <p className={styles.subtitle}>
          Klistra in länken till ett recept för att hämta ingredienser, tider och steg som ett
          utkast att utgå ifrån.
        </p>
      </div>

      {/* Påminnelse om upphovsrätt och manuell granskning */}
      <div className={styles.infoNote}>
        <span className={styles.infoIcon} aria-hidden="true">
          💡
        </span>
        <p className={styles.infoText}>
          Importerat innehåll används som arbetsmaterial och sparas aldrig automatiskt. Granska och
          skriv om texter med egna ord samt byt ut bilden till en egen bild innan publicering för att
          respektera upphovsrätten.
        </p>
      </div>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={styles.fieldGroup}>
          <label htmlFor="import-recipe-url" className={styles.label}>
            Webbadress (URL) till recept <span className={styles.required}>*</span>
          </label>

          <div className={styles.inputRow}>
            <input
              id="import-recipe-url"
              ref={urlInput}
              type="url"
              className={styles.input}
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="https://exempel.se/recept/kramig-pasta"
              disabled={isLoading}
              aria-describedby={errorMessage ? 'import-url-help import-url-error' : 'import-url-help'}
              aria-invalid={Boolean(errorMessage)}
              required
            />

            <Button type="submit" variant="primary" disabled={isLoading}>
              {isLoading ? 'Hämtar recept...' : 'Hämta recept'}
            </Button>
          </div>

          <p id="import-url-help" className={styles.helpText}>
            Stöder webbplatser med strukturerad receptdata (Schema.org/Recipe).
          </p>
        </div>

        {/* Laddningsindikator */}
        {isLoading && (
          <div className={styles.loadingBox} role="status" aria-live="polite">
            <span className={styles.spinner} aria-hidden="true" />
            <span>Hämtar och tolkar receptinformation från länken...</span>
          </div>
        )}

        {/* Tydligt felmeddelande */}
        {errorMessage && (
          <div id="import-url-error" className={styles.errorBox} role="alert">
            <span aria-hidden="true">⚠️</span>
            <span>{errorMessage}</span>
          </div>
        )}
        {wasCancelled && <p role="status">Hämtningen avbröts.</p>}

        <div className={styles.actions}>
          <Button type="button" variant="secondary" onClick={isLoading ? cancelImport : onCancel}>
            {isLoading ? 'Avbryt hämtning' : 'Avbryt'}
          </Button>
        </div>
      </form>
    </section>
  );
}
