// src/pages/Admin/AdminPage.tsx
// Administrationspanel för att hantera receptsamlingen (Skapa, Redigera, Radera)
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useRecipes } from '../../context/RecipeContext';
import { useAuth } from '../../context/AuthContext';
import { generateRecipeId } from '../../context/recipeContextHelpers';
import { RecipeServiceError } from '../../services/recipeService';
import { createRecipeImageUploadCache, RecipeImageUploadError } from '../../services/recipeImageService';
import { confirmRecipeImageDetachment } from '../../services/recipeImageManagement';
import RecipeForm from '../../components/RecipeForm/RecipeForm';
import RecipeImageManagement from '../../components/RecipeImageManagement/RecipeImageManagement';
import RecipeImportPanel from '../../components/RecipeImportPanel/RecipeImportPanel';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog';
import Button from '../../components/Button/Button';
import Pagination from '../../components/Pagination/Pagination';
import PageSizeSelect from '../../components/PageSizeSelect/PageSizeSelect';
import { CATEGORIES } from '../../data/categories';
import { ADMIN_RECIPE_SORT_OPTIONS } from '../../utils/sorting';
import { getRecipeFetchStatus } from '../../utils/recipeFetchStatus';
import type { ImportedRecipeDraft } from '../../utils/recipeImportParser';
import type { RecipeTagId } from '../../data/tags';
import type { Recipe, RecipeWriteData } from '../../types/recipe';
import type { RecipeFormIssue } from '../../components/RecipeForm/recipeFormData';
import type { OptimizedRecipeImage } from '../../utils/recipeImageOptimization';
import { getRecipeImagePath } from '../../utils/recipeImageReference';
import { scrollPageTo } from '../../utils/pageScroll';
import { createRecipeSourceLoader, type RecipeSourcesState } from './recipeSources';
import { checkRecipeSaveResult, createRecipeOperationLock, withRecipeSaveLock } from './recipeSaveChecks';
import { runRecipeSave, type PendingRecipeSave } from './recipeSaveWorkflow';
import { changeAdminRecipeListFilters, createAdminRecipeListState, getAdminRecipeList, reconcileAdminRecipeListPage, type AdminRecipeListState } from './adminRecipeList';
import styles from './AdminPage.module.css';

const SAVE_FEEDBACK_MS = 8000;

export default function AdminPage() {
  const { isAdmin, user } = useAuth();
  return isAdmin && user ? <AdminRecipes key={user.id} /> : null;
}

