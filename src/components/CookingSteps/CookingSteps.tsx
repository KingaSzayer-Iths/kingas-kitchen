import { useId, useRef, useState } from 'react';
import ChecklistReset from '../RecipeChecklist/ChecklistReset';
import checklist from '../RecipeChecklist/RecipeChecklist.module.css';
import styles from './CookingSteps.module.css';

export default function CookingSteps({ instructions }: { instructions: readonly string[] }) {
  const [checked, setChecked] = useState<Set<number>>(() => new Set());
  const listId = useId();
  const listRef = useRef<HTMLOListElement>(null);

  function toggleStep(index: number) {
    setChecked((previous) => {
      const next = new Set(previous);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  return (
    <>
      <div className={styles.progress}>
        <p role="status">{checked.size} av {instructions.length} steg klara</p>
      </div>
      <ol ref={listRef} className={styles.list} role="list">
        {instructions.map((instruction, index) => {
          const id = `${listId}-${index}`;
          const completed = checked.has(index);
          return (
            <li key={index} className={completed ? checklist.completed : undefined}>
              <label className={styles.card}>
                <span className={styles.control}>
                  <input type="checkbox" className={checklist.checkbox} checked={completed}
                    aria-label={`Steg ${index + 1}`} aria-describedby={id} onChange={() => toggleStep(index)} />
                  <span className={styles.number} aria-hidden="true">{index + 1}</span>
                </span>
                <span id={id} className={`${styles.instruction} ${completed ? checklist.checkedText : ''}`}>{instruction}</span>
              </label>
            </li>
          );
        })}
      </ol>
      <ChecklistReset count={checked.size} items="steg" listRef={listRef} onReset={() => setChecked(new Set())} />
    </>
  );
}
