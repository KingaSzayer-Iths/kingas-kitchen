import { useId, useState } from 'react';
import styles from './RecipeTips.module.css';

export default function RecipeTips({ tips }: { tips?: string }) {
  const [expanded, setExpanded] = useState(true);
  const id = useId();
  if (!tips?.trim()) return null;

  return (
    <section className={styles.container} aria-labelledby={`${id}-heading`}>
      <h2 className={styles.heading} id={`${id}-heading`}>
        <button type="button" className={styles.toggle} aria-expanded={expanded}
          aria-controls={`${id}-content`} onClick={() => setExpanded(value => !value)}>
          <svg aria-hidden="true" focusable="false" className={styles.icon} viewBox="0 0 24 24"
            fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 18h6M10 21h4M8 15c0-2-3-3-3-7a7 7 0 0 1 14 0c0 4-3 5-3 7l-1 1H9z" />
          </svg>
          <span>Tips</span>
          <span className={styles.indicator} aria-hidden="true">{expanded ? '−' : '+'}</span>
        </button>
        <span className={styles.printHeading}>Tips</span>
      </h2>
      <p className={styles.text} id={`${id}-content`} data-expanded={expanded}>{tips}</p>
    </section>
  );
}
