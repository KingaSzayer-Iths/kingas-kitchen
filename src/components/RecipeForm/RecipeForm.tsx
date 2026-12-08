// src/components/RecipeForm/RecipeForm.tsx
// Formulär för att skapa och redigera recept med dynamiska ingredienser och instruktioner
import { useState } from 'react';
import { CATEGORIES } from '../../data/categories';
import { OCCASIONS } from '../../data/occasions';
import type { Recipe, MainCategory, Occasion, Difficulty, Ingredient } from '../../types/recipe';
import styles from './RecipeForm.module.css';

interface RecipeFormProps {
  initialData?: Partial<Recipe> | null;
  onSubmit: (recipeData: Omit<Recipe, 'id' | 'createdAt'>) => void | Promise<void>;
  onCancel: () => void;
  isSubmitting?: boolean;
}

// Skapa en URL-vänlig slug från en titel (t.ex. "Krämig laxpasta" -> "kramig-laxpasta")
function createSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[åä]/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function RecipeForm({
  initialData,
  onSubmit,
  onCancel,
  isSubmitting = false,
}: RecipeFormProps) {
  // Endast befintliga sparade recept har id; importerade utkast behandlas som nya recept
  const isEditing = Boolean(initialData?.id);

  // Formulärfält
  const [title, setTitle] = useState(initialData?.title || '');
  const [slug, setSlug] = useState(initialData?.slug || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [category, setCategory] = useState<MainCategory>(initialData?.category || 'Huvudrätter');
  const [subcategory, setSubcategory] = useState(
    initialData?.subcategory ||
      CATEGORIES.find((c) => c.name === (initialData?.category || 'Huvudrätter'))?.subcategories[0] ||
      ''
  );
  const [selectedOccasions, setSelectedOccasions] = useState<Occasion[]>(
    initialData?.occasions || ['Vardagsmiddag']
  );
  const [prepTimeMinutes, setPrepTimeMinutes] = useState(initialData?.prepTimeMinutes ?? 15);
  const [cookTimeMinutes, setCookTimeMinutes] = useState(initialData?.cookTimeMinutes ?? 20);
  const [servings, setServings] = useState(initialData?.servings ?? 4);
  const [difficulty, setDifficulty] = useState<Difficulty>(initialData?.difficulty || 'Lätt');
  const [imageUrl, setImageUrl] = useState(
    initialData
      ? initialData.imageUrl || ''
      : 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=1000&q=80'
  );
  const [imageAlt, setImageAlt] = useState(initialData?.imageAlt || '');
  const [isFeatured, setIsFeatured] = useState(initialData?.isFeatured || false);
  const [servingTips, setServingTips] = useState(initialData?.servingTips || '');

  // Dynamiska ingredienser
  const [ingredients, setIngredients] = useState<Ingredient[]>(
    initialData?.ingredients?.length
      ? initialData.ingredients
      : [
          { id: 'ing-1', name: '', amount: undefined, unit: '' },
          { id: 'ing-2', name: '', amount: undefined, unit: '' },
        ]
  );

  // Dynamiska instruktioner
  const [instructions, setInstructions] = useState<string[]>(
    initialData?.instructions?.length ? initialData.instructions : ['', '']
  );

  const [errors, setErrors] = useState<string[]>([]);

  // När kategori ändras, uppdatera tillgängliga underkategorier automatiskt
  const handleCategoryChange = (newCat: MainCategory) => {
    setCategory(newCat);
    const catInfo = CATEGORIES.find((c) => c.name === newCat);
    if (catInfo && catInfo.subcategories.length > 0) {
      setSubcategory(catInfo.subcategories[0]);
    }
  };

  // Uppdatera slug automatiskt om man skriver titel i nytt recept
  const handleTitleChange = (newTitle: string) => {
    setTitle(newTitle);
    if (!isEditing) {
      setSlug(createSlug(newTitle));
    }
  };

  // Tillfällen checkbox-hantering
  const toggleOccasion = (occ: Occasion) => {
    setSelectedOccasions((prev) =>
      prev.includes(occ) ? prev.filter((o) => o !== occ) : [...prev, occ]
    );
  };

  // Ingrediensrader
  const handleIngredientChange = (index: number, field: keyof Ingredient, value: any) => {
    setIngredients((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const addIngredientRow = () => {
    setIngredients((prev) => [
      ...prev,
      { id: `ing-${Date.now()}-${prev.length + 1}`, name: '', amount: undefined, unit: '' },
    ]);
  };

  const removeIngredientRow = (index: number) => {
    if (ingredients.length <= 1) return;
    setIngredients((prev) => prev.filter((_, i) => i !== index));
  };

  // Instruktionsrader
  const handleInstructionChange = (index: number, value: string) => {
    setInstructions((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  const addInstructionRow = () => {
    setInstructions((prev) => [...prev, '']);
  };

  const removeInstructionRow = (index: number) => {
    if (instructions.length <= 1) return;
    setInstructions((prev) => prev.filter((_, i) => i !== index));
  };

  // Formulärvalidering och submit
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: string[] = [];

    if (!title.trim()) newErrors.push('Receptet måste ha en titel.');
    if (!description.trim()) newErrors.push('Receptet måste ha en kort beskrivning.');
    if (!imageUrl.trim()) newErrors.push('Receptet måste ha en bild-URL.');

    const validIngredients = ingredients.filter((ing) => ing.name.trim().length > 0);
    if (validIngredients.length === 0) {
      newErrors.push('Du måste ange minst en ingrediens med namn.');
    }

    const validInstructions = instructions.filter((step) => step.trim().length > 0);
    if (validInstructions.length === 0) {
      newErrors.push('Du måste ange minst ett tillagningssteg.');
    }

    if (newErrors.length > 0) {
      setErrors(newErrors);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setErrors([]);

    onSubmit({
      title: title.trim(),
      slug: slug.trim() || createSlug(title),
      description: description.trim(),
      category,
      subcategory,
      occasions: selectedOccasions.length > 0 ? selectedOccasions : ['Vardagsmiddag'],
      prepTimeMinutes: Number(prepTimeMinutes) || 0,
      cookTimeMinutes: Number(cookTimeMinutes) || 0,
      totalTimeMinutes: (Number(prepTimeMinutes) || 0) + (Number(cookTimeMinutes) || 0),
      servings: Number(servings) || 4,
      difficulty,
      imageUrl: imageUrl.trim(),
      imageAlt: imageAlt.trim() || title.trim(),
      isFeatured,
      ingredients: validIngredients,
      instructions: validInstructions,
      servingTips: servingTips.trim() ? servingTips.trim() : undefined,
      importedFromUrl: initialData?.importedFromUrl,
      defaultRating: initialData?.defaultRating || 5,
    });
  };

  const currentCategoryInfo = CATEGORIES.find((c) => c.name === category);

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      {errors.length > 0 && (
        <div className={styles.errorBox} role="alert">
          <strong>Vänligen åtgärda följande fel:</strong>
          <ul className={styles.errorList}>
            {errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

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
              onChange={(e) => setSlug(e.target.value)}
              placeholder="kramig-kycklingpasta"
            />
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
              type="url"
              className={styles.input}
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://images.unsplash.com/..."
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
              onChange={(e) => setImageAlt(e.target.value)}
              placeholder="Beskriv matbilden kortfattat..."
            />
          </div>
        </div>

        {imageUrl && (
          <div className={styles.imagePreviewBox}>
            <span className={styles.label}>Förhandsgranskning av bild:</span>
            <img
              src={imageUrl}
              alt={imageAlt || 'Förhandsgranskning'}
              className={styles.previewImage}
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          </div>
        )}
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
              onChange={(e) => handleCategoryChange(e.target.value as MainCategory)}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.name}>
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
              onChange={(e) => setSubcategory(e.target.value)}
            >
              {currentCategoryInfo?.subcategories.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={styles.fieldGroup}>
          <span className={styles.label}>Passar till tillfällen:</span>
          <div className={styles.checkboxGrid}>
            {OCCASIONS.map((occ) => (
              <label key={occ.id} className={styles.checkboxItem}>
                <input
                  type="checkbox"
                  checked={selectedOccasions.includes(occ.name)}
                  onChange={() => toggleOccasion(occ.name)}
                />
                <span>{occ.name}</span>
              </label>
            ))}
          </div>
        </div>

        <div className={`${styles.row} ${styles.row3}`}>
          <div className={styles.fieldGroup}>
            <label htmlFor="prep-time" className={styles.label}>
              Förberedelsetid (min)
            </label>
            <input
              id="prep-time"
              type="number"
              min="0"
              className={styles.input}
              value={prepTimeMinutes}
              onChange={(e) => setPrepTimeMinutes(Number(e.target.value))}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="cook-time" className={styles.label}>
              Tillagningstid (min)
            </label>
            <input
              id="cook-time"
              type="number"
              min="0"
              className={styles.input}
              value={cookTimeMinutes}
              onChange={(e) => setCookTimeMinutes(Number(e.target.value))}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="servings" className={styles.label}>
              Portioner
            </label>
            <input
              id="servings"
              type="number"
              min="1"
              max="40"
              className={styles.input}
              value={servings}
              onChange={(e) => setServings(Number(e.target.value))}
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
              onChange={(e) => setDifficulty(e.target.value as Difficulty)}
            >
              <option value="Lätt">Lätt</option>
              <option value="Medel">Medel</option>
              <option value="Avancerad">Avancerad</option>
            </select>
          </div>

          <div className={styles.fieldGroup} style={{ justifyContent: 'center' }}>
            <label className={styles.checkboxItem} style={{ marginBlockStart: 'var(--space-md)' }}>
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
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>3. Ingredienser</h2>

        <div className={styles.dynamicList}>
          {ingredients.map((ing, index) => (
            <div key={ing.id} className={styles.ingredientRow}>
              <input
                type="number"
                step="any"
                min="0"
                className={styles.input}
                placeholder="Mängd"
                value={ing.amount !== undefined ? ing.amount : ''}
                onChange={(e) =>
                  handleIngredientChange(
                    index,
                    'amount',
                    e.target.value ? Number(e.target.value) : undefined
                  )
                }
                aria-label={`Mängd för ingrediens ${index + 1}`}
              />

              <input
                type="text"
                className={styles.input}
                placeholder="Enhet (g, dl...)"
                value={ing.unit || ''}
                onChange={(e) => handleIngredientChange(index, 'unit', e.target.value)}
                aria-label={`Enhet för ingrediens ${index + 1}`}
              />

              <input
                type="text"
                className={styles.input}
                placeholder="Ingrediensens namn *"
                value={ing.name}
                onChange={(e) => handleIngredientChange(index, 'name', e.target.value)}
                aria-label={`Namn på ingrediens ${index + 1}`}
                required
              />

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
          {instructions.map((step, index) => (
            <div key={index} className={styles.instructionRow}>
              <span className={styles.stepIndex} aria-hidden="true">
                {index + 1}
              </span>

              <textarea
                className={styles.textarea}
                value={step}
                onChange={(e) => handleInstructionChange(index, e.target.value)}
                placeholder={`Beskriv steg ${index + 1}...`}
                rows={2}
                aria-label={`Instruktionssteg ${index + 1}`}
                required
              />

              <button
                type="button"
                className={styles.removeRowButton}
                onClick={() => removeInstructionRow(index)}
                disabled={instructions.length <= 1}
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
            onChange={(e) => setServingTips(e.target.value)}
            placeholder="t.ex. Toppa gärna gulaschen med en klick crème fraiche, lite ajvar och färsk persilja..."
            rows={3}
          />
        </div>
      </section>

      {/* Knappar */}
      <div className={styles.formActions}>
        <button
          type="button"
          className={styles.cancelBtn}
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Avbryt
        </button>

        <button
          type="submit"
          className={styles.submitBtn}
          disabled={isSubmitting}
          aria-busy={isSubmitting}
        >
          {isSubmitting ? 'Sparar...' : isEditing ? 'Spara ändringar' : 'Skapa recept'}
        </button>
      </div>
    </form>
  );
}
