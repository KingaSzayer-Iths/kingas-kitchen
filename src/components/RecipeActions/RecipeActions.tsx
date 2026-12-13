import FavoriteButton from '../FavoriteButton/FavoriteButton';
import { getRecipeSharePath } from '../../utils/recipeSharing';
import ShareButton from './ShareButton';
import styles from './RecipeActions.module.css';

export default function RecipeActions({ id, title, slug }: { id: string; title: string; slug: string }) {
  return (
    <div className={styles.actions} role="group" aria-label="Receptverktyg">
      <FavoriteButton recipeId={id} recipeTitle={title} showLabel className={styles.action} />
      <ShareButton path={getRecipeSharePath(slug)} title={title} label="Dela recept" />
      <button type="button" className={styles.action} onClick={() => window.print()}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M6 9V3h12v6M6 18H3V9h18v9h-3M6 14h12v7H6z" />
        </svg>
        Skriv ut
      </button>
    </div>
  );
}
