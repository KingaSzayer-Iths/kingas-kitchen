// src/pages/Recipes/RecipesPage.tsx
// Receptsida med sökning, kategorifiltrering, tillfällesfiltrering och svensk alfabetisk sortering
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigationType, useSearchParams } from 'react-router-dom';
import { useRecipes } from '../../context/RecipeContext';
import { CATEGORIES } from '../../data/categories';
import { OCCASIONS } from '../../data/occasions';
import { recipeTagGroups, recipeTags, type RecipeTagId } from '../../data/tags';
import { filterRecipes } from '../../utils/recipeSearch';
import {
  DEFAULT_RECIPE_SORT, RECIPE_DIFFICULTIES, buildRecipeCatalogHref, parseRecipeSearchParams, reconcileRecipePagination,
  serializeRecipeFilterChange, serializeRecipeSearchParams,
  type RecipeSearchInput,
} from '../../utils/recipeSearchParams';
import { RECIPE_SORT_LABELS, sortCatalogRecipes } from '../../utils/sorting';
import RecipeCard from '../../components/RecipeCard/RecipeCard';
import RecipeFetchNotice from '../../components/RecipeFetchNotice/RecipeFetchNotice';
import SearchBar from '../../components/SearchBar/SearchBar';
import ShareButton from '../../components/RecipeActions/ShareButton';
import Pagination from '../../components/Pagination/Pagination';
import PageSizeSelect from '../../components/PageSizeSelect/PageSizeSelect';
import { DEFAULT_PAGE_SIZE, paginate } from '../../utils/pagination';
import { getRecipeFetchStatus } from '../../utils/recipeFetchStatus';
import styles from './RecipesPage.module.css';

function getSearchInput(state: unknown): string | undefined {
  if (state && typeof state === 'object' && 'recipeSearchInput' in state &&
      typeof state.recipeSearchInput === 'string') return state.recipeSearchInput;
  return undefined;
}

