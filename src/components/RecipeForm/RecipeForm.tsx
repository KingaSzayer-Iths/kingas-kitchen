// src/components/RecipeForm/RecipeForm.tsx
// Formulär för att skapa och redigera recept med dynamiska ingredienser och instruktioner
import { useId, useLayoutEffect, useRef, useState, type FormEvent, type ClipboardEvent } from 'react';
import { CATEGORIES, findCategoryByValue } from '../../data/categories';
import { OCCASIONS, findOccasionByValue, matchesOccasionValue } from '../../data/occasions';
import { recipeTagGroups, recipeTags, type RecipeTagId } from '../../data/tags';
import { generateRecipeId } from '../../context/recipeContextHelpers';
import { createRecipeSlug, findRecipeDuplicates, titleAcknowledgement } from '../../utils/recipeImportParser';
import { isValidRecipeImageUrl } from '../../utils/recipeMapper';
import type { Recipe, RecipeWriteData, RecipeWriteInput, MainCategory, Occasion, Difficulty } from '../../types/recipe';
import type { RecipeSourcesState } from '../../pages/Admin/recipeSources';
import { containsPrivateRecipeUrl, getRecipeTagChanges, prepareRecipeForm, type IngredientInput, type RecipeFormIssue, type RecipeFormValues } from './recipeFormData';
import RecipeImagePicker from './RecipeImagePicker';
import RecipeImage from '../RecipeImage/RecipeImage';
import { useRecipeImageDraft } from './useRecipeImageDraft';
import { getTransferImage, shouldHandleImagePaste, type RecipeImageInput } from '../../utils/recipeImageInput';
import type { OptimizedRecipeImage } from '../../utils/recipeImageOptimization';
import { RECIPE_IMAGE_PLACEHOLDER, RECIPE_IMAGE_PLACEHOLDER_ALT } from '../../utils/recipeImageReference';
import styles from './RecipeForm.module.css';

interface RecipeFormProps {
  initialData?: Partial<RecipeWriteInput> | null;
  recipes: Recipe[];
  sources: RecipeSourcesState;
  requestedUrl?: string;
  suggestedTagIds?: readonly RecipeTagId[];
  onRetrySources: () => void;
  onSubmit: (recipeData: RecipeWriteData, acknowledgedTitle?: string, image?: OptimizedRecipeImage) => Promise<RecipeFormIssue[]>;
  onDirtyChange: (dirty: boolean) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
  saveBlocked?: boolean;
  saveStatus?: string;
}

