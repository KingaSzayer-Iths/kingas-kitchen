import { Link } from 'react-router-dom';
import { recipeTags, type RecipeTagId } from '../../data/tags';
import { buildRecipeCatalogHref } from '../../utils/recipeSearchParams';
import styles from './RecipeTags.module.css';

interface RecipeTagsProps {
  tagIds?: readonly RecipeTagId[];
  maxVisible?: number;
}

export default function RecipeTags({ tagIds, maxVisible }: RecipeTagsProps) {
  const tags = recipeTags.filter(({ id }) => tagIds?.includes(id)).slice(0, maxVisible);
  if (!tags.length) return null;

  return (
    <ul className={styles.tags} aria-label="Recepttaggar">
      {tags.map(({ id, labelSv }) => (
        <li key={id}>
          <Link className={styles.tag} to={buildRecipeCatalogHref({ tagIds: [id] })}>{labelSv}</Link>
        </li>
      ))}
    </ul>
  );
}
