import { useId, useRef, useState } from 'react';
import { copyShareUrl, sharePublicUrl } from '../../utils/recipeSharing';
import dialogStyles from '../../styles/dialog.module.css';
import styles from './RecipeActions.module.css';

export default function ShareButton({ path, title, label }: { path: string; title: string; label: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const urlRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const [url, setUrl] = useState('');
  const [message, setMessage] = useState('');

  function openShare() {
    setUrl(new URL(path, window.location.origin).href);
    setMessage('');
    dialogRef.current?.showModal();
  }

  async function copyLink() {
    if (await copyShareUrl(url, navigator)) {
      setMessage('Länken är kopierad.');
    } else {
      setMessage('Länken kunde inte kopieras automatiskt. Kopiera den från det markerade fältet.');
      urlRef.current?.focus();
      urlRef.current?.select();
    }
  }

  async function shareLink() {
    setMessage('');
    const result = await sharePublicUrl({ title, url }, navigator);
    if (result === 'failed') setMessage('Delningen kunde inte öppnas. Du kan kopiera länken här.');
  }

  return (
    <>
      <button ref={triggerRef} type="button" className={styles.action} aria-haspopup="dialog" onClick={openShare}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M12 16V3m-4 4 4-4 4 4M5 11H3v10h18V11h-2" />
        </svg>
        {label}
      </button>
      <dialog ref={dialogRef} className={`${styles.dialog} ${dialogStyles.panel}`} aria-labelledby={`${id}-heading`}
        onClose={() => triggerRef.current?.focus()}>
        <h2 id={`${id}-heading`}>{label}</h2>
        <label htmlFor={`${id}-url`}>Länk att dela</label>
        <input ref={urlRef} id={`${id}-url`} className={styles.linkField} type="url" readOnly value={url}
          onFocus={(event) => event.currentTarget.select()} />
        <div className={`${styles.actions} ${dialogStyles.actions}`}>
          <button type="button" className={styles.action} onClick={() => void copyLink()}>Kopiera länk</button>
          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
            <button type="button" className={styles.action} onClick={() => void shareLink()}>Dela via enheten</button>
          )}
          <button type="button" className={styles.action} onClick={() => dialogRef.current?.close()}>Stäng</button>
        </div>
        <p role="status" className={styles.status}>{message}</p>
      </dialog>
    </>
  );
}
