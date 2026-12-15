// src/components/CategoryCarousel/CategoryCarousel.tsx
// Tillgänglig kategorikarusell med auto-växling, paus vid hover/fokus och reduced motion-stöd
import { useState, useEffect } from 'react';
import { CATEGORIES } from '../../data/categories';
import CategoryCard from '../CategoryCard/CategoryCard';
import styles from './CategoryCarousel.module.css';

const AUTO_ADVANCE_INTERVAL_MS = 3400;

export default function CategoryCarousel() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  const [visibleCount, setVisibleCount] = useState(4);
  const isPaused = isHovered || hasFocus;

  // Beräkna hur många kort som syns baserat på fönsterbredd
  useEffect(() => {
    const updateVisibleCount = () => {
      const width = window.innerWidth;
      if (width >= 1024) {
        setVisibleCount(4); // 4 på desktop
      } else if (width >= 768) {
        setVisibleCount(3); // 3 på surfplatta
      } else if (width >= 520) {
        setVisibleCount(2); // 2 på liten surfplatta
      } else {
        setVisibleCount(1); // 1 på mobil
      }
    };

    updateVisibleCount();
    window.addEventListener('resize', updateVisibleCount);
    return () => window.removeEventListener('resize', updateVisibleCount);
  }, []);

  const maxIndex = Math.max(0, CATEGORIES.length - visibleCount);

  // Håll currentIndex inom giltigt intervall när fönsterstorlek ändras
  useEffect(() => {
    if (currentIndex > maxIndex) {
      setCurrentIndex(maxIndex);
    }
  }, [maxIndex, currentIndex]);

  // Pausa automatisk växling vid hover, fokus eller minskad rörelse.
  useEffect(() => {
    if (isPaused || maxIndex === 0) return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer: number | undefined;

    const syncTimer = () => {
      window.clearInterval(timer);
      if (!mediaQuery.matches) {
        timer = window.setInterval(() => {
          setCurrentIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));
        }, AUTO_ADVANCE_INTERVAL_MS);
      }
    };

    syncTimer();
    mediaQuery.addEventListener('change', syncTimer);
    return () => {
      mediaQuery.removeEventListener('change', syncTimer);
      window.clearInterval(timer);
    };
  }, [isPaused, maxIndex]);

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev <= 0 ? maxIndex : prev - 1));
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));
  };

  // Beräkna translation i procent: varje steg flyttar med ett korts bredd + gap
  const stepPercentage = 100 / visibleCount;
  const transformStyle = {
    transform: `translateX(-${currentIndex * stepPercentage}%)`,
  };

  return (
    <section
      className={styles.section}
      aria-roledescription="carousel"
      aria-label="Receptkategorier"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => setHasFocus(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHasFocus(false);
      }}
    >
      <div className="container">
        <div className={styles.header}>
          <div className={styles.titleGroup}>
            <span className={styles.sectionBadge}>Utforska</span>
            <h2 className={styles.title}>Receptkategorier</h2>
          </div>

          {/* Karusellkontroller */}
          <div className={styles.controls}>
            <button
              type="button"
              className={styles.arrowButton}
              onClick={handlePrev}
              aria-label="Föregående kategorier"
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
              aria-label="Nästa kategorier"
              title="Nästa"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </div>
        </div>

        {/* Karusellvy */}
        <div className={styles.viewport}>
          <div className={styles.track} style={transformStyle}>
            {CATEGORIES.map((category) => (
              <div key={category.id} className={styles.slide}>
                <CategoryCard category={category} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
