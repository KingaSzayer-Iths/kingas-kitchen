import type { RecipeFetchStatus } from '../../utils/recipeFetchStatus';
import styles from './RecipeFetchNotice.module.css';

type RecipeFetchNoticeProps = {
  status: RecipeFetchStatus;
  onRetry: () => void;
  loadingText?: string;
  heading?: 'h1' | 'h2' | 'h3';
  className?: string;
};

export default function RecipeFetchNotice({
  status, onRetry, loadingText = 'Hämtar recept…', heading: Heading = 'h2', className,
}: RecipeFetchNoticeProps) {
  if (status === 'ready') return null;

  if (status === 'loading' || status === 'refreshing') {
    return (
      <div className={className} role="status">
        <p className={styles.status}>{status === 'loading' ? loadingText : 'Uppdaterar recept…'}</p>
      </div>
    );
  }

  const stale = status === 'stale';
  return (
    <div className={[styles.notice, className].filter(Boolean).join(' ')}>
      <div role="alert">
        <Heading className={styles.title}>
          {stale ? 'Det gick inte att uppdatera recepten' : 'Det gick inte att hämta recepten'}
        </Heading>
        <p className={styles.status}>
          {stale ? 'Senast hämtade receptuppgifter används tills vidare.' : 'Försök igen om en stund.'}
        </p>
      </div>
      <button type="button" className={styles.retry} onClick={onRetry}>Försök igen</button>
    </div>
  );
}
