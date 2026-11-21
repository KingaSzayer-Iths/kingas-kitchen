// src/App.tsx
// Huvudkomponent för Kingas Kitchen

export default function App() {
  return (
    <>
      {/* Tillgänglighetslänk för tangentbordsanvändare */}
      <a href="#main-content" className="skip-link">
        Hoppa till huvudinnehåll
      </a>

      <main
        id="main-content"
        className="container"
        style={{ paddingBlock: 'var(--space-2xl)' }}
      >
        <h1>Välkommen till Kingas Kitchen</h1>
        <p>
          En personlig digital receptbok med inspiration till förrätter, huvudrätter,
          efterrätter, bakning och festliga tillfällen.
        </p>
      </main>
    </>
  );
}
