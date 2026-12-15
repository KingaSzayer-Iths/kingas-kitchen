// src/pages/Occasions/OccasionsPage.tsx
// Tillfällen med direktlänkar till filtrerade recept
import { Link } from 'react-router-dom';
import { OCCASIONS } from '../../data/occasions';
import RecipeImage from '../../components/RecipeImage/RecipeImage';
import { buildRecipeCatalogHref } from '../../utils/recipeSearchParams';
import styles from './OccasionsPage.module.css';

export default function OccasionsPage() {
  return (
    <div className="container" style={{ paddingBlock: 'var(--space-2xl)' }}>
      <header className={styles.header}>
        <h1 className={styles.title}>Recept efter tillfälle</h1>
        <p className={styles.intro}>
          Hitta inspiration för alla stunder – från snabba vardagsmiddagar och helgfrukostar till midsommar, påsk och nyår.
        </p>
      </header>

      <div className={styles.grid}>
        {OCCASIONS.map((occ) => (
          <Link
            key={occ.id}
            to={buildRecipeCatalogHref({ occasion: occ.slug })}
            className={styles.card}
            aria-label={`Visa recept för ${occ.name}`}
          >
            <RecipeImage
              src={occ.imageUrl ?? ''}
              alt=""
              className={styles.image}
              loading="lazy"
              width="400"
              height="250"
            />
            <div className={styles.overlay} aria-hidden="true" />
            <div className={styles.content}>
              <h2 className={styles.cardTitle}>{occ.name}</h2>
              <p className={styles.description}>{occ.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
