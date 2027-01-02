import { useId, useRef, useState } from 'react';
import ChecklistReset from '../RecipeChecklist/ChecklistReset';
import Button from '../Button/Button';
import TimerIcon from '../RecipeTimer/TimerIcon';
import { formatTimerDuration, getInstructionTimerSuggestions } from '../../utils/recipeTimerUtils';
import checklist from '../RecipeChecklist/RecipeChecklist.module.css';
import styles from './CookingSteps.module.css';

export default function CookingSteps({ instructions, onStartTimer }: {
  instructions: readonly string[];
  onStartTimer: (source: string, label: string, seconds: number) => void;
}) {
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
          const durations = getInstructionTimerSuggestions(instruction);
          return (
            <li key={index} className={[completed ? styles.completed : '', durations.length ? styles.timedCard : ''].filter(Boolean).join(' ') || undefined}>
              <label className={styles.card}>
                <span className={styles.control}>
                  <input type="checkbox" className={checklist.checkbox} checked={completed}
                    aria-label={`Steg ${index + 1}`} aria-describedby={completed ? undefined : id} onChange={() => toggleStep(index)} />
                  <span className={styles.number} aria-hidden="true">{index + 1}</span>
                </span>
                {completed && <span className={styles.completedLabel} aria-hidden="true">Steg {index + 1}</span>}
                <span id={id} className={styles.instruction}>{instruction}</span>
              </label>
              {durations.length > 0 && (
                <div className={styles.timerActions}>
                  {durations.map((duration, durationIndex) => {
                    const time = formatTimerDuration(duration.seconds);
                    const label = `Steg ${index + 1}${durations.length > 1 ? ` (${durationIndex + 1})` : ''} · ${time}`;
                    return <Button key={duration.offset} variant="secondary" size="sm" className={styles.timerButton}
                      aria-label={`Starta timer: ${time}, steg ${index + 1}${durations.length > 1 ? `, tid ${durationIndex + 1}` : ''}`}
                      onClick={() => onStartTimer(`${index}:${duration.offset}:${duration.seconds}`, label, duration.seconds)}>
                      <TimerIcon name="timer" /> Starta timer: {time}
                    </Button>;
                  })}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <ChecklistReset count={checked.size} items="steg" listRef={listRef} onReset={() => setChecked(new Set())} />
    </>
  );
}
