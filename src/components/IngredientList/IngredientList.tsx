// src/components/IngredientList/IngredientList.tsx
// Interaktiv ingredienschecklista med portionsomräkning och tillgängliga kryssrutor
import { useState, useId, useRef } from 'react';
import type { Ingredient } from '../../types/recipe';
import { formatIngredientAmount, scaleIngredientAmount } from '../../utils/recipePortions';
import PortionSelector from './PortionSelector';
import ChecklistReset from '../RecipeChecklist/ChecklistReset';
import checklist from '../RecipeChecklist/RecipeChecklist.module.css';
import styles from './IngredientList.module.css';

interface IngredientListProps {
  ingredients: Ingredient[];
  baseServings: number;
  servings: number;
  onServingsChange: (servings: number) => void;
}

export default function IngredientList({ ingredients, baseServings, servings, onServingsChange }: IngredientListProps) {
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);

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

  return (
    <section className={styles.container} aria-labelledby="ingredients-heading">
      <div className={styles.header}>
        <h2 id="ingredients-heading" className={styles.title}>
          Ingredienser
        </h2>

        <PortionSelector baseServings={baseServings} servings={servings} onChange={onServingsChange} />
      </div>

      {/* Checklista med ingredienser */}
      <ul ref={listRef} className={styles.list} id={listId}>
        {ingredients.map((ing) => {
          const isChecked = checkedIds.has(ing.id);
          const inputId = `${listId}-${ing.id}`;
          const scaledAmount = scaleIngredientAmount(ing.amount, servings, baseServings);
          const checkedText = isChecked ? checklist.checkedText : '';

          return (
            <li key={ing.id} className={`${styles.item} ${isChecked ? checklist.completed : ''}`}>
              <label className={styles.label} htmlFor={inputId}>
                <input
                  id={inputId}
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleIngredient(ing.id)}
                  className={checklist.checkbox}
                />
                <span className={`${styles.name} ${checkedText}`}>{ing.name}</span>

                {scaledAmount !== undefined && (
                  <span className={`${styles.amount} ${checkedText}`}>
                    {formatIngredientAmount(scaledAmount)} {ing.unit || ''}
                  </span>
                )}
              </label>
            </li>
          );
        })}
      </ul>

      <ChecklistReset count={checkedIds.size} items="ingredienser" listRef={listRef} onReset={() => setCheckedIds(new Set())} />
    </section>
  );
}
