import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Globala stilfiler i logisk ordning: reset -> variabler -> globala stilar -> utility-klasser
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
