// src/pages/Categories/CategoriesPage.tsx
// Sida för receptkategorier
import { CATEGORIES } from '../../data/categories';

export default function CategoriesPage() {
  return (
    <div className="container" style={{ paddingBlock: 'var(--space-xl)' }}>
      <h1>Receptkategorier</h1>
      <p>Utforska våra {CATEGORIES.length} olika kategorier för varje typ av maträtt.</p>
    </div>
  );
}
