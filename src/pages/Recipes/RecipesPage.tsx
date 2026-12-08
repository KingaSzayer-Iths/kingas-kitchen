// src/pages/Recipes/RecipesPage.tsx
// Receptsida med sökning, kategorifiltrering, tillfällesfiltrering och svensk alfabetisk sortering
import { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useRecipes } from '../../context/RecipeContext';
import { CATEGORIES } from '../../data/categories';
import { OCCASIONS } from '../../data/occasions';
import { sortRecipesAlphabetically, sortRecipesByNewest } from '../../utils/sorting';
import RecipeCard from '../../components/RecipeCard/RecipeCard';
import SearchBar from '../../components/SearchBar/SearchBar';
import styles from './RecipesPage.module.css';

export default function RecipesPage() {
  const { recipes, isLoading, error, refreshRecipes } = useRecipes();
  const [searchParams, setSearchParams] = useSearchParams();

  // Synka initialt filter från URL (t.ex. /recept?kategori=Soppor)
  const initialCategory = searchParams.get('kategori') || '';
  const initialOccasion = searchParams.get('tillfalle') || '';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedOccasion, setSelectedOccasion] = useState(initialOccasion);
  const [selectedDifficulty, setSelectedDifficulty] = useState('');
  const [sortBy, setSortBy] = useState<'alpha' | 'time' | 'newest'>('alpha');

  // Hantera ändring av kategori och uppdatera URL
  const handleCategoryChange = (cat: string) => {
    setSelectedCategory(cat);
    if (cat) {
      searchParams.set('kategori', cat);
    } else {
      searchParams.delete('kategori');
    }
    setSearchParams(searchParams);
  };

  // Hantera ändring av tillfälle och uppdatera URL
  const handleOccasionChange = (occ: string) => {
    setSelectedOccasion(occ);
    if (occ) {
      searchParams.set('tillfalle', occ);
    } else {
      searchParams.delete('tillfalle');
    }
    setSearchParams(searchParams);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('');
    setSelectedOccasion('');
    setSelectedDifficulty('');
    setSortBy('alpha');
    setSearchParams({});
  };

  // Filtrera recepten i realtid
  const filteredRecipes = useMemo(() => {
    return recipes.filter((recipe) => {
      // Söksträng matchar titel, kategori, underkategori eller ingrediens
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = recipe.title.toLowerCase().includes(q);
        const matchesCat = recipe.category.toLowerCase().includes(q);
        const matchesSubcat = recipe.subcategory.toLowerCase().includes(q);
        const matchesIng = recipe.ingredients.some((ing) => ing.name.toLowerCase().includes(q));
        if (!matchesTitle && !matchesCat && !matchesSubcat && !matchesIng) {
          return false;
        }
      }

      // Kategori
      if (selectedCategory && recipe.category !== selectedCategory) {
        return false;
      }

      // Tillfälle
      if (selectedOccasion && !recipe.occasions.includes(selectedOccasion as any)) {
        return false;
      }

      // Svårighetsgrad
      if (selectedDifficulty && recipe.difficulty !== selectedDifficulty) {
        return false;
      }

      return true;
    });
  }, [recipes, searchQuery, selectedCategory, selectedOccasion, selectedDifficulty]);

  // Sortera recepten
  const sortedRecipes = useMemo(() => {
    if (sortBy === 'time') {
      return [...filteredRecipes].sort((a, b) => a.totalTimeMinutes - b.totalTimeMinutes);
    }
    if (sortBy === 'newest') {
      return sortRecipesByNewest(filteredRecipes);
    }
    // Standard: Svensk bokstavsordning (A–Ö)
    return sortRecipesAlphabetically(filteredRecipes);
  }, [filteredRecipes, sortBy]);

  const hasActiveFilters =
    Boolean(searchQuery) ||
    Boolean(selectedCategory) ||
    Boolean(selectedOccasion) ||
    Boolean(selectedDifficulty) ||
    sortBy !== 'alpha';

  return (
    <div className="container" style={{ paddingBlock: 'var(--space-2xl)' }}>
      <header className={styles.header}>
        <h1 className={styles.title}>Alla recept</h1>
        <p className={styles.intro}>
          Utforska hela min samling av recept. Använd sökfältet och filtren nedan för att hitta precis det du letar efter.
        </p>
      </header>

      {/* Filterpanel */}
      <section className={styles.filterPanel} aria-label="Filtrera och sortera recept">
        <SearchBar
          placeholder="Sök recept, kategori eller ingrediens..."
          onSearchChange={setSearchQuery}
        />

        <div className={styles.filterRow}>
          {/* Kategori */}
          <div className={styles.filterGroup}>
            <label htmlFor="filter-category" className={styles.filterLabel}>
              Kategori
            </label>
            <select
              id="filter-category"
              className={styles.select}
              value={selectedCategory}
              onChange={(e) => handleCategoryChange(e.target.value)}
            >
              <option value="">Alla kategorier</option>
              {CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Tillfälle */}
          <div className={styles.filterGroup}>
            <label htmlFor="filter-occasion" className={styles.filterLabel}>
              Tillfälle
            </label>
            <select
              id="filter-occasion"
              className={styles.select}
              value={selectedOccasion}
              onChange={(e) => handleOccasionChange(e.target.value)}
            >
              <option value="">Alla tillfällen</option>
              {OCCASIONS.map((occ) => (
                <option key={occ.id} value={occ.name}>
                  {occ.name}
                </option>
              ))}
            </select>
          </div>

          {/* Svårighetsgrad */}
          <div className={styles.filterGroup}>
            <label htmlFor="filter-difficulty" className={styles.filterLabel}>
              Svårighetsgrad
            </label>
            <select
              id="filter-difficulty"
              className={styles.select}
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value)}
            >
              <option value="">Alla nivåer</option>
              <option value="Lätt">Lätt</option>
              <option value="Medel">Medel</option>
              <option value="Avancerad">Avancerad</option>
            </select>
          </div>

          {/* Sortering */}
          <div className={styles.filterGroup}>
            <label htmlFor="filter-sort" className={styles.filterLabel}>
              Sortera efter
            </label>
            <select
              id="filter-sort"
              className={styles.select}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
            >
              <option value="alpha">Bokstavsordning (A–Ö)</option>
              <option value="time">Kortast tillagningstid</option>
              <option value="newest">Nyast först</option>
            </select>
          </div>
        </div>

        {/* Statusrad */}
        <div className={styles.statusBar}>
          <span className={styles.count} aria-live="polite">
            Visar <strong>{sortedRecipes.length}</strong> av {recipes.length} recept
          </span>

          {hasActiveFilters && (
            <button
              type="button"
              className={styles.resetButton}
              onClick={handleResetFilters}
            >
              Återställ alla filter
            </button>
          )}
        </div>
      </section>

      {/* Receptlista, laddning, fel eller tomt resultat */}
      {!isLoading && error && (
        <div className={styles.emptyState} role="alert">
          <h2 className={styles.emptyTitle}>Det gick inte att hämta recepten</h2>
          <p className={styles.emptyText}>{error}</p>
          <button
            type="button"
            className={styles.resetButton}
            onClick={() => void refreshRecipes()}
            style={{ fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-semibold)' }}
          >
            Försök igen
          </button>
        </div>
      )}
      {isLoading ? (
        <div className={styles.emptyState} role="status" aria-busy="true">
          <p className={styles.emptyText}>Hämtar recept...</p>
        </div>
      ) : sortedRecipes.length > 0 ? (
        <div className={styles.grid}>
          {sortedRecipes.map((recipe) => (
            <RecipeCard key={recipe.id} recipe={recipe} />
          ))}
        </div>
      ) : error ? null : recipes.length === 0 ? (
        <div className={styles.emptyState} role="status">
          <h2 className={styles.emptyTitle}>Inga recept ännu</h2>
          <p className={styles.emptyText}>
            Det finns inga publicerade recept i receptsamlingen just nu.
          </p>
        </div>
      ) : (
        <div className={styles.emptyState} role="status">
          <h2 className={styles.emptyTitle}>Inga recept matchade din sökning</h2>
          <p className={styles.emptyText}>
            Prova att justera dina filter eller söka efter en annan ingrediens eller maträtt.
          </p>
          <button
            type="button"
            className={styles.resetButton}
            onClick={handleResetFilters}
            style={{ fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-semibold)' }}
          >
            Återställ alla filter
          </button>
        </div>
      )}
    </div>
  );
}
