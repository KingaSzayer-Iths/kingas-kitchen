// src/pages/Recipes/RecipesPage.tsx
// Sida som visar alla recept sorterade i svensk bokstavsordning (A–Ö)
import { useMemo } from 'react';
import { INITIAL_RECIPES } from '../../data/recipes';
import { sortRecipesAlphabetically } from '../../utils/sorting';
import RecipeCard from '../../components/RecipeCard/RecipeCard';
import styles from './RecipesPage.module.css';

export default function RecipesPage() {
  // Sortera recepten alfabetiskt (A–Z, Å, Ä, Ö) utan att mutera originaldata
  const sortedRecipes = useMemo(() => {
    return sortRecipesAlphabetically(INITIAL_RECIPES);
  }, []);

  return (
    <div className="container" style={{ paddingBlock: 'var(--space-2xl)' }}>
      <header className={styles.header}>
        <h1 className={styles.title}>Alla recept</h1>
        <p className={styles.intro}>
          Här hittar du alla mina samlade recept, automatiskt sorterade i bokstavsordning från A till Ö.
        </p>
        <p className={styles.count}>Visar {sortedRecipes.length} recept</p>
      </header>

      {/* Responsivt rutnät med receptkort */}
      <div className={styles.grid}>
        {sortedRecipes.map((recipe) => (
          <RecipeCard key={recipe.id} recipe={recipe} />
        ))}
      </div>
    </div>
  );
}
