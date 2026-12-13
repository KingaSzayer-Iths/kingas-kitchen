// src/components/FeaturedCarousel/FeaturedCarousel.tsx
// Karusell för utvalda recept – endast manuell bläddring med pilar (2 kort på desktop, 1 på mobil)
import { useState, useEffect, useMemo } from 'react';
import { useRecipes } from '../../context/RecipeContext';
import RecipeCard from '../RecipeCard/RecipeCard';
import RecipeFetchNotice from '../RecipeFetchNotice/RecipeFetchNotice';
import { getRecipeFetchStatus } from '../../utils/recipeFetchStatus';
import styles from './FeaturedCarousel.module.css';

export default function FeaturedCarousel() {
  const recipeContext = useRecipes();
  const { recipes, refreshRecipes } = recipeContext;
  const fetchStatus = getRecipeFetchStatus(recipeContext);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [visibleCount, setVisibleCount] = useState(2);

  // Filtrera fram utvalda recept
  const featuredRecipes = useMemo(() => {
    return recipes.filter((r) => r.isFeatured);
  }, [recipes]);

  // Responsiv beräkning: 2 kort på desktop (>= 768px), 1 kort på mobil
  useEffect(() => {
    const updateVisibleCount = () => {
      setVisibleCount(window.innerWidth >= 768 ? 2 : 1);
    };

    updateVisibleCount();
    window.addEventListener('resize', updateVisibleCount);
    return () => window.removeEventListener('resize', updateVisibleCount);
  }, []);

  const maxIndex = Math.max(0, featuredRecipes.length - visibleCount);

  // Återställ om fönsterstorlek ändras
  useEffect(() => {
    if (currentIndex > maxIndex) {
      setCurrentIndex(maxIndex);
    }
  }, [maxIndex, currentIndex]);

  const handlePrev = () => {
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  };

  const handleNext = () => {
    setCurrentIndex((prev) => Math.min(maxIndex, prev + 1));
  };

  const stepPercentage = 100 / visibleCount;
  const transformStyle = {
    transform: `translateX(-${currentIndex * stepPercentage}%)`,
  };

  return (
    <section
      className={styles.section}
      aria-roledescription="carousel"
      aria-label="Utvalda recept"
    >
      <div className="container">
        <div className={styles.header}>
          <div className={styles.titleGroup}>
            <span className={styles.sectionBadge}>Handplockade favoriter</span>
            <h2 className={styles.title}>Utvalda recept</h2>
          </div>

          {/* Manuella kontroller */}
          {featuredRecipes.length > 0 && (
            <div className={styles.controls}>
              <span className={styles.pageIndicator} aria-live="polite">
                {currentIndex + 1}–{Math.min(currentIndex + visibleCount, featuredRecipes.length)} av{' '}
                {featuredRecipes.length}
              </span>

              <button
                type="button"
                className={styles.arrowButton}
                onClick={handlePrev}
                disabled={currentIndex === 0}
                aria-label="Föregående utvalda recept"
                title="Föregående"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
              </button>
              <button
                type="button"
                className={styles.arrowButton}
                onClick={handleNext}
                disabled={currentIndex >= maxIndex}
                aria-label="Nästa utvalda recept"
                title="Nästa"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            </div>
          )}
        </div>

        <RecipeFetchNotice
          status={fetchStatus}
          heading="h3"
          loadingText="Hämtar utvalda recept…"
          onRetry={() => void refreshRecipes()}
        />
        {featuredRecipes.length === 0 ? (
          fetchStatus === 'ready' && <p role="status">Det finns inga utvalda recept just nu.</p>
        ) : (
          <div className={styles.viewport}>
            <div className={styles.track} style={transformStyle}>
              {featuredRecipes.map((recipe, index) => (
                <div
                  key={recipe.id}
                  className={styles.slide}
                  inert={index < currentIndex || index >= currentIndex + visibleCount}
                >
                  <RecipeCard recipe={recipe} heading="h3" />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
