// src/components/RecipeCard/RecipeCard.tsx
// Återanvändbart receptkort med bild, betyg, favoritknapp och metadata
import { useId } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { Recipe } from '../../types/recipe';
import FavoriteButton from '../FavoriteButton/FavoriteButton';
import Rating from '../Rating/Rating';
import RecipeImage from '../RecipeImage/RecipeImage';
import RecipeTags from '../RecipeTags/RecipeTags';
import { createRecipeReturnState } from '../../utils/recipeReturnNavigation';
import styles from './RecipeCard.module.css';

interface RecipeCardProps {
  recipe: Recipe;
  heading?: 'h2' | 'h3';
}

export default function RecipeCard({ recipe, heading: Heading = 'h2' }: RecipeCardProps) {
  const titleId = useId();
  const location = useLocation();

  return (
    <article className={styles.card} aria-labelledby={titleId}>
      <Link to={`/recept/${recipe.slug}`} state={createRecipeReturnState(location)} className={styles.recipeLink} aria-labelledby={titleId}>
        <div className={styles.imageContainer}>
          <RecipeImage
            src={recipe.imageUrl}
            alt=""
            className={styles.image}
            fallbackText={recipe.title}
            loading="lazy"
            width="400"
            height="250"
          />
        </div>
        <div className={styles.linkContent}>
          <div className={styles.badges}>
            <span className={styles.badgeCategory}>{recipe.category}</span>
            <span className={styles.badgeDifficulty}>{recipe.difficulty}</span>
          </div>
          <Heading id={titleId} className={styles.title}>{recipe.title}</Heading>
        </div>
      </Link>

      {/* Hjärtat täcker bildens hörn men är en egen knapp. */}
      <div className={styles.favoriteButton}>
        <FavoriteButton recipeId={recipe.id} recipeTitle={recipe.title} size="sm" />
      </div>

      <div className={styles.content}>
        <p className={styles.description}>{recipe.description}</p>
        <RecipeTags tagIds={recipe.tagIds} maxVisible={3} />

        {/* Metadata och betyg */}
        <div className={styles.footer}>
          <div className={styles.meta}>
            <span className={styles.metaItem} title="Total tillagningstid">
              <span aria-hidden="true">⏱</span> {recipe.totalTimeMinutes} min
            </span>
            <span aria-hidden="true">•</span>
            <span className={styles.metaItem} title="Antal portioner">
              <span aria-hidden="true">🍽</span> {recipe.servings} port
            </span>
          </div>

          <Rating recipeId={recipe.id} recipeTitle={recipe.title} defaultRating={recipe.defaultRating} size="sm" />
        </div>
      </div>
    </article>
  );
}
