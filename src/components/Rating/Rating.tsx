// src/components/Rating/Rating.tsx
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { useRecipeInteractions } from '../../context/RecipeInteractionContext';
import styles from './Rating.module.css';

interface RatingProps {
  recipeId: string;
  recipeTitle: string;
  defaultRating?: number;
  readOnly?: boolean;
  size?: 'sm' | 'md';
}

const stars = [1, 2, 3, 4, 5];

export default function Rating({
  recipeId,
  recipeTitle,
  defaultRating = 0,
  readOnly = false,
  size = 'md',
}: RatingProps) {
  const { getRating, setRating } = useRecipeInteractions();
  const currentRating = getRating(recipeId, defaultRating);
  const groupName = useId();
  const radioRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [focusedStar, setFocusedStar] = useState<number>();
  const entryStar = stars.includes(currentRating) ? currentRating : stars[0];
  // En uppdatering från en annan flik får inte skapa ett extra tabbstopp under besöket i gruppen.
  const tabStop = focusedStar ?? entryStar;

  function handleRatingKey(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === ' ') {
      event.preventDefault();
      setRating(recipeId, stars[index]);
      return;
    }

    const higher = event.key === 'ArrowRight' || event.key === 'ArrowUp';
    const lower = event.key === 'ArrowLeft' || event.key === 'ArrowDown';
    if (!higher && !lower) return;

    event.preventDefault();
    const next = (index + (higher ? 1 : -1) + stars.length) % stars.length;
    radioRefs.current[next]?.focus({ preventScroll: true });
    setRating(recipeId, stars[next]);
  }

  return (
    <div className={`${styles.container} ${styles[size]}`}>
      <div
        className={styles.starsList}
        role="radiogroup"
        aria-label={`Betyg för ${recipeTitle}`}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocusedStar(undefined);
        }}
      >
        {stars.map((star, index) => (
          <label key={star} className={`${styles.star} ${star <= currentRating ? styles.filled : ''}`}>
            <input
              ref={(input) => { radioRefs.current[index] = input; }}
              type="radio"
              name={groupName}
              value={star}
              checked={star === currentRating}
              disabled={readOnly}
              tabIndex={!readOnly && star === tabStop ? 0 : -1}
              className={styles.radio}
              aria-label={`${star} av 5 stjärnor`}
              title={readOnly ? `${currentRating} av 5` : `Sätt betyg ${star} av 5`}
              onClick={() => {
                if (star === currentRating) setRating(recipeId, star);
              }}
              onChange={() => setRating(recipeId, star)}
              onFocus={() => setFocusedStar(star)}
              onKeyDown={(event) => handleRatingKey(event, index)}
            />
            <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
            </svg>
          </label>
        ))}
      </div>

      {currentRating > 0 && (
        <span className={styles.scoreText} aria-hidden="true">
          {currentRating.toFixed(0)}/5
        </span>
      )}
    </div>
  );
}
