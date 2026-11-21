// src/pages/RecipeDetails/RecipeDetailsPage.tsx
// Detaljsida för ett enskilt recept
import { useParams, Link } from 'react-router-dom';
import { INITIAL_RECIPES } from '../../data/recipes';

export default function RecipeDetailsPage() {
  const { slug } = useParams<{ slug: string }>();
  const recipe = INITIAL_RECIPES.find((r) => r.slug === slug);

  if (!recipe) {
    return (
      <div className="container" style={{ paddingBlock: 'var(--space-2xl)', textAlign: 'center' }}>
        <h2>Receptet kunde inte hittas</h2>
        <p>Vi hittade tyvärr inget recept med adressen "{slug}".</p>
        <Link to="/recept" style={{ fontWeight: 'var(--font-weight-semibold)' }}>
          ← Tillbaka till alla recept
        </Link>
      </div>
    );
  }

  return (
    <div className="container" style={{ paddingBlock: 'var(--space-xl)' }}>
      <nav aria-label="Brödsmulor" style={{ marginBlockEnd: 'var(--space-md)' }}>
        <Link to="/recept">Alla recept</Link> / <span>{recipe.title}</span>
      </nav>
      <h1>{recipe.title}</h1>
      <p>{recipe.description}</p>
    </div>
  );
}
