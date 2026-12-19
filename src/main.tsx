import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Recursive (variable, all axes): MONO=1 + CASL=1 gives the rounded monospace.
import '@fontsource-variable/recursive/full.css';

import './styles/tokens.css';
import './styles/global.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
