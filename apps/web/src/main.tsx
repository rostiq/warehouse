import { LanguageProvider } from './app/providers/LanguageProvider';
import { ThemeProvider } from './app/providers/ThemeProvider';
import { applyTheme, readTheme } from './lib/theme';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryProvider } from './app/providers/QueryProvider';
import './styles/index.css';
import App from './app/App';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found');
}

applyTheme(readTheme());

createRoot(rootElement).render(
  <StrictMode>
    <QueryProvider>
      <LanguageProvider>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </LanguageProvider>
    </QueryProvider>
  </StrictMode>,
);
