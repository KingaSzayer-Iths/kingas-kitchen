// src/pages/Favorites/FavoritesPage.tsx
// Sida som visar alla sparade favoritrecept från localStorage
import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useRecipes } from '../../context/RecipeContext';
import { useRecipeInteractions } from '../../context/RecipeInteractionContext';
import { sortRecipesAlphabetically } from '../../utils/sorting';
import { getRecipeFetchStatus } from '../../utils/recipeFetchStatus';
import RecipeCard from '../../components/RecipeCard/RecipeCard';
import RecipeFetchNotice from '../../components/RecipeFetchNotice/RecipeFetchNotice';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog';
import styles from './FavoritesPage.module.css';

export default function FavoritesPage() {
  const recipeContext = useRecipes();
  const fetchStatus = getRecipeFetchStatus(recipeContext);
  const { favoriteRecipes, clearFavorites } = useRecipeInteractions();
  const sortedFavorites = useMemo(() => sortRecipesAlphabetically(favoriteRecipes), [favoriteRecipes]);

  const [confirmClear, setConfirmClear] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  return (
    <div className="container" style={{ paddingBlock: 'var(--space-2xl)' }}>
      <header className={styles.header}>
        <div className={styles.topRow}>
          <h1 ref={headingRef} tabIndex={-1} className={styles.title}>Mina favoriter</h1>

          {favoriteRecipes.length > 0 && (
            <button
              type="button"
              className={styles.clearButton}
              onClick={() => setConfirmClear(true)}
              aria-label="Ta bort alla favoriter"
            >
              Rensa alla favoriter
            </button>
          )}
        </div>

        <p className={styles.intro}>
          {favoriteRecipes.length > 0
            ? `Här är dina ${favoriteRecipes.length} sparade favoritrecept, sorterade från A till Ö.`
            : 'Spara dina mest älskade recept här för att snabbt hitta tillbaka till dem.'}
        </p>
      </header>

      <RecipeFetchNotice
        status={fetchStatus}
        loadingText="Hämtar dina favoritrecept…"
        onRetry={() => void recipeContext.refreshRecipes()}
      />
      {sortedFavorites.length > 0 ? (
        <div className={styles.grid}>
          {sortedFavorites.map((recipe) => (
            <RecipeCard key={recipe.id} recipe={recipe} />
          ))}
        </div>
      ) : fetchStatus === 'ready' && (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon} aria-hidden="true">
            ♥
          </div>
          <h2 className={styles.emptyTitle}>Inga tillgängliga favoritrecept</h2>
          <p className={styles.emptyText}>
            När du bläddrar bland recepten kan du klicka på hjärtat på de recept du gillar bäst. Då
            sparas de automatiskt här i din webbläsare!
          </p>
          <Link to="/recept" className={styles.exploreButton}>
            Utforska recept <span aria-hidden="true">→</span>
          </Link>
        </div>
      )}
      <ConfirmDialog isOpen={confirmClear} title="Rensa alla favoriter"
        message="Är du säker på att du vill ta bort alla dina sparade favoriter?"
        confirmLabel="Rensa alla favoriter" initialFocus="cancel"
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => { clearFavorites(); setConfirmClear(false); }}
        onRestoreFallbackFocus={() => headingRef.current?.focus()} />
    </div>
  );
}
