// src/components/RecipeCard/RecipeCard.tsx
// Återanvändbart receptkort med bild, betyg, favoritknapp och metadata
import { Link } from 'react-router-dom';
import type { Recipe } from '../../types/recipe';
import FavoriteButton from '../FavoriteButton/FavoriteButton';
import Rating from '../Rating/Rating';
import RecipeImage from '../RecipeImage/RecipeImage';
import styles from './RecipeCard.module.css';

interface RecipeCardProps {
  recipe: Recipe;
}

export default function RecipeCard({ recipe }: RecipeCardProps) {
  return (
    <article className={styles.card} aria-labelledby={`recipe-title-${recipe.id}`}>
      {/* Bild med fast aspect ratio för optimal prestanda och CLS-skydd */}
      <div className={styles.imageContainer}>
        <RecipeImage
          src={recipe.imageUrl}
          alt={recipe.imageAlt}
          className={styles.image}
          fallbackText={recipe.title}
          loading="lazy"
          width="400"
          height="250"
        />
        {/* Favoritknapp i bildens övre hörn */}
        <div className={styles.favoriteButton}>
          <FavoriteButton recipeId={recipe.id} recipeTitle={recipe.title} size="sm" />
        </div>
      </div>

      {/* Kortinnehåll */}
      <div className={styles.content}>
        {/* Kategorimärken */}
        <div className={styles.badges}>
          <span className={styles.badgeCategory}>{recipe.category}</span>
          <span className={styles.badgeDifficulty}>{recipe.difficulty}</span>
        </div>

        {/* Titel med länk till receptets detaljsida */}
        <h3 id={`recipe-title-${recipe.id}`} className={styles.title}>
          <Link to={`/recept/${recipe.slug}`} className={styles.titleLink}>
            {recipe.title}
          </Link>
        </h3>

        {/* Kort beskrivning */}
        <p className={styles.description}>{recipe.description}</p>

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

          <Rating recipeId={recipe.id} defaultRating={recipe.defaultRating} size="sm" />
        </div>
      </div>
    </article>
  );
}
