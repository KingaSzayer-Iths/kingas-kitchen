// src/components/Rating/Rating.tsx
// Tillgänglig stjärnbetygskomponent (1–5 stjärnor) med tangentbordsstyrning och localStorage-koppling
import { useState } from 'react';
import { useRecipeInteractions } from '../../context/RecipeInteractionContext';
import styles from './Rating.module.css';

interface RatingProps {
  recipeId: string;
  defaultRating?: number;
  readOnly?: boolean;
  size?: 'sm' | 'md';
}

export default function Rating({
  recipeId,
  defaultRating = 0,
  readOnly = false,
  size = 'md',
}: RatingProps) {
  const { getRating, setRating } = useRecipeInteractions();
  const currentRating = getRating(recipeId, defaultRating);
  const [hoverRating, setHoverRating] = useState<number | null>(null);

  const displayRating = hoverRating !== null ? hoverRating : currentRating;

  const handleRatingClick = (e: React.MouseEvent, starIndex: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (!readOnly) {
      setRating(recipeId, starIndex);
    }
  };

  return (
    <div
      className={`${styles.container} ${styles[size]}`}
      role="group"
      aria-label={`Betyg: ${currentRating} av 5 stjärnor`}
      onMouseLeave={() => setHoverRating(null)}
    >
      <div className={styles.starsList}>
        {[1, 2, 3, 4, 5].map((star) => {
          const isFilled = star <= displayRating;
          return (
            <button
              key={star}
              type="button"
              disabled={readOnly}
              className={`${styles.starButton} ${isFilled ? styles.filled : ''}`}
              onClick={(e) => handleRatingClick(e, star)}
              onMouseEnter={() => !readOnly && setHoverRating(star)}
              onFocus={() => !readOnly && setHoverRating(star)}
              onBlur={() => setHoverRating(null)}
              aria-label={`${star} av 5 stjärnor`}
              title={readOnly ? `${currentRating} av 5` : `Sätt betyg ${star} av 5`}
            >
              <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
              </svg>
            </button>
          );
        })}
      </div>

      {currentRating > 0 && (
        <span className={styles.scoreText} aria-hidden="true">
          {currentRating.toFixed(0)}/5
        </span>
      )}
    </div>
  );
}
