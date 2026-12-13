// src/pages/RecipeDetails/RecipeDetailsPage.tsx
// Detaljsida för enskilt recept med portionsomräkning, checklista och utskriftsfunktion
import { useParams, Link } from 'react-router-dom';
import { useRecipes } from '../../context/RecipeContext';
import IngredientList from '../../components/IngredientList/IngredientList';
import FavoriteButton from '../../components/FavoriteButton/FavoriteButton';
import Rating from '../../components/Rating/Rating';
import RecipeImage from '../../components/RecipeImage/RecipeImage';
import styles from './RecipeDetailsPage.module.css';

export default function RecipeDetailsPage() {
  const { slug } = useParams<{ slug: string }>();
  const { getRecipeBySlug, isLoading, error, refreshRecipes } = useRecipes();

  // Leta upp receptet baserat på url:ens slug
  const recipe = getRecipeBySlug(slug || '');

  // Visar laddnings- eller feltillstånd innan receptet markeras som saknat
  if (isLoading && !recipe) {
    return (
      <div
        className="container"
        style={{ paddingBlock: 'var(--space-3xl)', textAlign: 'center' }}
        role="status"
        aria-busy="true"
      >
        <p>Hämtar recept...</p>
      </div>
    );
  }

  const fetchError = error && (
    <div
      className={recipe ? styles.fetchError : 'container'}
      style={recipe ? undefined : { paddingBlock: 'var(--space-3xl)', textAlign: 'center' }}
      role="alert"
    >
      <h2>Kunde inte hämta receptet</h2>
      <p>{error}</p>
      <button
        type="button"
        onClick={() => void refreshRecipes()}
        style={{
          marginBlockStart: 'var(--space-md)',
          paddingBlock: 'var(--space-xs)',
          paddingInline: 'var(--space-md)',
          borderRadius: 'var(--radius-full)',
          border: '1px solid var(--color-primary)',
          background: 'transparent',
          color: 'var(--color-primary)',
          cursor: 'pointer',
          fontWeight: 'var(--font-weight-semibold)',
        }}
      >
        Försök igen
      </button>
    </div>
  );

  if (!recipe) {
    if (fetchError) return fetchError;

    return (
      <div className="container" style={{ paddingBlock: 'var(--space-3xl)', textAlign: 'center' }}>
        <h2>Receptet kunde inte hittas</h2>
        <p>Vi hittade tyvärr inget recept med adressen "{slug}".</p>
        <Link
          to="/recept"
          style={{
            display: 'inline-block',
            marginBlockStart: 'var(--space-md)',
            color: 'var(--color-primary)',
            fontWeight: 'var(--font-weight-semibold)',
          }}
        >
          ← Tillbaka till alla recept
        </Link>
      </div>
    );
  }

  const handlePrint = () => {
    window.print();
  };

  return (
    <article className={`container ${styles.page}`}>
      {/* Endast synligt vid utskrift: översta varumärkesrad */}
      <div className={styles.printHeader} aria-hidden="true">
        <p className={styles.printBrand}>KINGA'S KITCHEN</p>
      </div>

      {/* Brödsmulor (Breadcrumbs) */}
      <nav aria-label="Brödsmulor" className={styles.breadcrumbs}>
        <Link to="/" className={styles.breadcrumbLink}>
          Hem
        </Link>
        <span aria-hidden="true">/</span>
        <Link to="/recept" className={styles.breadcrumbLink}>
          Alla recept
        </Link>
        <span aria-hidden="true">/</span>
        <Link
          to={`/recept?kategori=${encodeURIComponent(recipe.category)}`}
          className={styles.breadcrumbLink}
        >
          {recipe.category}
        </Link>
        <span aria-hidden="true">/</span>
        <span className={styles.breadcrumbCurrent} aria-current="page">
          {recipe.title}
        </span>
      </nav>

      {fetchError}

      {/* Receptrubrik & åtgärder */}
      <header className={styles.recipeHeader}>
        <div className={styles.titleRow}>
          <h1 className={styles.title}>{recipe.title}</h1>

          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.printButton}
              onClick={handlePrint}
              aria-label="Skriv ut recept"
              title="Skriv ut detta recept"
            >
              <span aria-hidden="true">🖨</span> Skriv ut
            </button>

            <FavoriteButton recipeId={recipe.id} recipeTitle={recipe.title} size="md" />
          </div>
        </div>

        <p className={styles.description}>{recipe.description}</p>

        {/* Metabar: Kategori, tider, svårighetsgrad och betyg */}
        <div className={styles.metaBar}>
          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>Kategori</span>
            <span className={styles.metaValue}>
              {recipe.category} ({recipe.subcategory})
            </span>
          </div>

          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>Förberedelse</span>
            <span className={styles.metaValue}>{recipe.prepTimeMinutes} min</span>
          </div>

          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>Tillagning</span>
            <span className={styles.metaValue}>{recipe.cookTimeMinutes} min</span>
          </div>

          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>Totaltid</span>
            <span className={styles.metaValue}>{recipe.totalTimeMinutes} min</span>
          </div>

          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>Svårighet</span>
            <span className={styles.metaValue}>{recipe.difficulty}</span>
          </div>

          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>Ditt betyg</span>
            <Rating recipeId={recipe.id} recipeTitle={recipe.title} defaultRating={recipe.defaultRating} size="md" />
          </div>
        </div>

        {/* Tillfällen */}
        {recipe.occasions.length > 0 && (
          <div className={styles.occasionsList}>
            <span className={styles.metaLabel} style={{ marginInlineEnd: '4px' }}>
              Passar till:
            </span>
            {recipe.occasions.map((occ) => (
              <Link
                key={occ}
                to={`/recept?tillfalle=${encodeURIComponent(occ)}`}
                className={styles.occasionBadge}
              >
                {occ}
              </Link>
            ))}
          </div>
        )}
      </header>

      {/* Stor receptbild */}
      <div className={styles.heroImageWrapper}>
        <RecipeImage
          src={recipe.imageUrl}
          alt={recipe.imageAlt}
          className={styles.heroImage}
          fallbackText={recipe.title}
          loading="eager"
          width="1000"
          height="560"
        />
      </div>

      {/* Utskrifts-metadata och avgränsningslinje */}
      <div className={styles.printMetaContainer} aria-hidden="true">
        <p className={styles.printMeta}>
          Tillagningstid: {recipe.totalTimeMinutes} min &nbsp;·&nbsp; Portioner: {recipe.servings} &nbsp;·&nbsp; Svårighetsgrad: {recipe.difficulty}
        </p>
        <hr className={styles.printDivider} />
      </div>

      {/* Tvåkolumnslayout: Ingredienser & Gör så här */}
      <div className={styles.contentGrid}>
        {/* Vänster kolumn: Ingredienser med portionsomräkning */}
        <IngredientList
          ingredients={recipe.ingredients}
          baseServings={recipe.servings}
        />

        {/* Höger kolumn: Gör så här (numrerade steg) */}
        <section className={styles.instructionsSection} aria-labelledby="instructions-heading">
          <h2 id="instructions-heading" className={styles.instructionsTitle}>
            Gör så här
          </h2>

          <ol className={styles.stepsList}>
            {recipe.instructions.map((step, index) => (
              <li key={index} className={styles.stepItem}>
                <span className={styles.stepNumber} aria-hidden="true">
                  {index + 1}
                </span>
                <p className={styles.stepText}>{step}</p>
              </li>
            ))}
          </ol>

          {/* Valfri sektion: Serveringstips */}
          {recipe.servingTips && recipe.servingTips.trim().length > 0 && (
            <div className={styles.servingTipsContainer}>
              <h2 className={styles.servingTipsTitle}>Serveringstips</h2>
              <p className={styles.servingTipsText}>{recipe.servingTips}</p>
            </div>
          )}
        </section>
      </div>

      {/* Utskriftsfot med avgränsningslinje */}
      <div className={styles.printFooterContainer} aria-hidden="true">
        <hr className={styles.printDivider} />
        <p className={styles.printFooter}>Kinga's Kitchen</p>
      </div>
    </article>
  );
}
