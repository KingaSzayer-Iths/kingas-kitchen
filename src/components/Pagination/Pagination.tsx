import { getPageNumbers } from '../../utils/pagination';
import styles from './Pagination.module.css';

interface PaginationProps {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  label: string;
}

export default function Pagination({ page, pageCount, onPageChange, label }: PaginationProps) {
  if (pageCount <= 1) return null;

  return (
    <nav className={styles.pagination} aria-label={label}>
      <button type="button" className={styles.button} disabled={page === 1} onClick={() => onPageChange(page - 1)}>
        Föregående
      </button>
      <ul className={styles.pages}>
        {getPageNumbers(page, pageCount).map((number, index) => (
          <li key={number === 'gap' ? `gap-${index}` : number}>
            {number === 'gap' ? (
              <span className={styles.gap} aria-hidden="true">…</span>
            ) : number === page ? (
              <span className={styles.current} aria-current="page"><span className="visually-hidden">Sida </span>{number}</span>
            ) : (
              <button type="button" className={styles.button} aria-label={`Sida ${number}`} onClick={() => onPageChange(number)}>
                {number}
              </button>
            )}
          </li>
        ))}
      </ul>
      <button type="button" className={styles.button} disabled={page === pageCount} onClick={() => onPageChange(page + 1)}>
        Nästa
      </button>
    </nav>
  );
}
