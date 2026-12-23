import { useEffect, useState, type ReactNode } from 'react';
import { messages, storageKey, type Language } from '@/i18n/messages';
import { LanguageContext } from '@/i18n/useLanguage';

interface LanguageProviderProps {
  children: ReactNode;
}

function readLanguage(): Language {
  try {
    return localStorage.getItem(storageKey) === 'en' ? 'en' : 'uk';
  } catch {
    return 'uk';
  }
}

export function LanguageProvider({ children }: LanguageProviderProps) {
  const [language, setLanguage] = useState(readLanguage);
  const t = messages[language];

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = `Warehouse ERP — ${t.title}`;
  }, [language, t]);

  function selectLanguage(next: Language) {
    setLanguage(next);
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      return;
    }
  }

  return (
    <LanguageContext value={{ language, setLanguage: selectLanguage, t }}>
      {children}
    </LanguageContext>
  );
}
