import type { RefObject } from 'react';
import styles from './RecipeChecklist.module.css';

type Props = {
  count: number;
  items: 'ingredienser' | 'steg';
  listRef: RefObject<HTMLUListElement | HTMLOListElement | null>;
  onReset: () => void;
};

export default function ChecklistReset({ count, items, listRef, onReset }: Props) {
  if (count === 0) return null;

  return (
    <button type="button" className={styles.reset} onClick={(event) => {
      // Återför fokus till listan innan återställningsknappen försvinner.
      if (event.currentTarget === document.activeElement) {
        listRef.current?.querySelector<HTMLInputElement>('input[type="checkbox"]')?.focus();
      }
      onReset();
    }}>
      Avmarkera alla bockade {items} ({count} st)
    </button>
  );
}
