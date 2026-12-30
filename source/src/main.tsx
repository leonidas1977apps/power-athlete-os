import { watchTheme } from './lib/theme';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { db } from './db';
import { lockZoom } from './lib/zoom';
import './index.css';

watchTheme();
lockZoom();
// Lets go of the database before a reload. A connection left open can leave the next page waiting on it.
addEventListener('pagehide', () => db.close({ disableAutoOpen: false }));
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
