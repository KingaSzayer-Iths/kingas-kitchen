// src/pages/NotFound/NotFoundPage.tsx
// 404-sida när en sökväg inte existerar
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="container" style={{ paddingBlock: 'var(--space-3xl)', textAlign: 'center' }}>
      <h1>404 – Sidan hittades inte</h1>
      <p>Hoppsan! Den sida du letar efter verkar ha försvunnit eller flyttats.</p>
      <Link
        to="/"
        style={{
          display: 'inline-block',
          paddingBlock: 'var(--space-xs)',
          paddingInline: 'var(--space-md)',
          backgroundColor: 'var(--color-primary)',
          color: 'var(--color-primary-contrast)',
          borderRadius: 'var(--radius-sm)',
          textDecoration: 'none',
          fontWeight: 'var(--font-weight-semibold)',
        }}
      >
        Tillbaka till startsidan
      </Link>
    </div>
  );
}
