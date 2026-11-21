// src/components/CategoryCarousel/CategoryCarousel.tsx
// Tillgänglig kategorikarusell med auto-växling, paus vid hover/fokus och reduced motion-stöd
import { useState, useEffect, useRef } from 'react';
import { CATEGORIES } from '../../data/categories';
import CategoryCard from '../CategoryCard/CategoryCard';
import styles from './CategoryCarousel.module.css';

export default function CategoryCarousel() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [visibleCount, setVisibleCount] = useState(4);
  const timerRef = useRef<number | null>(null);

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

  // Automatisk växling var 4:e sekund (pausas vid hover, fokus eller reduced-motion)
  useEffect(() => {
    // Kontrollera om användaren har aktiverat minskad rörelse
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const prefersReducedMotion = mediaQuery.matches;

    if (isPaused || prefersReducedMotion || maxIndex === 0) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = window.setInterval(() => {
      setCurrentIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));
    }, 4000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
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
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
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
