// src/pages/Categories/CategoriesPage.tsx
// Sida som listar alla 8 huvudkategorier med deras underkategorier och direktlänkar till filtrerade recept
import { Link } from 'react-router-dom';
import { CATEGORIES } from '../../data/categories';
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
          <Link
            key={cat.id}
            to={`/recept?kategori=${encodeURIComponent(cat.name)}`}
            className={styles.card}
            aria-label={`Visa alla recept inom ${cat.name}`}
          >
            <div className={styles.imageWrapper}>
              <img
                src={cat.imageUrl}
                alt={cat.name}
                className={styles.image}
                loading="lazy"
                width="400"
                height="250"
              />
            </div>

            <div className={styles.content}>
              <h2 className={styles.cardTitle}>{cat.name}</h2>
              <p className={styles.description}>{cat.description}</p>

              <div className={styles.subcategoriesList}>
                {cat.subcategories.map((sub) => (
                  <span key={sub} className={styles.subBadge}>
                    {sub}
                  </span>
                ))}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
