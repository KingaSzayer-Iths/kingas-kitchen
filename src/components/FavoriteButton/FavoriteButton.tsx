// src/components/FavoriteButton/FavoriteButton.tsx
// Tillgänglig favoritknapp med hjärta och korrekt aria-pressed
import { useRecipeInteractions } from '../../context/RecipeInteractionContext';
import styles from './FavoriteButton.module.css';

interface FavoriteButtonProps {
  recipeId: string;
  recipeTitle: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  showLabel?: boolean;
}

export default function FavoriteButton({
  recipeId,
  recipeTitle,
  size = 'md',
  className = '',
  showLabel = false,
}: FavoriteButtonProps) {
  const { isFavorite, toggleFavorite } = useRecipeInteractions();
  const active = isFavorite(recipeId);

  const handleClick = (e: React.MouseEvent) => {
    // Förhindra att klick på favoritknappen navigerar om den ligger inuti en länk
    e.preventDefault();
    e.stopPropagation();
    toggleFavorite(recipeId);
  };

  return (
    <button
      type="button"
      className={showLabel ? className : `${styles.button} ${styles[size]} ${active ? styles.active : ''} ${className}`}
      onClick={handleClick}
      aria-pressed={active}
      aria-label={
        showLabel
          ? active ? `Sparat recept. Ta bort ${recipeTitle} från favoriter` : `Spara recept: ${recipeTitle}`
          : active ? `Ta bort ${recipeTitle} från favoriter` : `Spara ${recipeTitle} som favorit`
      }
      title={active ? 'Ta bort från favoriter' : 'Spara som favorit'}
    >
      <svg
        className={showLabel ? undefined : styles.icon}
        viewBox="0 0 24 24"
        fill={showLabel ? (active ? 'currentColor' : 'none') : undefined}
        stroke={showLabel ? 'currentColor' : undefined}
        strokeWidth={showLabel ? 2 : undefined}
        aria-hidden="true"
        focusable="false"
      >
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
      </svg>
      {showLabel && (active ? 'Sparat recept' : 'Spara recept')}
    </button>
  );
}
