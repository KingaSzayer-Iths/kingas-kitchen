// src/pages/Home/HomePage.tsx
// Startsida med Hero, Kategorikarusell, Utvalda recept och Inspiration efter tillfälle
import { Link } from 'react-router-dom';
import Hero from '../../components/Hero/Hero';
import CategoryCarousel from '../../components/CategoryCarousel/CategoryCarousel';
import FeaturedCarousel from '../../components/FeaturedCarousel/FeaturedCarousel';
import { OCCASIONS } from '../../data/occasions';
import RecipeImage from '../../components/RecipeImage/RecipeImage';
import { buildRecipeCatalogHref } from '../../utils/recipeSearchParams';
import styles from './HomePage.module.css';

// Startsidan har ett eget urval och följer inte tillfällesregistrets ordning.
const HIGHLIGHTED_OCCASION_IDS = ['Vardagsmiddag', 'Helgmiddag', 'Frukost', 'Brunch'] as const satisfies
  readonly (typeof OCCASIONS)[number]['id'][];
const highlightedOccasions = HIGHLIGHTED_OCCASION_IDS.flatMap((id) =>
  OCCASIONS.find((occasion) => occasion.id === id) ?? []
);

export default function HomePage() {
  return (
    <>
      {/* 1. Hero-sektion */}
      <Hero />

      {/* 2. Horisontell kategorikarusell med auto-växling */}
      <CategoryCarousel />

      {/* 3. Utvalda recept med manuell bläddring */}
      <FeaturedCarousel />

      {/* 4. Inspiration efter tillfälle */}
      <section className={styles.occasionsSection} aria-labelledby="occasions-heading">
        <div className="container">
          <div className={styles.occasionsHeader}>
            <span className={styles.sectionBadge}>Inspiration</span>
            <h2 id="occasions-heading" className={styles.occasionsTitle}>
              Recept för livets alla stunder
            </h2>
            <p className={styles.occasionsIntro}>
              Oavsett om du söker en snabb vardagsmiddag, en lång helgfrukost eller en storslagen festmåltid.
            </p>
          </div>

          <div className={styles.occasionsGrid}>
            {highlightedOccasions.map((occ) => (
              <Link key={occ.id} to={buildRecipeCatalogHref({ occasion: occ.slug })} className={styles.occasionCard}>
                <RecipeImage
                  src={occ.imageUrl ?? ''}
                  alt=""
                  className={styles.occasionImage}
                  loading="lazy"
                  width="300"
                  height="160"
                />
                <div className={styles.occasionOverlay} aria-hidden="true" />
                <div className={styles.occasionContent}>
                  <h3 className={styles.occasionName}>{occ.name}</h3>
                  <p className={styles.occasionDesc}>{occ.description}</p>
                </div>
              </Link>
            ))}
          </div>

          <div style={{ textAlign: 'center', marginBlockStart: 'var(--space-xl)' }}>
            <Link
              to="/tillfallen"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 'var(--space-2xs)',
                fontWeight: 'var(--font-weight-semibold)',
                color: 'var(--color-primary)',
              }}
            >
              Se alla tillfällen och högtider <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