function AdminRecipes() {
  const {
    recipes,
    isLoading,
    isRefreshing,
    hasLoaded,
    error: recipesError,
    refreshRecipes,
    addRecipe,
    updateRecipe,
    deleteRecipe,
  } = useRecipes();

  // Listvalen lever kvar även när formulärvyn avmonterar recepttabellen.
  const [listState, setListState] = useState(createAdminRecipeListState);
  const list = useMemo(() => getAdminRecipeList(recipes, listState), [recipes, listState]);
  const fetchStatus = getRecipeFetchStatus({ isLoading, isRefreshing, hasLoaded, error: recipesError });
  const correctedListState = reconcileAdminRecipeListPage(listState, list.page, fetchStatus);
  if (correctedListState !== listState) setListState(correctedListState);

  // Vy-tillstånd: 'list' (receptöversikt), 'create' (skapa nytt), 'edit' (redigera) eller 'import'
  const [view, setView] = useState<'list' | 'create' | 'edit' | 'import' | 'images'>('list');
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [importedDraft, setImportedDraft] = useState<{
    id: string;
    data: ImportedRecipeDraft;
    missingFields: string[];
    suggestedTagIds: RecipeTagId[];
  } | null>(null);
  const [deletingRecipe, setDeletingRecipe] = useState<Recipe | null>(null);
  const [feedback, setFeedback] = useState<{ id: number; message: string; duration: number } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [pendingSave, setPendingSave] = useState<PendingRecipeSave | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState('');
  const [tableOverflows, setTableOverflows] = useState(false);
  const [sources, setSources] = useState<RecipeSourcesState>({ status: 'loading' });
  const [sourceLoader] = useState(() => createRecipeSourceLoader(setSources));
  const isActive = useRef(false);
  const [operationLock] = useState(createRecipeOperationLock);
  const createIdentity = useRef<{ id: string; createdAt: string }>(undefined);
  const [imageUploads] = useState(createRecipeImageUploadCache);
  const feedbackId = useRef(0);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const listStatusRef = useRef<HTMLDivElement>(null);
  const createButton = useRef<HTMLButtonElement>(null);
  const importButton = useRef<HTMLButtonElement>(null);
  const imageManagementButton = useRef<HTMLButtonElement>(null);
  const returnTarget = useRef<'create' | 'import' | 'images' | { recipeId: string }>('create');
  const focusAfterFormClose = useRef<'saved' | 'opener'>(undefined);
  const restoreListFocus = useCallback(() => (listStatusRef.current ?? createButton.current)?.focus(), []);
  const observeRecipeTable = useCallback((container: HTMLDivElement | null) => {
    if (!container) return;
    const observer = new ResizeObserver(() => {
      setTableOverflows(container.scrollWidth > container.clientWidth);
    });
    observer.observe(container);
    const table = container.querySelector('table');
    if (table) observer.observe(table);
    return () => observer.disconnect();
  }, []);
  const restoreFormFocus = useCallback(() => {
    const target = returnTarget.current;
    const opener = target === 'import' ? importButton.current
      : target === 'create' ? createButton.current
      : target === 'images' ? imageManagementButton.current
      : document.getElementById(`admin-edit-${target.recipeId}`);
    (opener ?? listStatusRef.current ?? createButton.current)?.focus();
  }, []);

  useLayoutEffect(() => {
    if (view === 'list' && focusAfterFormClose.current) {
      const target = focusAfterFormClose.current;
      focusAfterFormClose.current = undefined;
      if (target === 'saved') {
        // På samma route behöver scrollen återställas när formuläret har stängts.
        titleRef.current?.focus({ preventScroll: true });
        scrollPageTo(0);
      } else {
        restoreFormFocus();
      }
    }
  }, [view, restoreFormFocus]);

  useLayoutEffect(() => {
    isActive.current = true;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) return sourceLoader.load();
    });
    return () => {
      active = false;
      isActive.current = false;
      sourceLoader.cancel();
    };
  }, [sourceLoader]);

  useLayoutEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), feedback.duration);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const showFeedback = (message: string, duration = 5000) => {
    setFeedback({ id: ++feedbackId.current, message, duration });
  };

  function changeListFilters(changes: Partial<Omit<AdminRecipeListState, 'page'>>) {
    setListState((current) => changeAdminRecipeListFilters(current, changes));
  }

  function resetListFilters() {
    setListState((current) => createAdminRecipeListState(current.pageSize));
    listStatusRef.current?.focus();
  }

  function changeListPage(page: number) {
    setListState((current) => ({ ...current, page }));
    listStatusRef.current?.focus({ preventScroll: true });
    listStatusRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  const resetFormState = () => {
    setEditingRecipe(null);
    setImportedDraft(null);
    setIsDirty(false);
    setConfirmDiscard(false);
    setPendingSave(null);
    setSaveNotice(null);
    setSaveStatus('');
    createIdentity.current = undefined;
    imageUploads.clear();
  };

  // Starta redigering av recept
  const handleStartEdit = (recipe: Recipe) => {
    if (operationLock.busy) return;
    returnTarget.current = { recipeId: recipe.id };
    resetFormState();
    setEditingRecipe(recipe);
    setView('edit');
    void sourceLoader.load();
    scrollPageTo(0);
  };

  // Starta skapande av nytt recept
  const handleStartCreate = () => {
    if (operationLock.busy) return;
    returnTarget.current = 'create';
    resetFormState();
    setView('create');
    scrollPageTo(0);
  };

  // Starta import av recept via länk
  const handleStartImport = () => {
    if (operationLock.busy) return;
    returnTarget.current = 'import';
    resetFormState();
    setView('import');
    scrollPageTo(0);
  };

  // Överför importerad data till receptformuläret för manuell granskning
  const handleImportSuccess = (draft: ImportedRecipeDraft, missingFields: string[], suggestedTagIds: RecipeTagId[]) => {
    if (!isActive.current) return;
    resetFormState();
    setImportedDraft({ id: generateRecipeId(), data: draft, missingFields, suggestedTagIds });
    setView('create');
    scrollPageTo(0);
    showFeedback('Receptinformation har hämtats! Granska och anpassa uppgifterna innan du sparar.');
  };

  const closeForm = (saved = false) => {
    // När en dialog stänger formuläret återställer dialogen fokus.
    focusAfterFormClose.current = saved ? 'saved' : confirmDiscard ? undefined : 'opener';
    resetFormState();
    setView('list');
  };

  const handleCancelForm = () => {
    if (operationLock.busy) return;
    if (isDirty || importedDraft || pendingSave) setConfirmDiscard(true);
    else closeForm();
  };

  const readSaveSnapshot = async () => {
    const recipes = await refreshRecipes();
    const sources = recipes && isActive.current ? await sourceLoader.load() : undefined;
    return { recipes, sources };
  };

  const finishSave = async (saved: Recipe, isCreate: boolean) => {
    let imageNotice = '';
    const oldPath = editingRecipe && getRecipeImagePath(editingRecipe.imageUrl);
    if (oldPath && editingRecipe?.imageUrl !== saved.imageUrl) {
      try { await confirmRecipeImageDetachment(oldPath, saved.id, saved.imageUrl); }
      catch { imageNotice = ' Den tidigare bilden behöver granskas i Bildhantering.'; }
    }
    if (!isActive.current) return;
    closeForm(true);
    showFeedback(
      (isCreate ? `Receptet ”${saved.title}” har skapats!` : `Receptet ”${saved.title}” har uppdaterats!`) + imageNotice,
      SAVE_FEEDBACK_MS,
    );
  };

  const handleSave = async (data: RecipeWriteData, acknowledgedTitle?: string, image?: OptimizedRecipeImage): Promise<RecipeFormIssue[]> => {
    if (pendingSave || !operationLock.acquire()) return [];
    setIsSubmitting(true);
    setSaveNotice(null);
    const editId = editingRecipe?.id;

    try {
      return await withRecipeSaveLock(async () => {
        if (!isActive.current) return [];
        if (!editingRecipe && !createIdentity.current) {
          createIdentity.current = { id: generateRecipeId(), createdAt: new Date().toISOString() };
        }
        const identity = editingRecipe ?? createIdentity.current;
        if (!identity) return [{ message: 'Receptet kunde inte förberedas. Försök igen.' }];
        if (!image) imageUploads.clear();
        const result = await runRecipeSave({
          data, id: identity.id, createdAt: identity.createdAt, editingRecipe: editingRecipe ?? undefined,
          image, acknowledgedTitle, requestedUrl: importedDraft?.data.requestedUrl,
        }, {
          read: readSaveSnapshot,
          isActive: () => isActive.current,
          upload: chosenImage => imageUploads.resolve(chosenImage, () => setSaveStatus('Laddar upp bilden…')),
          write: finalData => editId ? updateRecipe(editId, finalData) : addRecipe(finalData, identity.id, identity.createdAt),
          status: setSaveStatus,
        });
        if (!isActive.current) return [];
        if (result.kind === 'issues') return result.issues;
        if (result.kind === 'saved') {
          await finishSave(result.recipe, !editId);
          if (!image && data.importedFromUrl) void sourceLoader.load();
        } else if (result.kind === 'pending') {
          setPendingSave(result.pending);
          setSaveNotice('Sparningen kunde inte verifieras. Kontrollera sparningen innan du fortsätter.');
        }
        return [];
      }, [{ message: 'En annan sparning pågår. Försök igen när den är klar.' }]);
    } catch (error) {
      if (!isActive.current) return [];
      const message = error instanceof RecipeServiceError || error instanceof RecipeImageUploadError
        ? error.message : 'Det gick inte att spara receptet. Försök igen.';
      return [{ field: message.includes('(slug)') ? 'slug' : undefined, message }];
    } finally {
      operationLock.release();
      if (isActive.current) {
        setIsSubmitting(false);
        setSaveStatus('');
      }
    }
  };

  const handleCheckSave = async () => {
    if (!pendingSave || !operationLock.acquire()) return;
    setIsSubmitting(true);
    setSaveNotice(null);
    setSaveStatus('Kontrollerar sparningen…');
    try {
      const snapshot = await readSaveSnapshot();
      if (!isActive.current) return;
      const result = checkRecipeSaveResult(pendingSave.expected, snapshot.recipes, snapshot.sources);
      if (result === 'match') {
        await finishSave(pendingSave.expected.recipe, pendingSave.isCreate);
      } else if (result === 'missing' && pendingSave.isCreate && !pendingSave.confirmed) {
        // Ett uttryckligt nytt försök använder samma recept-ID, tidpunkt och eventuellt uppladdad bild.
        setPendingSave(null);
        setSaveNotice('Receptet hittades inte. Du kan välja Skapa recept för att försöka igen.');
      } else if (result === 'unavailable') {
        setSaveNotice('Receptuppgifterna kunde inte kontrolleras. Försök kontrollera sparningen igen.');
      } else {
        setSaveNotice('Det sparade receptet kunde inte bekräftas med de förväntade uppgifterna. Kontrollera igen eller öppna det aktuella receptet från listan.');
      }
    } catch {
      if (isActive.current) {
        setSaveNotice('Receptlistan kunde inte kontrolleras. Försök kontrollera sparningen igen.');
      }
    } finally {
      operationLock.release();
      if (isActive.current) {
        setIsSubmitting(false);
        setSaveStatus('');
      }
    }
  };

  // Bekräfta radering (håller dialogen öppen med felmeddelande om raderingen misslyckas)
  const confirmDeletedImage = async (recipe: Recipe, currentRecipes?: Recipe[]) => {
    const path = getRecipeImagePath(recipe.imageUrl);
    if (!path) return '';
    try {
      const recipes = currentRecipes ?? await refreshRecipes();
      const currentSources = recipes && isActive.current ? await sourceLoader.load() : undefined;
      if (!recipes || !currentSources || recipes.some(row => row.id === recipe.id) || currentSources.some(source => source.recipeId === recipe.id)) throw new Error('Unconfirmed');
      await confirmRecipeImageDetachment(path, recipe.id);
      return '';
    } catch { return ' Den tidigare bilden behöver granskas i Bildhantering.'; }
  };

  const handleConfirmDelete = async () => {
    if (!deletingRecipe || !operationLock.acquire()) return;
    setIsDeleting(true);

    try {
      if (deleteError) {
        const currentRecipes = await refreshRecipes();
        if (!isActive.current) return;
        if (!currentRecipes) {
          setDeleteError('Receptlistan kunde inte kontrolleras. Försök igen.');
          return;
        }
        if (!currentRecipes.some((recipe) => recipe.id === deletingRecipe.id)) {
          const imageNotice = await confirmDeletedImage(deletingRecipe, currentRecipes);
          if (!isActive.current) return;
          setDeletingRecipe(null);
          showFeedback('Receptet finns inte längre i receptlistan.' + imageNotice);
          void sourceLoader.load();
          return;
        }
      }
      setDeleteError(null);
      const deletedTitle = deletingRecipe.title;
      await deleteRecipe(deletingRecipe.id);
      if (!isActive.current) return;
      const imageNotice = await confirmDeletedImage(deletingRecipe);
      if (!isActive.current) return;
      setDeletingRecipe(null);
      showFeedback(`Receptet "${deletedTitle}" raderades.` + imageNotice);
      void sourceLoader.load();
    } catch (err) {
      if (isActive.current) setDeleteError(
        err instanceof RecipeServiceError ? err.message : 'Det gick inte att radera receptet. Försök igen.'
      );
    } finally {
      operationLock.release();
      if (isActive.current) setIsDeleting(false);
    }
  };

  const recipesWarning = recipesError && (
    <div className={styles.warningBanner} role="alert">
      <span aria-hidden="true">⚠️</span>
      <div>
        <strong>Kunde inte hämta recept:</strong> {recipesError}{' '}
        <button
          type="button"
          className={styles.resetButton}
          onClick={() => void refreshRecipes()}
        >
          Försök igen
        </button>
      </div>
    </div>
  );

  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.header}>
        <div className={styles.titleRow}>
          <h1 className={styles.title} ref={titleRef} tabIndex={-1}>Receptadministration</h1>

          {view !== 'list' && (
            <button
              type="button"
              className={styles.resetButton}
              onClick={(event) => {
                event.currentTarget.focus();
                handleCancelForm();
              }}
              disabled={isSubmitting}
            >
              ← Tillbaka till receptlistan
            </button>
          )}
        </div>

        <div className={feedback ? styles.feedback : 'visually-hidden'} role="status" aria-atomic="true">
          {feedback && (
            <span key={feedback.id}><span aria-hidden="true">✓ </span>{feedback.message}</span>
          )}
        </div>

        {/* Informationsruta om säkerhet och datalagring i Supabase */}
        <div className={styles.noticeBanner}>
          <span className={styles.noticeIcon} aria-hidden="true">
            ℹ️
          </span>
          <div>
            <strong>Ansluten till Supabase:</strong> Recept och eventuella interna receptkällor
            lagras permanent i Supabase med PostgreSQL och Row Level Security (RLS). Endast
            inloggad administratör kan skapa, redigera och radera recept.
          </div>
        </div>

        {view !== 'list' && recipesWarning}
        {(view === 'list' || view === 'import') && sources.status === 'error' && (
          <div className={styles.warningBanner} role="alert">
            <p>Privata receptkällor kunde inte hämtas.</p>
            <button type="button" className={styles.resetButton} onClick={() => void sourceLoader.load()}>
              Försök igen
            </button>
          </div>
        )}
      </header>

      {/* Importvy */}
      {view === 'import' && (
        <RecipeImportPanel
          onImported={handleImportSuccess}
          onCancel={handleCancelForm}
        />
      )}

      {/* Formulärvy (Skapa eller Redigera) */}
      {view === 'create' && (
        <section aria-labelledby="form-heading">
          <h2 id="form-heading" className={styles.formHeading}>
            {importedDraft ? 'Granska importerat recept' : 'Skapa nytt recept'}
          </h2>

          {importedDraft && importedDraft.missingFields.length > 0 && (
            <div className={styles.warningBanner} role="status">
              <span aria-hidden="true">ℹ️</span>
              <div>
                <strong>Information att komplettera:</strong> Följande uppgifter kunde inte hämtas
                automatiskt från länken: {importedDraft.missingFields.join(', ')}. Fyll i dem nedan innan du
                sparar.
              </div>
            </div>
          )}

          {saveNotice && <p className={styles.warningBanner} role="status">{saveNotice}</p>}
          {pendingSave && (
            <Button type="button" onClick={() => void handleCheckSave()} disabled={isSubmitting}>
              {isSubmitting ? 'Kontrollerar sparningen…' : 'Kontrollera sparningen'}
            </Button>
          )}
          <RecipeForm
            key={importedDraft?.id ?? 'new-recipe'}
            initialData={importedDraft?.data}
            requestedUrl={importedDraft?.data.requestedUrl}
            suggestedTagIds={importedDraft?.suggestedTagIds}
            recipes={recipes}
            sources={sources}
            onRetrySources={() => void sourceLoader.load()}
            onSubmit={handleSave}
            onDirtyChange={setIsDirty}
            onCancel={handleCancelForm}
            isSubmitting={isSubmitting}
            saveStatus={saveStatus}
            saveBlocked={Boolean(pendingSave)}
          />
        </section>
      )}

      {view === 'edit' && editingRecipe && (
        <section aria-labelledby="form-heading">
          <h2 id="form-heading" className={styles.formHeading}>
            Redigera "{editingRecipe.title}"
          </h2>
          {saveNotice && <p className={styles.warningBanner} role="status">{saveNotice}</p>}
          {pendingSave && (
            <Button type="button" onClick={() => void handleCheckSave()} disabled={isSubmitting}>
              {isSubmitting ? 'Kontrollerar sparningen…' : 'Kontrollera sparningen'}
            </Button>
          )}
          <RecipeForm
            key={editingRecipe.id}
            initialData={editingRecipe}
            recipes={recipes}
            sources={sources}
            onRetrySources={() => void sourceLoader.load()}
            onSubmit={handleSave}
            onDirtyChange={setIsDirty}
            onCancel={handleCancelForm}
            isSubmitting={isSubmitting}
            saveStatus={saveStatus}
            saveBlocked={Boolean(pendingSave)}
          />
        </section>
      )}

      {/* Listvy över alla recept */}
      {view === 'images' && <>
      <RecipeImageManagement
        beginOperation={() => {
          if (!operationLock.acquire()) return false;
          setIsSubmitting(true);
          return true;
        }}
        endOperation={() => {
          operationLock.release();
          if (isActive.current) setIsSubmitting(false);
        }}
      />
      <div className={styles.imageBackRow}>
        <button type="button" className={styles.resetButton} onClick={handleCancelForm} disabled={isSubmitting}>
          ← Tillbaka till receptlistan
        </button>
      </div>
      </>}
      {view === 'list' && (
        <>
          <div className={styles.toolbar}>
            <div className={styles.toolbarActions}>
              <Button ref={createButton} variant="primary" onClick={handleStartCreate}>
                + Skapa nytt recept
              </Button>

              <Button ref={importButton} variant="secondary" onClick={handleStartImport}>
                Importera via länk
              </Button>
              <Button ref={imageManagementButton} variant="secondary" onClick={() => {
                if (operationLock.busy) return;
                returnTarget.current = 'images';
                resetFormState();
                setView('images');
                scrollPageTo(0);
              }}>Bildhantering</Button>
            </div>
          </div>

          {recipesWarning}

          <section className={styles.listFilters} aria-label="Filtrera och sortera recept i Admin">
            {hasLoaded && (
              <p className={styles.totalCount} aria-live="polite">Totalt antal sparade recept: <strong>{list.total}</strong></p>
            )}
            <div className={styles.listFilterRow}>
              <div className={styles.listFilterGroup}>
                <label htmlFor="admin-recipe-search">Sök recept</label>
                <input id="admin-recipe-search" className={styles.listFilterInput} type="search" value={listState.query}
                  placeholder="Sök recept eller ingrediens..." onChange={(event) => changeListFilters({ query: event.target.value })} />
              </div>
              <div className={styles.listFilterGroup}>
                <label htmlFor="admin-filter-category">Kategori</label>
                <select id="admin-filter-category" className={styles.listFilterInput} value={listState.category}
                  onChange={(event) => changeListFilters({ category: event.target.value })}>
                  <option value="">Alla kategorier</option>
                  {CATEGORIES.map(({ id, slug, name }) => <option key={id} value={slug}>{name}</option>)}
                </select>
              </div>
              <div className={styles.listFilterGroup}>
                <label htmlFor="admin-filter-sort">Sortera efter</label>
                <select id="admin-filter-sort" className={styles.listFilterInput} value={listState.sort}
                  onChange={(event) => {
                    const option = ADMIN_RECIPE_SORT_OPTIONS.find(({ value }) => value === event.target.value);
                    if (option) changeListFilters({ sort: option.value });
                  }}>
                  {ADMIN_RECIPE_SORT_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
            </div>
            <div ref={listStatusRef} tabIndex={-1} role="group" aria-label="Recepturval i Admin" className={styles.listStatusBar}>
              {hasLoaded && (
                <span className={styles.listCount} aria-live="polite">
                  Visar <strong>{list.first === list.last ? list.last : `${list.first}–${list.last}`}</strong> av {list.filteredCount} recept
                </span>
              )}
              <PageSizeSelect value={listState.pageSize} onChange={(pageSize) => changeListFilters({ pageSize })} />
              <button type="button" className={styles.resetButton} onClick={resetListFilters}>Återställ filter</button>
            </div>
          </section>

          {fetchStatus === 'loading' ? (
            <p role="status" aria-busy="true">
              Hämtar recept från databasen...
            </p>
          ) : !hasLoaded ? null : fetchStatus === 'ready' && recipes.length === 0 ? (
            <p role="status">Det finns inga recept i databasen ännu.</p>
          ) : list.filteredCount === 0 ? (recipes.length > 0 ? (
            <p role="status" className={styles.emptyState}>Inga recept matchar din sökning eller dina filter.</p>
          ) : null) : (
            <>
            <Pagination page={list.page} pageCount={list.pageCount} onPageChange={changeListPage} label="Receptsidor överst i Admin" />
            {tableOverflows && (
              <p id="recipe-table-scroll-hint" className={styles.tableHint}>
                Rulla åt sidan för att se alla kolumner. Använd piltangenterna när tabellen har fokus.
              </p>
            )}
            <div
              ref={observeRecipeTable}
              className={styles.tableContainer}
              role="region"
              aria-label="Recepttabell"
              aria-describedby={tableOverflows ? 'recipe-table-scroll-hint' : undefined}
              tabIndex={tableOverflows ? 0 : undefined}
            >
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.th}>Recept</th>
                  <th className={styles.th}>Kategori</th>
                  <th className={styles.th}>Tid</th>
                  <th className={styles.th}>Portioner</th>
                  <th className={styles.th}>Utvalt</th>
                  <th className={styles.th}>Åtgärder</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((recipe) => (
                  <tr key={recipe.id} className={styles.tr}>
                    <td className={styles.td}>
                      <div className={styles.recipeCell}>
                        <img
                          src={recipe.imageUrl}
                          alt=""
                          className={styles.thumbnail}
                          loading="lazy"
                          width="56"
                          height="40"
                        />
                        <Link to={`/recept/${recipe.slug}`} className={styles.recipeTitle}>
                          {recipe.title}
                        </Link>
                      </div>
                    </td>

                    <td className={styles.td}>
                      <span className={styles.badgeCategory}>{recipe.category}</span>
                    </td>

                    <td className={styles.td}>{recipe.totalTimeMinutes} min</td>

                    <td className={styles.td}>{recipe.servings} port</td>

                    <td className={styles.td}>
                      {recipe.isFeatured ? (
                        <span className={styles.badgeFeatured}>★ Utvald</span>
                      ) : (
                        <span className={styles.mutedText}>Nej</span>
                      )}
                    </td>

                    <td className={styles.td}>
                      <div className={styles.actionButtons}>
                        <button
                          type="button"
                          className={styles.editButton}
                          id={`admin-edit-${recipe.id}`}
                          onClick={() => handleStartEdit(recipe)}
                          aria-label={`Redigera ${recipe.title}`}
                        >
                          Redigera
                        </button>

                        <button
                          type="button"
                          className={styles.deleteButton}
                          onClick={(event) => {
                            event.currentTarget.focus();
                            setDeleteError(null);
                            setDeletingRecipe(recipe);
                          }}
                          aria-label={`Radera ${recipe.title}`}
                        >
                          Radera
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
            <Pagination page={list.page} pageCount={list.pageCount} onPageChange={changeListPage} label="Receptsidor nederst i Admin" />
            </>
          )}
        </>
      )}

      {confirmDiscard && (
        <ConfirmDialog
          isOpen
          title={importedDraft ? 'Osparat importerat utkast' : 'Osparade ändringar'}
          message={importedDraft
            ? 'Det importerade utkastet har inte sparats. Vill du lämna formuläret och kasta utkastet?'
            : 'Du har ändringar som inte har sparats. Vill du lämna formuläret ändå?'}
          confirmLabel="Lämna utan att spara"
          cancelLabel="Fortsätt redigera"
          initialFocus="cancel"
          onRestoreFallbackFocus={restoreFormFocus}
          onConfirm={() => closeForm()}
          onCancel={() => setConfirmDiscard(false)}
        />
      )}

      {/* Bekräftelsedialog vid radering */}
      {deletingRecipe && (
        <ConfirmDialog
          isOpen={Boolean(deletingRecipe)}
          title="Radera recept"
          message={`Är du säker på att du vill radera receptet "${deletingRecipe.title}"? Denna åtgärd kan inte ångras.`}
          confirmLabel="Ja, radera receptet"
          cancelLabel="Avbryt"
          variant="danger"
          onRestoreFallbackFocus={restoreListFocus}
          isLoading={isDeleting}
          errorMessage={deleteError}
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => {
            if (!operationLock.busy) {
              setDeleteError(null);
              setDeletingRecipe(null);
            }
          }}
        />
      )}
    </div>
  );
}
