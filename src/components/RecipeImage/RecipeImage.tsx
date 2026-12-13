// src/components/RecipeImage/RecipeImage.tsx
// Smart bildkomponent med automatisk fallback vid saknade eller brutna bilder
import { useState } from 'react';
import styles from './RecipeImage.module.css';

interface RecipeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackText?: string;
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
  loading = 'lazy',
  width,
  height,
}: RecipeImageProps) {
  const [hasError, setHasError] = useState(false);

  // Om bilden misslyckas med att ladda eller src saknas, visa fallback-vy
  if (hasError || !src) {
    return (
      <div
        className={`${styles.fallback} ${className}`}
        role={alt ? 'img' : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
      >
        <span className={styles.fallbackIcon} aria-hidden="true">
          👩‍🍳
        </span>
        <span className={styles.fallbackText}>
          {fallbackText || alt || 'Kingas Kitchen'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={`${styles.image} ${className}`}
      loading={loading}
      width={width}
      height={height}
      onError={() => setHasError(true)}
    />
  );
}
