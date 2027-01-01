// src/pages/RecipeDetails/RecipeDetailsPage.tsx
// Detaljsida för enskilt recept med portionsomräkning, checklista och utskriftsfunktion
import { useParams, Link, useLocation, useNavigate } from 'react-router-dom';
import { useState, type ReactNode } from 'react';
import { useRecipes } from '../../context/RecipeContext';
import { findCategoryByValue } from '../../data/categories';
import { findOccasionByValue } from '../../data/occasions';
import { buildRecipeCatalogHref, findSubcategoryFilter } from '../../utils/recipeSearchParams';
import { canReturnThroughHistory, getRecipeReturnTarget } from '../../utils/recipeReturnNavigation';
import IngredientList from '../../components/IngredientList/IngredientList';
import RecipeActions from '../../components/RecipeActions/RecipeActions';
import CookingSteps from '../../components/CookingSteps/CookingSteps';
import RecipeTimerPanel from '../../components/RecipeTimer/RecipeTimerPanel';
import RecipeTips from '../../components/RecipeTips/RecipeTips';
import { useRecipeTimers } from '../../components/RecipeTimer/useRecipeTimers';
import Rating from '../../components/Rating/Rating';
import RecipeImage from '../../components/RecipeImage/RecipeImage';
import RecipeTags from '../../components/RecipeTags/RecipeTags';
import RecipeFetchNotice from '../../components/RecipeFetchNotice/RecipeFetchNotice';
import { getRecipeFetchStatus } from '../../utils/recipeFetchStatus';
import { getPortionLimits } from '../../utils/recipePortions';
import type { Recipe } from '../../types/recipe';
import styles from './RecipeDetailsPage.module.css';

function RecipeBackLink() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const target = getRecipeReturnTarget(state);
  return (
    <Link
      to={target.to}
      state={target.previous ? { restoreRecipeList: target.previous } : undefined}
      className={styles.backLink}
      onClick={event => {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
            !canReturnThroughHistory(target, window)) return;
        event.preventDefault();
        navigate(-1);
      }}
    >
      <span aria-hidden="true">←</span> {target.label}
    </Link>
  );
}

export default function RecipeDetailsPage() {
  const { slug } = useParams<{ slug: string }>();
  const recipeContext = useRecipes();
  const { getRecipeBySlug, refreshRecipes } = recipeContext;
  const fetchStatus = getRecipeFetchStatus(recipeContext);

  // Leta upp receptet baserat på url:ens slug
  const recipe = getRecipeBySlug(slug || '');

  const fetchNotice = (
    <RecipeFetchNotice
      status={fetchStatus}
      className={styles.fetchError}
      heading={recipe ? 'h2' : 'h1'}
      onRetry={() => void refreshRecipes()}
    />
  );

  if (!recipe) {
    return (
      <div className="container" style={{ paddingBlock: 'var(--space-3xl)', textAlign: 'center' }}>
        {fetchStatus === 'ready' ? (
          <>
            <h1>Receptet kunde inte hittas</h1>
            <p>Vi hittade tyvärr inget recept med den här adressen.</p>
          </>
        ) : (
          <>
            {(fetchStatus === 'loading' || fetchStatus === 'refreshing') && <h1>Recept</h1>}
            {fetchNotice}
          </>
        )}
        <RecipeBackLink />
      </div>
    );
  }

  return <RecipeContent key={recipe.id} recipe={recipe} fetchNotice={fetchNotice} />;
}

function RecipeContent({ recipe, fetchNotice }: { recipe: Recipe; fetchNotice: ReactNode }) {
  const timerController = useRecipeTimers();
  const [selectedServings, setServings] = useState(() => getPortionLimits(recipe.servings).initial);
  const servings = Math.min(selectedServings, getPortionLimits(recipe.servings).max);
  const category = findCategoryByValue(recipe.category);
  const subcategory = findSubcategoryFilter(category, recipe.subcategory);
  const occasions = new Map(recipe.occasions.map((value) => {
    const option = findOccasionByValue(value);
    return [option?.value ?? value, option?.name ?? value] as const;
  }));

  return (
    <article className={`container ${styles.page}`} data-print-recipe>
      {/* Brödsmulor (Breadcrumbs) */}
      <div className={styles.navigationRow}>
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
            to={buildRecipeCatalogHref({ category: recipe.category })}
            className={styles.breadcrumbLink}
          >
            {recipe.category}
          </Link>
          <span aria-hidden="true">/</span>
          <span className={styles.breadcrumbCurrent} aria-current="page">
            {recipe.title}
          </span>
        </nav>
        <RecipeBackLink />
      </div>

      {fetchNotice}

      {/* Receptrubrik & åtgärder */}
      <header className={styles.recipeHeader}>
        <div className={styles.titleRow}>
          <h1 className={styles.title}>{recipe.title}</h1>
          <RecipeActions id={recipe.id} title={recipe.title} slug={recipe.slug} />
        </div>

        <p className={styles.description}>{recipe.description}</p>

        {/* Metabar: Kategori, tider, svårighetsgrad och betyg */}
        <div className={styles.metaBar}>
          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>Kategori</span>
            <span className={`${styles.metaValue} ${styles.categoryValue}`}>
              <span>{recipe.category}</span>
              {subcategory ? (
                <Link to={buildRecipeCatalogHref({ category: category?.slug, subcategory: subcategory.slug })}>
                  {subcategory.name}
                </Link>
              ) : <span>{recipe.subcategory}</span>}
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
        {occasions.size > 0 && (
          <div className={styles.occasionsList}>
            <span className={styles.metaLabel} style={{ marginInlineEnd: '4px' }}>
              Passar till:
            </span>
            {[...occasions].map(([value, name]) => (
              <Link
                key={value}
                to={buildRecipeCatalogHref({ occasion: value })}
                className={styles.occasionBadge}
              >
                {name}
              </Link>
            ))}
          </div>
        )}
        <RecipeTags tagIds={recipe.tagIds} />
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
          Förberedelse: {recipe.prepTimeMinutes} min · Tillagning: {recipe.cookTimeMinutes} min · Totaltid: {recipe.totalTimeMinutes} min · Portioner: {servings} · Svårighetsgrad: {recipe.difficulty}
        </p>
        <hr className={styles.printDivider} />
      </div>

      {/* Tvåkolumnslayout: Ingredienser & Gör så här */}
      <div className={styles.contentGrid}>
        {/* Vänster kolumn: Ingredienser med portionsomräkning */}
        <div className={styles.ingredientsColumn}>
          <IngredientList
            ingredients={recipe.ingredients}
            baseServings={recipe.servings}
            servings={servings}
            onServingsChange={setServings}
          />
          <RecipeTimerPanel controller={timerController} />
        </div>

        {/* Höger kolumn: Gör så här (numrerade steg) */}
        <section className={styles.instructionsSection} aria-labelledby="instructions-heading">
          <h2 id="instructions-heading" className={styles.instructionsTitle}>
            Gör så här
          </h2>

          <CookingSteps instructions={recipe.instructions} onStartTimer={timerController.startFromInstruction} />

          {/* Valfri sektion: Serveringstips */}
          {recipe.servingTips && recipe.servingTips.trim().length > 0 && (
            <div className={styles.servingTipsContainer}>
              <h2 className={styles.servingTipsTitle}>Serveringstips</h2>
              <p className={styles.servingTipsText}>{recipe.servingTips}</p>
            </div>
          )}
          <RecipeTips tips={recipe.tips} />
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
