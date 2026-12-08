// src/pages/Favorites/FavoritesPage.tsx
// Sida som visar alla sparade favoritrecept från localStorage
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useRecipes } from '../../context/RecipeContext';
import { useRecipeInteractions } from '../../context/RecipeInteractionContext';
import { sortRecipesAlphabetically } from '../../utils/sorting';
import RecipeCard from '../../components/RecipeCard/RecipeCard';
import styles from './FavoritesPage.module.css';

export default function FavoritesPage() {
  const { recipes, isLoading, error, refreshRecipes } = useRecipes();
  const { favorites, clearFavorites } = useRecipeInteractions();

  // Hämta alla recept vars id finns i favorites-listan
  const favoriteRecipes = useMemo(() => {
    const matched = recipes.filter((r) => favorites.includes(r.id));
    return sortRecipesAlphabetically(matched);
  }, [recipes, favorites]);

  const handleClearAll = () => {
    if (window.confirm('Är du säker på att du vill ta bort alla dina sparade favoriter?')) {
      clearFavorites();
    }
  };

  return (
    <div className="container" style={{ paddingBlock: 'var(--space-2xl)' }}>
      <header className={styles.header}>
        <div className={styles.topRow}>
          <h1 className={styles.title}>Mina favoriter</h1>

          {favoriteRecipes.length > 0 && (
            <button
              type="button"
              className={styles.clearButton}
              onClick={handleClearAll}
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

      {/* Receptlista, laddning, fel eller tomt läge */}
      {!isLoading && error && (
        <div className={styles.emptyState} role="alert">
          <h2 className={styles.emptyTitle}>Det gick inte att hämta recepten</h2>
          <p className={styles.emptyText}>{error}</p>
          <button
            type="button"
            className={styles.clearButton}
            onClick={() => void refreshRecipes()}
          >
            Försök igen
          </button>
        </div>
      )}
      {isLoading ? (
        <div className={styles.emptyState} role="status" aria-busy="true">
          <p className={styles.emptyText}>Hämtar dina favoritrecept...</p>
        </div>
      ) : favoriteRecipes.length > 0 ? (
        <div className={styles.grid}>
          {favoriteRecipes.map((recipe) => (
            <RecipeCard key={recipe.id} recipe={recipe} />
          ))}
        </div>
      ) : !error && (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon} aria-hidden="true">
            ♥
          </div>
          <h2 className={styles.emptyTitle}>Inga sparade favoriter än</h2>
          <p className={styles.emptyText}>
            När du bläddrar bland recepten kan du klicka på hjärtat på de recept du gillar bäst. Då
            sparas de automatiskt här i din webbläsare!
          </p>
          <Link to="/recept" className={styles.exploreButton}>
            Utforska recept <span aria-hidden="true">→</span>
          </Link>
        </div>
      )}
    </div>
  );
}
