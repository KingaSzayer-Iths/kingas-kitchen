// src/pages/Occasions/OccasionsPage.tsx
// Sida för tillfällen och högtider
import { OCCASIONS } from '../../data/occasions';

export default function OccasionsPage() {
  return (
    <div className="container" style={{ paddingBlock: 'var(--space-xl)' }}>
      <h1>Recept efter tillfälle</h1>
      <p>Hitta inspiration till vardagsmiddagar, bruncher och årets alla {OCCASIONS.length} högtider och tillfällen.</p>
    </div>
  );
}
