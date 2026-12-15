// src/components/CategoryCard/CategoryCard.tsx
// Kategorikort med bild, namn och länk till kategorin
import { Link } from 'react-router-dom';
import type { CategoryInfo } from '../../data/categories';
import { buildRecipeCatalogHref } from '../../utils/recipeSearchParams';
import RecipeImage from '../RecipeImage/RecipeImage';
import styles from './CategoryCard.module.css';

interface CategoryCardProps {
  category: CategoryInfo;
}

export default function CategoryCard({ category }: CategoryCardProps) {
  return (
    <Link
      to={buildRecipeCatalogHref({ category: category.slug })}
      className={styles.card}
      aria-label={`Visa recept i kategorin ${category.name}`}
    >
      <div className={styles.imageWrapper}>
        <RecipeImage
          src={category.imageUrl ?? ''}
          alt=""
          className={styles.image}
          loading="lazy"
          width="400"
          height="300"
        />
      </div>

      <div className={styles.content}>
        <h3 className={styles.name}>{category.name}</h3>
        <span className={styles.count}>
          {category.subcategoryOptions.length} underkategorier
        </span>
      </div>
    </Link>
  );
}
