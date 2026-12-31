// src/components/RecipeImage/RecipeImage.tsx
// Smart bildkomponent med automatisk fallback vid saknade eller brutna bilder
import { useState } from 'react';
import styles from './RecipeImage.module.css';

interface RecipeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackText?: string;
  fallbackSrc?: string;
  fallbackAlt?: string;
  loading?: 'lazy' | 'eager';
  width?: string | number;
  height?: string | number;
}

export default function RecipeImage(props: RecipeImageProps) {
  // En ändrad bildadress får ett nytt laddningstillstånd.
  return <RecipeImageSource key={props.src} {...props} />;
}

function RecipeImageSource({
  src,
  alt,
  className = '',
  fallbackText,
  fallbackSrc,
  fallbackAlt,
  loading = 'lazy',
  width,
  height,
}: RecipeImageProps) {
  const [hasError, setHasError] = useState(false);
  const [fallbackHasError, setFallbackHasError] = useState(false);
  const showFallback = hasError || !src;
  const displaySrc = showFallback ? fallbackSrc : src;
  const displayAlt = showFallback ? fallbackAlt ?? alt : alt;

  // Om bilden misslyckas med att ladda eller src saknas, visa fallback-vy
  if (!displaySrc || fallbackHasError || (hasError && fallbackSrc === src)) {
    return (
      <div
        className={`${styles.fallback} ${className}`}
        role={displayAlt ? 'img' : undefined}
        aria-label={displayAlt || undefined}
        aria-hidden={displayAlt ? undefined : true}
      >
        <span className={styles.fallbackIcon} aria-hidden="true">
          👩‍🍳
        </span>
        <span className={styles.fallbackText}>
          {fallbackText || displayAlt || 'Kingas Kitchen'}
        </span>
      </div>
    );
  }

  return (
    <img
      key={displaySrc}
      src={displaySrc}
      alt={displayAlt}
      className={`${styles.image} ${className}`}
      loading={loading}
      width={width}
      height={height}
      onError={() => showFallback ? setFallbackHasError(true) : setHasError(true)}
    />
  );
}
