import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/mukta/devanagari-400.css';
import '@fontsource/mukta/devanagari-600.css';
import '@fontsource/mukta/devanagari-700.css';
import '@fontsource/mukta/latin-400.css';
import '@fontsource/mukta/latin-600.css';
import '@fontsource/mukta/latin-700.css';
import './ui/styles/tokens.css';
import './ui/styles/base.css';
import './ui/styles/components.css';
import './ui/styles/entry.css';
import './ui/styles/home.css';
import { getPwaInstallController } from './ui/pwaInstall';
import { App } from './App';

// Capture beforeinstallprompt early, before the user navigates to Settings.
getPwaInstallController();

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element #root was not found.');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
