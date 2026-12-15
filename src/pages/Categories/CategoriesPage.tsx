// src/pages/Categories/CategoriesPage.tsx
// Kategorier och direktlänkar till filtrerade recept
import { Link } from 'react-router-dom';
import { CATEGORIES } from '../../data/categories';
import RecipeImage from '../../components/RecipeImage/RecipeImage';
import { buildRecipeCatalogHref } from '../../utils/recipeSearchParams';
import styles from './CategoriesPage.module.css';

export default function CategoriesPage() {
  return (
    <div className="container" style={{ paddingBlock: 'var(--space-2xl)' }}>
      <header className={styles.header}>
        <h1 className={styles.title}>Receptkategorier</h1>
        <p className={styles.intro}>
          Utforska mina recept uppdelade i {CATEGORIES.length} huvudkategorier. Klicka på en kategori för att se alla tillhörande recept.
        </p>
      </header>

      <div className={styles.grid}>
        {CATEGORIES.map((cat) => (
          <article key={cat.id} className={styles.card}>
            <Link
              to={buildRecipeCatalogHref({ category: cat.slug })}
              className={styles.cardLink}
              aria-label={`Visa alla recept inom ${cat.name}`}
            >
              <div className={styles.imageWrapper}>
                <RecipeImage
                  src={cat.imageUrl ?? ''}
                  alt=""
                  className={styles.image}
                  loading="lazy"
                  width="400"
                  height="250"
                />
              </div>
              <div className={styles.content}>
                <h2 className={styles.cardTitle}>{cat.name}</h2>
                <p className={styles.description}>{cat.description}</p>
              </div>
            </Link>
            <div className={styles.subcategoriesList}>
              {cat.subcategoryOptions.map(({ id, slug, name }) => (
                <Link
                  key={id}
                  className={styles.subBadge}
                  to={buildRecipeCatalogHref({ category: cat.slug, subcategory: slug })}
                  aria-label={`Visa recept inom ${cat.name}: ${name}`}
                >
                  {name}
                </Link>
              ))}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
