
// src/main.tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Lokalt typsnitt för varumärkets namn
import '@fontsource/great-vibes/400.css';

// Globala stilfiler i logisk ordning
import './styles/reset.css';
import './styles/variables.css';
import './styles/globals.css';
import './styles/utilities.css';

import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
