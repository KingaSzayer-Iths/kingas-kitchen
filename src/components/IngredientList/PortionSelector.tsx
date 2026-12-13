import { useId, useState } from 'react';
import { getPortionLimits, isValidBaseServings, parsePortions, resolvePortionDraft } from '../../utils/recipePortions';
import styles from './IngredientList.module.css';
import checklist from '../RecipeChecklist/RecipeChecklist.module.css';

type Props = {
  baseServings: number;
  servings: number;
  onChange: (servings: number) => void;
};

export default function PortionSelector({ baseServings, servings, onChange }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const { initial, max } = getPortionLimits(baseServings);
  const inputId = useId();
  const parsed = draft === null ? servings : parsePortions(draft);
  const invalid = draft !== null && draft.trim() !== '' && (parsed === undefined || parsed < 1 || parsed > max);

  function changeServings(value: number) {
    setDraft(null);
    onChange(value);
  }

  return (
    <div className={styles.servingsControl} role="group" aria-labelledby={`${inputId}-label`}>
      <label id={`${inputId}-label`} htmlFor={inputId}>Portioner</label>
      <div className={styles.servingsStepper}>
        <button type="button" className={styles.servingsButton} disabled={servings <= 1}
          aria-label="Minska antal portioner" onClick={() => changeServings(servings - 1)}>−</button>
        <input id={inputId} className={styles.servingsInput} type="text" inputMode="numeric"
          value={draft ?? String(servings)} aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${inputId}-error` : undefined}
          onChange={({ target }) => {
            setDraft(target.value);
            const value = parsePortions(target.value);
            if (value !== undefined && value >= 1 && value <= max) onChange(value);
          }}
          onBlur={() => {
            if (draft !== null) changeServings(resolvePortionDraft(draft, servings, max));
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.currentTarget.blur();
          }}
        />
        <button type="button" className={styles.servingsButton} disabled={servings >= max}
          aria-label="Öka antal portioner" onClick={() => changeServings(servings + 1)}>+</button>
      </div>
      {isValidBaseServings(baseServings) ? (
        <button type="button" className={checklist.reset} onClick={() => changeServings(initial)}>
          Återställ portioner
        </button>
      ) : <p className={styles.portionNote}>Grundportioner saknas. Ingredienserna visas med ursprungsmängder.</p>}
      {invalid && <p id={`${inputId}-error`} className={styles.portionNote}>Ange ett heltal mellan 1 och {max}.</p>}
    </div>
  );
}