export default function RecipeForm({
  initialData,
  recipes,
  sources,
  requestedUrl,
  suggestedTagIds = [],
  onRetrySources,
  onSubmit,
  onDirtyChange,
  onCancel,
  isSubmitting = false,
  saveBlocked = false,
  saveStatus = '',
}: RecipeFormProps) {
  // Endast befintliga sparade recept har id; importerade utkast behandlas som nya recept
  const isEditing = Boolean(initialData?.id);
  const isImported = Boolean(initialData?.importedFromUrl);
  const importTagSuggestions = !isEditing && isImported ? suggestedTagIds : [];
  const fieldPrefix = useId();
  const summaryRef = useRef<HTMLDivElement>(null);
  const submitLock = useRef(false);
  const active = useRef(false);

  // Formulärfält
  const [title, setTitle] = useState(initialData?.title ?? '');
  const [slug, setSlug] = useState(initialData?.slug ?? '');
  const [slugWasEdited, setSlugWasEdited] = useState(false);
  const [description, setDescription] = useState(initialData?.description || '');
  const [category, setCategory] = useState<MainCategory | ''>(initialData?.category ?? '');
  const [subcategory, setSubcategory] = useState(initialData?.subcategory ?? '');
  const [selectedOccasions, setSelectedOccasions] = useState<Occasion[]>(
    !isEditing && isImported ? [] : initialData?.occasions ?? ['Vardagsmiddag']
  );
  const [initialTagIds] = useState<RecipeTagId[]>(() =>
    isEditing ? [...(initialData?.tagIds ?? [])] : []
  );
  const [selectedTagIds, setSelectedTagIds] = useState<RecipeTagId[]>(initialTagIds);
  const [prepTimeMinutes, setPrepTimeMinutes] = useState(String(initialData?.prepTimeMinutes ?? (isImported ? '' : 15)));
  const [cookTimeMinutes, setCookTimeMinutes] = useState(String(initialData?.cookTimeMinutes ?? (isImported ? '' : 20)));
  const [servings, setServings] = useState(String(initialData?.servings ?? (isImported ? '' : 4)));
  const [difficulty, setDifficulty] = useState<Difficulty>(initialData?.difficulty ?? 'Lätt');
  const [imageUrl, setImageUrl] = useState(
    initialData
      ? initialData.imageUrl || ''
      : 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=1000&q=80'
  );
  const [imageAlt, setImageAlt] = useState(initialData?.imageAlt || '');
  const [originalImage] = useState({ url: imageUrl, alt: imageAlt });
  const imageDraft = useRecipeImageDraft();
  const hasImageDraft = Boolean(imageDraft.image || imageDraft.processing);
  const [isFeatured, setIsFeatured] = useState(initialData?.isFeatured || false);
  const [servingTips, setServingTips] = useState(initialData?.servingTips || '');
  const [tips, setTips] = useState(initialData?.tips ?? '');

  // Dynamiska ingredienser
  const [ingredients, setIngredients] = useState<IngredientInput[]>(() =>
    initialData?.ingredients?.length
      ? initialData.ingredients.map((ingredient, index) => ({
          ...ingredient, rowId: String(index), amount: String(ingredient.amount ?? ''),
        }))
      : [
          { id: 'ing-1', rowId: '0', name: '', amount: '', unit: '' },
          { id: 'ing-2', rowId: '1', name: '', amount: '', unit: '' },
        ]
  );
  const nextRow = useRef(ingredients.length);

  // Dynamiska instruktioner
  const [instructionRows, setInstructionRows] = useState(() =>
    (initialData?.instructions?.length ? initialData.instructions : ['', '']).map((text, index) => ({
      id: index,
      text,
      saved: isEditing && index < (initialData?.instructions?.length ?? 0),
    }))
  );
  const nextInstructionId = useRef(instructionRows.length);

  const [errors, setErrors] = useState<RecipeFormIssue[]>([]);
  const [acknowledgedTitle, setAcknowledgedTitle] = useState<string>();
  const sourceUrl = initialData?.importedFromUrl ??
    (sources.status === 'ready' && isEditing
      ? sources.sources.find((source) => source.recipeId === initialData?.id)?.importedFromUrl
      : undefined);
  const draftUrls = [initialData?.importedFromUrl, requestedUrl].filter((url): url is string => Boolean(url));
  const loadedSources = sources.status === 'ready' ? sources.sources : undefined;
  const values: RecipeFormValues = {
    title, slug, description, category, subcategory, occasions: selectedOccasions,
    ...getRecipeTagChanges(initialTagIds, selectedTagIds),
    prepTimeMinutes, cookTimeMinutes, servings, difficulty, imageUrl, imageAlt,
    isFeatured, ingredients, instructions: instructionRows.map((row) => row.text), servingTips, tips,
    defaultRating: isEditing ? initialData?.defaultRating : initialData?.defaultRating ?? 5,
    ...(isImported ? { importedFromUrl: initialData?.importedFromUrl } : {}),
  };
  const snapshot = JSON.stringify(values);
  const [initialSnapshot] = useState(snapshot);
  const dirty = snapshot !== initialSnapshot || hasImageDraft;
  const duplicates = findRecipeDuplicates(
    values, recipes, loadedSources, initialData?.id
  );
  const titleConfirmation = duplicates.title ? titleAcknowledgement(duplicates.title, title) : undefined;
  if (acknowledgedTitle !== undefined && acknowledgedTitle !== titleConfirmation) {
    setAcknowledgedTitle(undefined);
  }
  const slugConflict = duplicates.slug ? 'Den här sluggen används redan av ett annat recept.' : undefined;

  useLayoutEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  useLayoutEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  useLayoutEffect(() => {
    const summary = summaryRef.current;
    if (!summary || errors.length === 0) return;

    // Följ formulärets ordning även när flera fel rapporteras samtidigt.
    const firstInvalid = errors.some(({ field }) => field) && summary.closest('form')?.querySelector<HTMLElement>(
      ':is(input:not([type="hidden"]), select, textarea):not(:disabled):is([aria-invalid="true"], [aria-invalid="true"] *)',
    );
    const target = firstInvalid || summary;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'center', behavior: 'instant' });
  }, [errors]);

  function fieldError(...fields: string[]) {
    const descriptions = errors.flatMap((error, index) =>
      error.field && fields.includes(error.field) ? [`${fieldPrefix}-error-${index}`] : []
    );
    return {
      'aria-invalid': descriptions.length > 0 || undefined,
      'aria-describedby': descriptions.join(' ') || undefined,
    };
  }

  // När kategori ändras, uppdatera tillgängliga underkategorier automatiskt
  const handleCategoryChange = (newValue: string) => {
    const nextCategory = findCategoryByValue(newValue);
    setCategory(nextCategory?.value ?? '');
    if (!nextCategory?.subcategoryOptions.some(({ value }) => value === subcategory)) {
      setSubcategory('');
    }
  };

  // Uppdatera slug automatiskt om man skriver titel i nytt recept
  const handleTitleChange = (newTitle: string) => {
    setTitle(newTitle);
    setAcknowledgedTitle(undefined);
    if (!isEditing && !slugWasEdited) {
      setSlug(createRecipeSlug(newTitle));
    }
  };

  // Tillfällen checkbox-hantering
  const toggleOccasion = (occasion: (typeof OCCASIONS)[number]) => {
    setSelectedOccasions((previous) => {
      const remaining = previous.filter((value) => !matchesOccasionValue(occasion, value));
      return remaining.length < previous.length ? remaining : [...previous, occasion.value];
    });
  };

  const toggleTag = (tagId: RecipeTagId) => {
    setSelectedTagIds((previous) => previous.includes(tagId)
      ? previous.filter((id) => id !== tagId)
      : [...previous, tagId]);
  };

  // Ingrediensrader
  const handleIngredientChange = (index: number, field: 'name' | 'amount' | 'unit', value: string) => {
    setIngredients((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const addIngredientRow = () => {
    const row: IngredientInput = {
      id: generateRecipeId(), rowId: String(nextRow.current++), name: '', amount: '', unit: '',
    };
    setIngredients((prev) => [
      ...prev,
      row,
    ]);
  };

  const removeIngredientRow = (index: number) => {
    if (ingredients.length <= 1) return;
    setIngredients((prev) => prev.filter((_, i) => i !== index));
  };

  // Instruktionsrader
  const handleInstructionChange = (index: number, value: string) => {
    setInstructionRows((prev) => prev.map((row, position) => position === index ? { ...row, text: value } : row));
  };

  const addInstructionRow = () => {
    const row = { id: nextInstructionId.current++, text: '', saved: false };
    setInstructionRows((prev) => [...prev, row]);
  };

  const removeInstructionRow = (index: number) => {
    if (instructionRows.length <= 1) return;
    setInstructionRows((prev) => prev.filter((_, i) => i !== index));
  };

  async function selectImage(input: RecipeImageInput, fromClipboard = false) {
    if (submitLock.current || isSubmitting || saveBlocked) return;
    if (await imageDraft.choose(input, fromClipboard)) {
      setImageAlt(current => current === RECIPE_IMAGE_PLACEHOLDER_ALT ? '' : current);
    }
  }

  function handleImagePaste(event: ClipboardEvent<HTMLFormElement>) {
    if (event.defaultPrevented || submitLock.current || isSubmitting || saveBlocked ||
      !shouldHandleImagePaste(event.target, event.clipboardData)) return;
    event.preventDefault();
    void selectImage(() => getTransferImage(event.clipboardData));
  }

  // Formulärvalidering och submit
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitLock.current || isSubmitting || saveBlocked || imageDraft.isProcessing()) return;
    submitLock.current = true;
    const chosenImage = imageDraft.getImage();
    try {
      const prepared = prepareRecipeForm(values, {
        hasLocalImage: Boolean(chosenImage),
        initialTips: isEditing ? initialData?.tips ?? null : undefined,
        privateUrls: draftUrls,
        savedIngredientIds: isEditing ? new Set(initialData?.ingredients?.map((row) => row.id)) : undefined,
        savedInstructionIndexes: new Set(instructionRows.flatMap((row, index) => row.saved ? [index] : [])),
        existingClassification: isEditing && initialData?.category && initialData.subcategory !== undefined
          ? {
              category: initialData.category,
              subcategory: initialData.subcategory,
              occasions: initialData.occasions ?? [],
            }
          : undefined,
      });
      if (prepared.issues) {
        setErrors(prepared.issues);
        return;
      }
      setErrors([]);
      const issues = await onSubmit(prepared.data, acknowledgedTitle, chosenImage ?? undefined);
      if (active.current) setErrors(issues);
    } catch {
      if (active.current) setErrors([{ message: 'Ett oväntat fel uppstod när receptet skulle sparas. Försök igen.' }]);
    } finally {
      submitLock.current = false;
    }
  };

  const currentCategoryInfo = findCategoryByValue(category);
  const currentSubcategory = currentCategoryInfo?.subcategoryOptions.some(({ value }) => value === subcategory);
  const legacySubcategory = currentCategoryInfo?.legacySubcategories.find(({ value }) => value === subcategory);
  const unknownOccasions = [...new Set(selectedOccasions.filter((value) =>
    !findOccasionByValue(value)
  ))];
  const slugFieldError = fieldError('slug');
  const tagFieldError = fieldError('tagIds');
  const sourceIssue = fieldError('importedFromUrl');
  const sourceDescription = ['recipe-source-help', 'recipe-source-status', sourceIssue['aria-describedby']]
    .filter(Boolean).join(' ');
  const showImagePreview = isValidRecipeImageUrl(imageUrl.trim()) &&
    (loadedSources !== undefined || !/^https?:\/\//i.test(imageUrl.trim())) &&
    !containsPrivateRecipeUrl(imageUrl, [...draftUrls, ...(loadedSources?.map((source) => source.importedFromUrl) ?? [])]);
  const slugErrorDescription = [slugFieldError['aria-describedby'], slugConflict ? 'recipe-slug-conflict' : undefined]
    .filter(Boolean).join(' ');

  return (
    <form className={styles.form} onSubmit={handleSubmit} onPaste={handleImagePaste} noValidate>
      {errors.length > 0 && (
        <div className={styles.errorBox} role="alert" tabIndex={-1} ref={summaryRef}>
          <strong>Vänligen åtgärda följande fel:</strong>
          <ul className={styles.errorList}>
            {errors.map((error, index) => (
              <li key={index} id={error.field ? `${fieldPrefix}-error-${index}` : undefined}>
                {error.message}
              </li>
            ))}
          </ul>
        </div>
      )}
      <fieldset className={styles.formFields} disabled={isSubmitting || saveBlocked} aria-label="Receptuppgifter">

        {/* Grundinformation */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>1. Grundinformation</h2>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.fieldGroup}>
              <label htmlFor="recipe-title" className={styles.label}>
                Titel <span className={styles.required}>*</span>
              </label>
              <input
                id="recipe-title"
                type="text"
                className={styles.input}
                value={title}
                {...fieldError('title')}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="t.ex. Krämig kycklingpasta"
                required
              />
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="recipe-slug" className={styles.label}>
                URL-adress (Slug)
              </label>
              <input
                id="recipe-slug"
                type="text"
                className={styles.input}
                value={slug}
                onChange={(e) => {
                  setSlugWasEdited(true);
                  setSlug(e.target.value);
                }}
                placeholder="kramig-kycklingpasta"
                aria-invalid={Boolean(slugConflict) || slugFieldError['aria-invalid']}
                aria-describedby={slugErrorDescription || undefined}
              />
              {slugConflict && <p id="recipe-slug-conflict" className={styles.fieldError}>{slugConflict}</p>}
            </div>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="recipe-desc" className={styles.label}>
              Kort beskrivning <span className={styles.required}>*</span>
            </label>
            <textarea
              id="recipe-desc"
              className={styles.textarea}
              value={description}
              {...fieldError('description')}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Beskriv receptets smaker, tillagning eller sammanhang..."
              required
            />
          </div>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.fieldGroup}>
              <label htmlFor="recipe-image" className={styles.label}>
                Bild-URL <span className={styles.required}>*</span>
              </label>
              <input
                id="recipe-image"
                type="text"
                inputMode="url"
                className={styles.input}
                value={imageUrl}
                {...fieldError('imageUrl')}
                onChange={(e) => {
                  setImageUrl(e.target.value);
                  if (imageAlt === RECIPE_IMAGE_PLACEHOLDER_ALT && e.target.value !== RECIPE_IMAGE_PLACEHOLDER) setImageAlt('');
                }}
                placeholder="https://images.unsplash.com/..."
                disabled={hasImageDraft}
                required
              />
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="recipe-image-alt" className={styles.label}>
                Bildens alt-text (för tillgänglighet)
              </label>
              <input
                id="recipe-image-alt"
                type="text"
                className={styles.input}
                value={imageAlt}
                {...fieldError('imageAlt')}
                onChange={(e) => setImageAlt(e.target.value)}
                placeholder="Beskriv matbilden kortfattat..."
              />
            </div>
          </div>

          <RecipeImagePicker draft={imageDraft} imageAlt={imageAlt}
            existingPreview={showImagePreview && !imageDraft.image && (
              <div className={styles.imagePreviewBox}>
                <span className={styles.label}>Förhandsgranskning av bild:</span>
                <RecipeImage
                  src={imageUrl}
                  alt={imageAlt || 'Förhandsgranskning'}
                  className={styles.previewImage}
                  loading="eager"
                  fallbackSrc={RECIPE_IMAGE_PLACEHOLDER}
                  fallbackAlt="Reservbild – receptbilden kunde inte laddas"
                />
              </div>
            )}
            canRemove={hasImageDraft || imageUrl !== RECIPE_IMAGE_PLACEHOLDER}
            changed={hasImageDraft || imageUrl !== originalImage.url || imageAlt !== originalImage.alt}
            onRemove={() => { imageDraft.clear(); setImageUrl(RECIPE_IMAGE_PLACEHOLDER); setImageAlt(RECIPE_IMAGE_PLACEHOLDER_ALT); }}
            onUndo={() => { imageDraft.clear(); setImageUrl(originalImage.url); setImageAlt(originalImage.alt); }}
            onSelectImage={selectImage}
            disabled={isSubmitting || saveBlocked}
          />
        </section>

        {/* Kategorier & Tillfällen */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>2. Kategori & Tillfällen</h2>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.fieldGroup}>
              <label htmlFor="recipe-category" className={styles.label}>
                Huvudkategori <span className={styles.required}>*</span>
              </label>
              <select
                id="recipe-category"
                className={styles.select}
                value={category}
                required
                {...fieldError('category')}
                onChange={(e) => handleCategoryChange(e.target.value)}
              >
                <option value="">Välj huvudkategori</option>
                {category && !currentCategoryInfo && <option value={category}>{category} (ogiltig kategori)</option>}
                {CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.value}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="recipe-subcategory" className={styles.label}>
                Underkategori <span className={styles.required}>*</span>
              </label>
              <select
                id="recipe-subcategory"
                className={styles.select}
                value={subcategory}
                required
                disabled={!currentCategoryInfo}
                {...fieldError('subcategory')}
                onChange={(e) => setSubcategory(e.target.value)}
              >
                <option value="">Välj underkategori</option>
                {subcategory && !currentSubcategory && (
                  <option value={subcategory}>
                    {legacySubcategory
                      ? `${legacySubcategory.name} (befintlig klassificering)`
                      : `${subcategory} (ogiltig underkategori)`}
                  </option>
                )}
                {currentCategoryInfo?.subcategoryOptions.map(({ id, value, name }) => (
                  <option key={id} value={value}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className={styles.fieldGroup} role="group" aria-labelledby="recipe-occasions-label" {...fieldError('occasions')}>
            <span id="recipe-occasions-label" className={styles.label}>Passar till tillfällen:</span>
            <div className={styles.checkboxGrid}>
              {OCCASIONS.map((occ) => (
                <label key={occ.id} className={styles.checkboxItem}>
                  <input
                    type="checkbox"
                    checked={selectedOccasions.some((value) => matchesOccasionValue(occ, value))}
                    onChange={() => toggleOccasion(occ)}
                  />
                  <span>{occ.name}</span>
                </label>
              ))}
              {unknownOccasions.map((occasion) => (
                <label key={occasion} className={styles.checkboxItem}>
                  <input
                    type="checkbox"
                    checked
                    onChange={() => setSelectedOccasions((previous) => previous.filter((value) => value !== occasion))}
                  />
                  <span>{occasion || 'Tomt tillfälle'} (ogiltigt tillfälle, avmarkera för att ta bort)</span>
                </label>
              ))}
            </div>
          </div>

          <fieldset
            className={`${styles.fieldGroup} ${styles.tagFieldset}`}
            aria-invalid={tagFieldError['aria-invalid']}
            aria-describedby={[
              `${fieldPrefix}-tag-help`,
              tagFieldError['aria-describedby'],
            ].filter(Boolean).join(' ')}
          >
            <legend className={styles.label}>Recepttaggar (valfritt)</legend>
            <p id={`${fieldPrefix}-tag-help`} className={styles.helpText}>
              Välj de taggar som passar receptet.
              {importTagSuggestions.length > 0 && ' Taggar märkta Förslag kommer från importen. Välj själv vilka du vill använda.'}
            </p>
            <div className={styles.tagGroups}>
              {recipeTagGroups.map((group) => (
                <fieldset key={group.id} className={styles.tagGroup}>
                  <legend className={styles.tagGroupLegend}>{group.labelSv}</legend>
                  <div className={`${styles.checkboxGrid} ${styles.tagCheckboxGrid}`}>
                    {recipeTags.filter((tag) => tag.groupId === group.id).map((tag) => (
                      <label key={tag.id} className={`${styles.checkboxItem} ${styles.tagCheckboxItem}`}>
                        <input
                          type="checkbox"
                          name="tagIds"
                          value={tag.id}
                          checked={selectedTagIds.includes(tag.id)}
                          onChange={() => toggleTag(tag.id)}
                        />
                        <span>
                          {tag.labelSv}
                          {importTagSuggestions.includes(tag.id) && (
                            <span className={styles.tagSuggestion}> Förslag</span>
                          )}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          </fieldset>

          <div className={`${styles.row} ${styles.row3}`}>
            <div className={styles.fieldGroup}>
              <label htmlFor="prep-time" className={styles.label}>
                Förberedelsetid (min)
              </label>
              <input
                id="prep-time"
                type="text"
                inputMode="numeric"
                className={styles.input}
                value={prepTimeMinutes}
                onChange={(e) => setPrepTimeMinutes(e.target.value)}
                {...fieldError('prepTimeMinutes')}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="cook-time" className={styles.label}>
                Tillagningstid (min)
              </label>
              <input
                id="cook-time"
                type="text"
                inputMode="numeric"
                className={styles.input}
                value={cookTimeMinutes}
                onChange={(e) => setCookTimeMinutes(e.target.value)}
                {...fieldError('cookTimeMinutes')}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="servings" className={styles.label}>
                Portioner
              </label>
              <input
                id="servings"
                type="text"
                inputMode="numeric"
                className={styles.input}
                value={servings}
                onChange={(e) => setServings(e.target.value)}
                {...fieldError('servings')}
              />
            </div>
          </div>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.fieldGroup}>
              <label htmlFor="difficulty" className={styles.label}>
                Svårighetsgrad
              </label>
              <select
                id="difficulty"
                className={styles.select}
                value={difficulty}
                {...fieldError('difficulty')}
                onChange={(e) => setDifficulty(e.target.value as Difficulty)}
              >
                {!['Lätt', 'Medel', 'Avancerad'].includes(difficulty) && (
                  <option value={difficulty}>{difficulty} (ogiltig svårighetsgrad)</option>
                )}
                <option value="Lätt">Lätt</option>
                <option value="Medel">Medel</option>
                <option value="Avancerad">Avancerad</option>
              </select>
            </div>

            <div className={`${styles.fieldGroup} ${styles.featuredField}`}>
              <label className={styles.checkboxItem}>
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                />
                <strong>Visa som utvalt recept på startsidan</strong>
              </label>
            </div>
          </div>
        </section>

        {/* Dynamiska ingredienser */}
        <section className={styles.section} aria-labelledby="recipe-ingredients-heading">
          <h2 id="recipe-ingredients-heading" className={styles.sectionTitle}>3. Ingredienser</h2>
          <p id="ingredient-unit-help" className={styles.helpText}>Exempel på enheter är g, kg, dl, msk och tsk.</p>

          <div className={styles.dynamicList}>
            {ingredients.map((ing, index) => (
              <div key={ing.rowId} className={styles.ingredientRow} role="group" aria-label={`Ingrediens ${index + 1}`}>
                <div className={`${styles.fieldGroup} ${styles.ingredientAmount}`}>
                  <label htmlFor={`${fieldPrefix}-amount-${ing.rowId}`} className={styles.label}>Mängd</label>
                  <input
                    id={`${fieldPrefix}-amount-${ing.rowId}`}
                    type="text"
                    inputMode="decimal"
                    className={styles.input}
                    placeholder="Mängd"
                    value={ing.amount}
                    onChange={(e) => handleIngredientChange(index, 'amount', e.target.value)}
                    {...fieldError(`ingredient-${ing.rowId}-amount`)}
                  />
                </div>
                <div className={`${styles.fieldGroup} ${styles.ingredientUnit}`}>
                  <label htmlFor={`${fieldPrefix}-unit-${ing.rowId}`} className={styles.label}>Enhet</label>
                  <input
                    id={`${fieldPrefix}-unit-${ing.rowId}`}
                    type="text"
                    className={styles.input}
                    placeholder="Enhet"
                    value={ing.unit || ''}
                    onChange={(e) => handleIngredientChange(index, 'unit', e.target.value)}
                    aria-describedby="ingredient-unit-help"
                  />
                </div>
                <div className={`${styles.fieldGroup} ${styles.ingredientName}`}>
                  <label htmlFor={`${fieldPrefix}-name-${ing.rowId}`} className={styles.label}>Ingrediensens namn</label>
                  <input
                    id={`${fieldPrefix}-name-${ing.rowId}`}
                    type="text"
                    className={styles.input}
                    placeholder="Ingrediensens namn"
                    value={ing.name}
                    onChange={(e) => handleIngredientChange(index, 'name', e.target.value)}
                    {...fieldError(`ingredient-${ing.rowId}-name`, ...(index === 0 ? ['ingredients'] : []))}
                  />
                </div>

                <button
                  type="button"
                  className={styles.removeRowButton}
                  onClick={() => removeIngredientRow(index)}
                  disabled={ingredients.length <= 1}
                  aria-label={`Ta bort ingrediens ${index + 1}`}
                  title="Ta bort rad"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          <button type="button" className={styles.addRowButton} onClick={addIngredientRow}>
            + Lägg till ingrediens
          </button>
        </section>

        {/* Dynamiska instruktioner */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>4. Instruktioner (Gör så här)</h2>

          <div className={styles.dynamicList}>
            {instructionRows.map((step, index) => (
              <div key={step.id} className={styles.instructionRow}>
                <span className={styles.stepIndex} aria-hidden="true">
                  {index + 1}
                </span>

                <textarea
                  className={styles.textarea}
                  value={step.text}
                  onChange={(e) => handleInstructionChange(index, e.target.value)}
                  placeholder={`Beskriv steg ${index + 1}...`}
                  rows={2}
                  aria-label={`Instruktionssteg ${index + 1}`}
                  {...fieldError('instructions', `instruction-${index}`)}
                  required
                />

                <button
                  type="button"
                  className={styles.removeRowButton}
                  onClick={() => removeInstructionRow(index)}
                  disabled={instructionRows.length <= 1}
                  aria-label={`Ta bort steg ${index + 1}`}
                  title="Ta bort steg"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          <button type="button" className={styles.addRowButton} onClick={addInstructionRow}>
            + Lägg till instruktionssteg
          </button>
        </section>

        {/* Valfritt fält: Serveringstips */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>5. Serveringstips (Valfritt)</h2>

          <div className={styles.fieldGroup}>
            <label htmlFor="recipe-serving-tips" className={styles.label}>
              Serveringstips
            </label>
            <textarea
              id="recipe-serving-tips"
              className={styles.textarea}
              value={servingTips}
              {...fieldError('servingTips')}
              onChange={(e) => setServingTips(e.target.value)}
              placeholder="t.ex. Toppa gärna gulaschen med en klick crème fraiche, lite ajvar och färsk persilja..."
              rows={3}
            />
          </div>
        </section>

        <section className={styles.section} aria-labelledby="recipe-tips-heading">
          <h2 id="recipe-tips-heading" className={styles.sectionTitle}>6. Tips (Valfritt)</h2>
          <div className={styles.fieldGroup}>
            <label htmlFor="recipe-tips" className={styles.label}>TIPS</label>
            <textarea id="recipe-tips" className={styles.textarea} value={tips} rows={3}
              {...fieldError('tips')} onChange={event => setTips(event.target.value)}
              placeholder="Tillagningsknep, alternativa ingredienser, förvaring eller infrysning..." />
          </div>
        </section>

        <section className={styles.section} aria-labelledby="recipe-source-heading">
          <h2 id="recipe-source-heading" className={styles.sectionTitle}>7. Receptkälla (Privat)</h2>
          <div className={styles.fieldGroup}>
            <label htmlFor="recipe-source" className={styles.label}>Källa till originalreceptet</label>
            <textarea
              id="recipe-source"
              className={`${styles.textarea} ${styles.sourceField}`}
              rows={2}
              readOnly
              value={sourceUrl ?? ''}
              aria-describedby={sourceDescription}
              aria-invalid={sourceIssue['aria-invalid']}
            />
            <p id="recipe-source-help" className={styles.helpText}>
              Informationen är privat och visas endast för administratören.
            </p>
            <div id="recipe-source-status">
              {sources.status === 'loading' && <p role="status">Hämtar privata receptkällor…</p>}
              {sources.status === 'error' && (
                <>
                  <p role="alert">Privata receptkällor kunde inte hämtas.</p>
                  <button type="button" className={styles.addRowButton} onClick={onRetrySources}>Försök igen</button>
                </>
              )}
              {sources.status === 'ready' && !sourceUrl && <p>Ingen receptkälla sparad</p>}
            </div>
            {duplicates.sourceId && (
              <p className={styles.fieldError} role="status">
                Ett befintligt recept använder redan den här källan.
              </p>
            )}
          </div>
        </section>
        {duplicates.title && (
          <div>
            <p id="recipe-title-warning">Ett annat recept har samma titel.</p>
            <label className={styles.checkboxItem}>
              <input
                type="checkbox"
                checked={acknowledgedTitle === titleConfirmation}
                onChange={(e) => setAcknowledgedTitle(e.target.checked ? titleConfirmation : undefined)}
                aria-describedby={['recipe-title-warning', fieldError('titleConfirmation')['aria-describedby']].filter(Boolean).join(' ')}
                aria-invalid={fieldError('titleConfirmation')['aria-invalid']}
              />
              Jag vill spara en avsiktlig variant
            </label>
          </div>
        )}
      </fieldset>

      <p role="status" aria-atomic="true" className={saveStatus ? styles.helpText : 'visually-hidden'}>{saveStatus}</p>
      {/* Knappar */}
      <div className={styles.formActions}>
        <button
          type="button"
          className={styles.cancelBtn}
          onClick={(event) => {
            event.currentTarget.focus();
            onCancel();
          }}
          disabled={isSubmitting}
        >
          Avbryt
        </button>

        <button
          type="submit"
          className={styles.submitBtn}
          disabled={isSubmitting || saveBlocked || imageDraft.processing}
          aria-busy={isSubmitting}
        >
          {isSubmitting ? 'Sparar...' : isEditing ? 'Spara ändringar' : 'Skapa recept'}
        </button>
      </div>
    </form>
  );
}