export default function RecipesPage({ onResetSearch }: { onResetSearch: () => void }) {
  const recipeContext = useRecipes();
  const { recipes, hasLoaded, refreshRecipes } = recipeContext;
  const fetchStatus = getRecipeFetchStatus(recipeContext);
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigationType = useNavigationType();
  const filters = useMemo(() => parseRecipeSearchParams(searchParams), [searchParams]);
  const selectedTagIds = filters.tagIds ?? [];
  const category = CATEGORIES.find(({ slug }) => slug === filters.category);
  const legacySubcategory = category?.legacySubcategories.find(({ slug }) => slug === filters.subcategory);
  const sortedRecipes = useMemo(() => sortCatalogRecipes(filterRecipes(recipes, filters), filters.sort), [recipes, filters]);
  const pageSize = filters.pageSize ?? DEFAULT_PAGE_SIZE;
  const pagination = useMemo(() => paginate(sortedRecipes, filters.page ?? 1, pageSize), [sortedRecipes, filters.page, pageSize]);
  const statusRef = useRef<HTMLDivElement>(null);
  const tagFiltersRef = useRef<HTMLDetailsElement>(null);
  const isEditingSearch = useRef(false);
  const focusAfterPageChange = useRef(false);

  const historyInput = navigationType === 'POP' ? undefined : getSearchInput(location.state);
  // Behåll fältets råtext under inmatning. Recepturvalet styrs alltid av URL:en.
  const [draft, setDraft] = useState({ key: location.key, value: historyInput ?? filters.query });
  if (draft.key !== location.key) {
    setDraft({ key: location.key, value: historyInput ?? filters.query });
  }

  useLayoutEffect(() => {
    if (historyInput === undefined) isEditingSearch.current = false;
  }, [location.key, historyInput]);

  useLayoutEffect(() => {
    // En ofullständig eller inaktuell receptlista får inte ändra en delad URL.
    if (fetchStatus !== 'ready') return;
    const next = reconcileRecipePagination(searchParams, pagination.page, pageSize);
    if (next) setSearchParams(next, { replace: true, state: location.state });
  }, [fetchStatus, searchParams, pagination.page, pageSize, location.state, setSearchParams]);

  useLayoutEffect(() => {
    if (!focusAfterPageChange.current) return;
    focusAfterPageChange.current = false;
    if (navigationType !== 'POP') {
      statusRef.current?.focus({ preventScroll: true });
      statusRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }, [location.key, navigationType]);

  function finishSearch() {
    isEditingSearch.current = false;
  }

  function changeSearch(value: string) {
    setDraft({ key: location.key, value });
    if (value.trim() === filters.query) return;
    const next = serializeRecipeFilterChange({ ...filters, query: value });
    if (next.toString() === searchParams.toString()) return;

    // Första ändringen skapar en historikpost, följande tecken ersätter den.
    setSearchParams(next, { replace: isEditingSearch.current, state: { recipeSearchInput: value } });
    isEditingSearch.current = true;
  }

  function changeFilters(input: RecipeSearchInput) {
    finishSearch();
    setSearchParams(serializeRecipeFilterChange(input));
  }

  function changePage(page: number) {
    if (page === pagination.page) return;
    finishSearch();
    focusAfterPageChange.current = true;
    setSearchParams(serializeRecipeSearchParams({ ...filters, page }));
  }

  function handleResetFilters() {
    setDraft({ key: location.key, value: '' });
    changeFilters({ pageSize });
    statusRef.current?.focus();
    onResetSearch();
  }

  function toggleTag(id: RecipeTagId) {
    const tagIds = selectedTagIds.includes(id)
      ? selectedTagIds.filter((selectedId) => selectedId !== id)
      : [...selectedTagIds, id];
    changeFilters({ ...filters, tagIds });
  }

  function closeTagFilters() {
    const details = tagFiltersRef.current;
    const summary = details?.querySelector('summary');
    if (!details || !summary) return;

    details.open = false;
    summary.focus({ preventScroll: true });
    summary.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  const hasActiveFilters =
    Boolean(filters.query || filters.category || filters.subcategory || filters.occasion || filters.difficulty) ||
    filters.sort !== DEFAULT_RECIPE_SORT || selectedTagIds.length > 0;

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
          label="Sök i receptkatalogen"
          query={draft.value}
          suggestions={sortedRecipes}
          onSearchChange={changeSearch}
          onSearchEnd={finishSearch}
          onShowResults={() => {
            finishSearch();
            statusRef.current?.focus();
          }}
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
              value={filters.category ?? ''}
              onChange={(e) => changeFilters({ ...filters, category: e.target.value })}
            >
              <option value="">Alla kategorier</option>
              {CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {category && (
            <div className={styles.filterGroup}>
              <label htmlFor="filter-subcategory" className={styles.filterLabel}>Underkategori</label>
              <select
                id="filter-subcategory"
                className={styles.select}
                value={filters.subcategory ?? ''}
                onChange={(e) => changeFilters({ ...filters, subcategory: e.target.value })}
              >
                <option value="">Alla underkategorier</option>
                {legacySubcategory && (
                  <option value={legacySubcategory.slug}>{legacySubcategory.name} (äldre urval)</option>
                )}
                {category.subcategoryOptions.map(({ id, slug, name }) => (
                  <option key={id} value={slug}>{name}</option>
                ))}
              </select>
            </div>
          )}

          {/* Tillfälle */}
          <div className={styles.filterGroup}>
            <label htmlFor="filter-occasion" className={styles.filterLabel}>
              Tillfälle
            </label>
            <select
              id="filter-occasion"
              className={styles.select}
              value={filters.occasion ?? ''}
              onChange={(e) => changeFilters({ ...filters, occasion: e.target.value })}
            >
              <option value="">Alla tillfällen</option>
              {OCCASIONS.map((occ) => (
                <option key={occ.id} value={occ.slug}>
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
              value={filters.difficulty ?? ''}
              onChange={(e) => changeFilters({ ...filters, difficulty: e.target.value })}
            >
              <option value="">Alla nivåer</option>
              {RECIPE_DIFFICULTIES.map(({ slug, name }) => (
                <option key={slug} value={slug}>{name}</option>
              ))}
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
              value={filters.sort}
              onChange={(e) => changeFilters({ ...filters, sort: e.target.value })}
            >
              {Object.entries(RECIPE_SORT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
        </div>

        <details ref={tagFiltersRef} className={styles.tagFilters}>
          <summary className={styles.tagSummary}>Taggar ({selectedTagIds.length} valda)</summary>
          <p className={styles.tagHint}>Recepten måste matcha alla valda taggar.</p>
          <div className={styles.tagGroups}>
            {recipeTagGroups.map((group) => (
              <fieldset key={group.id} className={styles.tagGroup}>
                <legend>{group.labelSv}</legend>
                {recipeTags.filter(({ groupId }) => groupId === group.id).map(({ id, labelSv }) => (
                  <label key={id} className={styles.tagOption}>
                    <input type="checkbox" value={id} checked={selectedTagIds.includes(id)} onChange={() => toggleTag(id)} />
                    {labelSv}
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
          <button type="button" className={styles.closeTagsButton} onClick={closeTagFilters}>
            Stäng taggar
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" focusable="false">
              <path d="m6 15 6-6 6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </details>

        {/* Statusrad */}
        <div ref={statusRef} tabIndex={-1} role="group" aria-label="Recepturval" className={styles.statusBar}>
          <div className={styles.resultControls}>
            {hasLoaded && (
              <span className={styles.count} aria-live="polite">
                Visar <strong>{pagination.first === pagination.last ? pagination.last : `${pagination.first}–${pagination.last}`}</strong> av {sortedRecipes.length} recept
                {sortedRecipes.length !== recipes.length && ` (${recipes.length} totalt)`}
              </span>
            )}
            <PageSizeSelect value={pageSize} onChange={(size) => changeFilters({ ...filters, pageSize: size })} />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              className={styles.resetButton}
              onClick={handleResetFilters}
            >
              Återställ alla filter
            </button>
          )}
          <div className={styles.shareSelection}>
            <ShareButton path={buildRecipeCatalogHref({ ...filters, page: fetchStatus === 'ready' ? pagination.page : filters.page })} title="Recepturval – Kingas Kitchen" label="Dela recepturval" />
          </div>
        </div>
      </section>

      <RecipeFetchNotice status={fetchStatus} onRetry={() => void refreshRecipes()} />
      {sortedRecipes.length > 0 ? (
        <>
          <Pagination page={pagination.page} pageCount={pagination.pageCount} onPageChange={changePage} label="Receptsidor överst" />
          <div className={styles.grid}>
            {pagination.items.map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe} />
            ))}
          </div>
          <Pagination page={pagination.page} pageCount={pagination.pageCount} onPageChange={changePage} label="Receptsidor nederst" />
        </>
      ) : fetchStatus !== 'ready' ? null : recipes.length === 0 ? (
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
