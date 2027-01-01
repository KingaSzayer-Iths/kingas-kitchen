// src/components/ConfirmDialog/ConfirmDialog.tsx
// Modaldialog för radering och osparade ändringar.
import { useEffectEvent, useLayoutEffect, useRef, useId } from 'react';
import { restoreDialogFocus } from './dialogFocus';
import dialogStyles from '../../styles/dialog.module.css';
import styles from './ConfirmDialog.module.css';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  initialFocus?: 'confirm' | 'cancel';
  isLoading?: boolean;
  errorMessage?: string | null;
  onRestoreFallbackFocus?: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = 'Bekräfta',
  cancelLabel = 'Avbryt',
  variant = 'danger',
  initialFocus = variant === 'danger' ? 'cancel' : 'confirm',
  isLoading = false,
  errorMessage = null,
  onRestoreFallbackFocus,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const confirmButtonRef = useRef<HTMLButtonElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const wasLoading = useRef(false);
  const titleId = useId();
  const descId = useId();
  const focusInitialButton = useEffectEvent(() => {
    const button = initialFocus === 'cancel' ? cancelButtonRef.current : confirmButtonRef.current;
    button?.focus();
  });
  const restoreFallbackFocus = useEffectEvent(() => onRestoreFallbackFocus?.());

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;
    const active = dialog.ownerDocument.activeElement;
    const previousFocus = active instanceof HTMLElement ? active : null;
    wasLoading.current = false;
    // showModal gör resten av dokumentet inaktivt medan dialogen är öppen.
    dialog.showModal();
    focusInitialButton();
    return () => {
      dialog.close();
      const focusAfterClose = dialog.ownerDocument.activeElement;
      // Vänta tills React har tagit bort en eventuell raderad receptrad.
      queueMicrotask(() => restoreDialogFocus(dialog, previousFocus, focusAfterClose, () => restoreFallbackFocus()));
    };
  }, [isOpen]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    if (isLoading) panelRef.current?.focus();
    else if (wasLoading.current) confirmButtonRef.current?.focus();
    wasLoading.current = isLoading;
  }, [isOpen, isLoading]);

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      className={styles.backdrop}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={(event) => {
        event.preventDefault();
        if (!isLoading) onCancel();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoading) onCancel();
      }}
    >
      <div
        ref={panelRef}
        className={`${styles.dialog} ${dialogStyles.panel}`}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key !== 'Tab') return;
          if (isLoading) {
            event.preventDefault();
            return;
          }
          const first = cancelButtonRef.current;
          const last = confirmButtonRef.current;
          // Håll även det första och sista tabbstoppet inom dialogen.
          if (event.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === panelRef.current)) {
            event.preventDefault();
            first?.focus();
          }
        }}
      >
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>

        <p id={descId} className={styles.message}>
          {message}
        </p>

        {errorMessage && (
          <p role="alert" className={styles.error}>
            {errorMessage}
          </p>
        )}

        <span role="status" className="visually-hidden">{isLoading ? 'Åtgärden pågår.' : ''}</span>

        <div className={`${styles.actions} ${dialogStyles.actions}`} aria-busy={isLoading}>
          <button
            ref={cancelButtonRef}
            type="button"
            className={styles.cancelButton}
            onClick={onCancel}
            disabled={isLoading}
          >
            {cancelLabel}
          </button>

          <button
            ref={confirmButtonRef}
            type="button"
            className={`${styles.confirmButton} ${variant === 'danger' ? styles.danger : ''}`}
            onClick={onConfirm}
            disabled={isLoading}
          >
            {isLoading ? 'Arbetar...' : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
