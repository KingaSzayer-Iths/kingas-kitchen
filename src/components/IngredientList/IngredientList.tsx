// src/components/IngredientList/IngredientList.tsx
// Interaktiv ingredienschecklista med portionsomräkning och tillgängliga kryssrutor
import { useState, useId } from 'react';
import type { Ingredient } from '../../types/recipe';
import styles from './IngredientList.module.css';

interface IngredientListProps {
  ingredients: Ingredient[];
  baseServings: number;
}

// Hjälpfunktion för att snyggt formatera omräknade ingrediensmängder
function formatAmount(amount?: number): string {
  if (amount === undefined) return '';

  // Runda av till max 2 decimaler och ta bort onödiga nollor
  const rounded = Math.round(amount * 100) / 100;

  // Vanliga bråkdelar
  if (rounded === 0.5) return '½';
  if (rounded === 0.25) return '¼';
  if (rounded === 0.75) return '¾';
  if (rounded === 1.5) return '1 ½';
  if (rounded === 2.5) return '2 ½';

  return rounded.toString().replace('.', ',');
}

export default function IngredientList({ ingredients, baseServings }: IngredientListProps) {
  const [servings, setServings] = useState(baseServings);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const listId = useId();

  // Ändra portioner (minst 1, max 24)
  const handleDecreaseServings = () => {
    setServings((prev) => Math.max(1, prev - 1));
  };

  const handleIncreaseServings = () => {
    setServings((prev) => Math.min(24, prev + 1));
  };

  // Bocka av/på ingrediens
  const toggleIngredient = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleResetChecked = () => {
    setCheckedIds(new Set());
  };

  return (
    <section className={styles.container} aria-labelledby="ingredients-heading">
      <div className={styles.header}>
        <h2 id="ingredients-heading" className={styles.title}>
          Ingredienser
        </h2>

        {/* Portionsväljare med matematisk omräkning */}
        <div
          className={styles.servingsControl}
          role="group"
          aria-label="Justera antal portioner"
        >
          <button
            type="button"
            className={styles.servingsButton}
            onClick={handleDecreaseServings}
            disabled={servings <= 1}
            aria-label="Minska antal portioner"
            title="Minska portioner"
          >
            −
          </button>

          <span className={styles.servingsText} aria-live="polite">
            {servings} {servings === 1 ? 'portion' : 'portioner'}
          </span>

          <button
            type="button"
            className={styles.servingsButton}
            onClick={handleIncreaseServings}
            disabled={servings >= 24}
            aria-label="Öka antal portioner"
            title="Öka portioner"
          >
            +
          </button>
        </div>
      </div>

      {/* Checklista med ingredienser */}
      <ul className={styles.list} id={listId}>
        {ingredients.map((ing) => {
          const isChecked = checkedIds.has(ing.id);
          const inputId = `ing-check-${ing.id}`;

          // Skala mängden matematiskt: (originalMängd * nuvarandePortioner) / basPortioner
          const scaledAmount =
            ing.amount !== undefined ? (ing.amount * servings) / baseServings : undefined;

          return (
            <li key={ing.id} className={styles.item} onClick={() => toggleIngredient(ing.id)}>
              <input
                id={inputId}
                type="checkbox"
                checked={isChecked}
                onChange={() => toggleIngredient(ing.id)}
                onClick={(e) => e.stopPropagation()}
                className={styles.checkbox}
                aria-describedby={`amount-${ing.id}`}
              />

              <label
                htmlFor={inputId}
                className={`${styles.label} ${isChecked ? styles.checkedLabel : ''}`}
                onClick={(e) => e.preventDefault()}
              >
                <span className={styles.name}>{ing.name}</span>

                {scaledAmount !== undefined && (
                  <span id={`amount-${ing.id}`} className={styles.amount}>
                    {formatAmount(scaledAmount)} {ing.unit || ''}
                  </span>
                )}
              </label>
            </li>
          );
        })}
      </ul>

      {checkedIds.size > 0 && (
        <button
          type="button"
          className={styles.resetCheckboxes}
          onClick={handleResetChecked}
        >
          Avmarkera alla bockade ingredienser ({checkedIds.size} st)
        </button>
      )}
    </section>
  );
}
