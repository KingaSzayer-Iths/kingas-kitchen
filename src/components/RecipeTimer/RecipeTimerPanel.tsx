import { useRef, useState } from 'react';
import Button from '../Button/Button';
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog';
import { formatTimerTime, MAX_TIMER_MS, timerProgress } from '../../utils/recipeTimerUtils';
import type { useRecipeTimers } from './useRecipeTimers';
import TimerIcon from './TimerIcon';
import styles from './RecipeTimerPanel.module.css';

export default function RecipeTimerPanel({ controller }: { controller: ReturnType<typeof useRecipeTimers> }) {
  const { timers, announcement, addManual, adjust, toggle, reset, remove } = controller;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const newButton = useRef<HTMLButtonElement>(null);
  return (
    <section className={styles.panel} aria-label="Matlagningstimer">
      <span className="visually-hidden" role="status">{announcement}</span>
      {timers.length > 0 && (
        <ul className={styles.list} role="list">
          {timers.map(timer => {
            const isRunning = timer.status === 'running';
            const done = timer.status === 'done';
            const context = timer.label;
            return (
              <li key={timer.id} className={styles.card}>
                <div className={styles.cardHeader}>
                  <span className={styles.timerName}>{context}</span>
                  {done ? <span className={styles.done}><TimerIcon name="check" /> Klar!</span> :
                    timer.status === 'paused' ? <span className={styles.state}>Pausad</span> : null}
                </div>
                <div className={styles.timeRow}>
                  <button type="button" className={styles.adjust} disabled={timer.remainingMs <= 0}
                    aria-label={`Minska tiden med en minut för ${context}`} onClick={() => adjust(timer.id, -1)}>−</button>
                  <span className={styles.time} role="timer" aria-label={`Återstående tid för ${context}`}>
                    {formatTimerTime(timer.remainingMs)}
                  </span>
                  <button type="button" className={styles.adjust} disabled={timer.remainingMs >= MAX_TIMER_MS}
                    aria-label={`Öka tiden med en minut för ${context}`} onClick={() => adjust(timer.id, 1)}>+</button>
                </div>
                <progress className={styles.progress} max={100} value={timerProgress(timer)} aria-label={`Förlopp för ${context}`} />
                <div className={styles.actions} role="group" aria-label={`Kontroller för ${context}`}>
                  <Button size="sm" variant="secondary" className={styles.textAction}
                    aria-label={`Återställ ${context}`} onClick={() => reset(timer.id)}><TimerIcon name="reset" /> Återställ</Button>
                  <Button size="sm" className={styles.action} disabled={!timer.remainingMs}
                    aria-label={`${isRunning ? 'Pausa' : 'Starta'} ${context}`} onClick={() => toggle(timer.id)}>
                    <TimerIcon name={isRunning ? 'pause' : 'play'} /> {isRunning ? 'Pausa' : 'Starta'}
                  </Button>
                  <Button size="sm" variant="secondary" className={styles.textAction}
                    aria-label={`Ta bort ${context}`} onClick={() => setSelectedId(timer.id)}><TimerIcon name="close" /> Ta bort</Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Button ref={newButton} size="sm" variant="secondary" className={styles.newButton} onClick={addManual}>
        <TimerIcon name="timer" /> + Ny timer
      </Button>
      <ConfirmDialog isOpen={selectedId !== null} title="Vill du stänga timern?"
        message="Nedräkningen avslutas och timern tas bort." confirmLabel="Stäng timer" variant="primary"
        initialFocus="cancel" onRestoreFallbackFocus={() => newButton.current?.focus()}
        onCancel={() => setSelectedId(null)} onConfirm={() => {
          if (selectedId !== null) remove(selectedId);
          setSelectedId(null);
        }} />
    </section>
  );
}
