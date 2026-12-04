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
  const { recipes, addRecipe, updateRecipe, deleteRecipe, resetToDefaultRecipes } = useRecipes();

  // Vy-tillstånd: 'list' (receptöversikt), 'create' (skapa nytt), 'edit' (redigera) eller 'import'
  const [view, setView] = useState<'list' | 'create' | 'edit' | 'import'>('list');
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [importedDraft, setImportedDraft] = useState<ImportedRecipeDraft | null>(null);
  const [importMissingFields, setImportMissingFields] = useState<string[]>([]);
  const [duplicateRecipe, setDuplicateRecipe] = useState<Recipe | null>(null);
  const [deletingRecipe, setDeletingRecipe] = useState<Recipe | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const showFeedback = (msg: string) => {
    setFeedbackMessage(msg);
    setTimeout(() => setFeedbackMessage(null), 5000);
  };

  const resetFormState = () => {
    setEditingRecipe(null);
    setImportedDraft(null);
    setImportMissingFields([]);
    setDuplicateRecipe(null);
  };

  // Starta redigering av recept
  const handleStartEdit = (recipe: Recipe) => {
    resetFormState();
    setEditingRecipe(recipe);
    setView('edit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Starta skapande av nytt recept
  const handleStartCreate = () => {
    resetFormState();
    setView('create');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Starta import av recept via länk
  const handleStartImport = () => {
    resetFormState();
    setView('import');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Överför importerad data till receptformuläret för manuell granskning
  const handleImportSuccess = (draft: ImportedRecipeDraft, missingFields: string[]) => {
    const duplicate = findDuplicateRecipe(draft, recipes);
    setEditingRecipe(null);
    setImportedDraft(draft);
    setImportMissingFields(missingFields);
    setDuplicateRecipe(duplicate);
    setView('create');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showFeedback('Receptinformation har hämtats! Granska och anpassa uppgifterna innan du sparar.');
  };

  const handleCancelForm = () => {
    resetFormState();
    setView('list');
  };

  // Spara nytt recept
  const handleCreateSubmit = (data: Omit<Recipe, 'id' | 'createdAt'>) => {
    const created = addRecipe(data);
    resetFormState();
    setView('list');
    showFeedback(`Receptet "${created.title}" har skapats!`);
  };

  // Uppdatera befintligt recept
  const handleEditSubmit = (data: Omit<Recipe, 'id' | 'createdAt'>) => {
    if (!editingRecipe) return;
    updateRecipe(editingRecipe.id, data);
    setView('list');
    setEditingRecipe(null);
    showFeedback(`Receptet "${data.title}" har uppdaterats!`);
  };

  // Bekräfta radering
  const handleConfirmDelete = () => {
    if (!deletingRecipe) return;
    deleteRecipe(deletingRecipe.id);
    showFeedback(`Receptet "${deletingRecipe.title}" raderades.`);
    setDeletingRecipe(null);
  };

  const handleReset = () => {
    if (window.confirm('Vill du återställa alla recept till startläget? Egna ändringar raderas.')) {
      resetToDefaultRecipes();
      showFeedback('Receptsamlingen har återställts till standardrecepten.');
    }
  };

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
            >
              ← Tillbaka till receptlistan
            </button>
          )}
        </div>

        {/* Informationsruta om säkerhet och prototypstatus */}
        <div className={styles.noticeBanner}>
          <span className={styles.noticeIcon} aria-hidden="true">
            ℹ️
          </span>
          <div>
            <strong>Lokal utvecklingsprototyp:</strong> Denna administrationspanel använder för
            närvarande webbläsarens <code>localStorage</code>. I den slutgiltiga versionen ska ett
            säkert inloggningssystem och en databas (som Supabase) kopplas på för att skydda
            administratörsfunktionerna.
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

            <button type="button" className={styles.resetButton} onClick={handleReset}>
              Återställ exempelrecept
            </button>
          </div>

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
                          onClick={() => setDeletingRecipe(recipe)}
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
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeletingRecipe(null)}
        />
      )}
    </div>
  );
}
