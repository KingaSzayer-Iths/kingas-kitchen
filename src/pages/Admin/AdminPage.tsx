// src/pages/Admin/AdminPage.tsx
// Administrationspanel för att hantera receptsamlingen (Skapa, Redigera, Radera)
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useRecipes } from '../../context/RecipeContext';
import RecipeForm from '../../components/RecipeForm/RecipeForm';
import RecipeImportPanel from '../../components/RecipeImportPanel/RecipeImportPanel';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog';
import Button from '../../components/Button/Button';
import { findDuplicateRecipe, type ImportedRecipeDraft } from '../../utils/recipeImportParser';
import type { Recipe } from '../../types/recipe';
import styles from './AdminPage.module.css';

export default function AdminPage() {
  const {
    recipes,
    isLoading,
    error: recipesError,
    refreshRecipes,
    addRecipe,
    updateRecipe,
    deleteRecipe,
  } = useRecipes();

  // Vy-tillstånd: 'list' (receptöversikt), 'create' (skapa nytt), 'edit' (redigera) eller 'import'
  const [view, setView] = useState<'list' | 'create' | 'edit' | 'import'>('list');
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [importedDraft, setImportedDraft] = useState<ImportedRecipeDraft | null>(null);
  const [importMissingFields, setImportMissingFields] = useState<string[]>([]);
  const [duplicateRecipe, setDuplicateRecipe] = useState<Recipe | null>(null);
  const [deletingRecipe, setDeletingRecipe] = useState<Recipe | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const showFeedback = (msg: string) => {
    setActionError(null);
    setFeedbackMessage(msg);
    setTimeout(() => setFeedbackMessage(null), 5000);
  };

  const resetFormState = () => {
    setEditingRecipe(null);
    setImportedDraft(null);
    setImportMissingFields([]);
    setDuplicateRecipe(null);
    setActionError(null);
  };

  // Starta redigering av recept
  const handleStartEdit = (recipe: Recipe) => {
    if (isSubmitting) return;
    resetFormState();
    setEditingRecipe(recipe);
    setView('edit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Starta skapande av nytt recept
  const handleStartCreate = () => {
    if (isSubmitting) return;
    resetFormState();
    setView('create');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Starta import av recept via länk
  const handleStartImport = () => {
    if (isSubmitting) return;
    resetFormState();
    setView('import');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Överför importerad data till receptformuläret för manuell granskning
  const handleImportSuccess = (draft: ImportedRecipeDraft, missingFields: string[]) => {
    const duplicate = findDuplicateRecipe(draft, recipes);
    setEditingRecipe(null);
    setActionError(null);
    setImportedDraft(draft);
    setImportMissingFields(missingFields);
    setDuplicateRecipe(duplicate);
    setView('create');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showFeedback('Receptinformation har hämtats! Granska och anpassa uppgifterna innan du sparar.');
  };

  const handleCancelForm = () => {
    if (isSubmitting) return;
    resetFormState();
    setView('list');
  };

  // Spara nytt recept (inväntar databasbekräftelse och bevarar formuläret vid fel)
  const handleCreateSubmit = async (data: Omit<Recipe, 'id' | 'createdAt'>) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setActionError(null);

    try {
      const created = await addRecipe(data);
      resetFormState();
      setView('list');
      showFeedback(`Receptet "${created.title}" har skapats!`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Det gick inte att spara receptet.'
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Uppdatera befintligt recept (inväntar databasbekräftelse och bevarar formuläret vid fel)
  const handleEditSubmit = async (data: Omit<Recipe, 'id' | 'createdAt'>) => {
    if (!editingRecipe || isSubmitting) return;
    setIsSubmitting(true);
    setActionError(null);

    try {
      await updateRecipe(editingRecipe.id, data);
      resetFormState();
      setView('list');
      showFeedback(`Receptet "${data.title}" har uppdaterats!`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Det gick inte att uppdatera receptet.'
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Bekräfta radering (håller dialogen öppen med felmeddelande om raderingen misslyckas)
  const handleConfirmDelete = async () => {
    if (!deletingRecipe || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);

    try {
      const deletedTitle = deletingRecipe.title;
      await deleteRecipe(deletingRecipe.id);
      setDeletingRecipe(null);
      showFeedback(`Receptet "${deletedTitle}" raderades.`);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Det gick inte att radera receptet.'
      );
    } finally {
      setIsDeleting(false);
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
    <div className="container" style={{ paddingBlock: 'var(--space-2xl)' }}>
      <header className={styles.header}>
        <div className={styles.titleRow}>
          <h1 className={styles.title}>Receptadministration</h1>

          {view !== 'list' && (
            <button
              type="button"
              className={styles.resetButton}
              onClick={handleCancelForm}
              disabled={isSubmitting}
            >
              ← Tillbaka till receptlistan
            </button>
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

        {feedbackMessage && (
          <div
            style={{
              padding: 'var(--space-sm) var(--space-md)',
              backgroundColor: '#e3f3e3',
              color: '#246b24',
              borderRadius: 'var(--radius-sm)',
              fontWeight: 'var(--font-weight-medium)',
            }}
            role="status"
          >
            ✓ {feedbackMessage}
          </div>
        )}

        {actionError && (
          <div className={styles.warningBanner} role="alert">
            <span aria-hidden="true">⚠️</span>
            <div>{actionError}</div>
          </div>
        )}
        {view !== 'list' && recipesWarning}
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
          <h2 id="form-heading" style={{ marginBlockEnd: 'var(--space-md)' }}>
            {importedDraft ? 'Granska importerat recept' : 'Skapa nytt recept'}
          </h2>

          {duplicateRecipe && (
            <div className={styles.warningBanner} role="alert">
              <span aria-hidden="true">⚠️</span>
              <div>
                <strong>Möjlig dubblett:</strong> Det finns redan ett liknande recept i din samling (
                <em>"{duplicateRecipe.title}"</em>). Kontrollera innan du sparar som ett nytt recept.
              </div>
            </div>
          )}

          {importMissingFields.length > 0 && (
            <div className={styles.warningBanner} role="status">
              <span aria-hidden="true">ℹ️</span>
              <div>
                <strong>Information att komplettera:</strong> Följande uppgifter kunde inte hämtas
                automatiskt från länken: {importMissingFields.join(', ')}. Fyll i dem nedan innan du
                sparar.
              </div>
            </div>
          )}

          <RecipeForm
            key={importedDraft ? `import-${importedDraft.importedFromUrl}` : 'new-recipe'}
            initialData={importedDraft}
            onSubmit={handleCreateSubmit}
            onCancel={handleCancelForm}
            isSubmitting={isSubmitting}
          />
        </section>
      )}

      {view === 'edit' && editingRecipe && (
        <section aria-labelledby="form-heading">
          <h2 id="form-heading" style={{ marginBlockEnd: 'var(--space-md)' }}>
            Redigera "{editingRecipe.title}"
          </h2>
          <RecipeForm
            initialData={editingRecipe}
            onSubmit={handleEditSubmit}
            onCancel={handleCancelForm}
            isSubmitting={isSubmitting}
          />
        </section>
      )}

      {/* Listvy över alla recept */}
      {view === 'list' && (
        <>
          <div className={styles.toolbar}>
            <div className={styles.toolbarActions}>
              <Button variant="primary" onClick={handleStartCreate}>
                + Skapa nytt recept
              </Button>

              <Button variant="secondary" onClick={handleStartImport}>
                Importera via länk
              </Button>
            </div>
          </div>

          {recipesWarning}

          {isLoading ? (
            <p role="status" aria-busy="true">
              Hämtar recept från databasen...
            </p>
          ) : !recipesError && recipes.length === 0 ? (
            <p role="status">Det finns inga recept i databasen ännu.</p>
          ) : (
            <div className={styles.tableContainer}>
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
                {recipes.map((recipe) => (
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
                        <span style={{ color: 'var(--color-text-light)' }}>Nej</span>
                      )}
                    </td>

                    <td className={styles.td}>
                      <div className={styles.actionButtons}>
                        <button
                          type="button"
                          className={styles.editButton}
                          onClick={() => handleStartEdit(recipe)}
                          aria-label={`Redigera ${recipe.title}`}
                        >
                          Redigera
                        </button>

                        <button
                          type="button"
                          className={styles.deleteButton}
                          onClick={() => {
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
          )}
        </>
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
          isLoading={isDeleting}
          errorMessage={deleteError}
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => {
            if (!isDeleting) {
              setDeleteError(null);
              setDeletingRecipe(null);
            }
          }}
        />
      )}
    </div>
  );
}
