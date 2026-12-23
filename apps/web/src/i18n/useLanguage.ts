import { createContext, useContext } from 'react';
import type { Language, Messages } from './messages';

interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: Messages;
}

export const LanguageContext = createContext<LanguageContextValue | null>(null);

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('LanguageProvider is required');
  }
  return context;
}
