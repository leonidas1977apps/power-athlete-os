import { watchTheme } from './lib/theme';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { release } from './lib/dbGuard';
import { lockZoom } from './lib/zoom';
import { prefs } from './lib/prefs';
import './index.css';

watchTheme();
lockZoom();
// Lets go of the database before a reload. A connection left open can leave the next page waiting on it.
addEventListener('pagehide', release);
// A background page the phone freezes must not sit on the database.
document.addEventListener('freeze', release);
prefs.countOpen();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
