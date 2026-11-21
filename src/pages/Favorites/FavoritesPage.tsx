// src/pages/Favorites/FavoritesPage.tsx
// Sida för sparade favoritrecept
import { Link } from 'react-router-dom';

export default function FavoritesPage() {
  return (
    <div className="container" style={{ paddingBlock: 'var(--space-xl)' }}>
      <h1>Mina favoriter</h1>
      <p>Här samlas alla recept du har hjärtmarkerat.</p>
      <Link to="/recept" style={{ display: 'inline-block', marginBlockStart: 'var(--space-md)' }}>
        Hitta recept att spara som favoriter →
      </Link>
    </div>
  );
}
