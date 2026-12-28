export const LANGUAGE = { UK: 'uk', EN: 'en' } as const;

export const languages = [
  { code: LANGUAGE.UK, label: 'UA', name: 'Українська' },
  { code: LANGUAGE.EN, label: 'ENG', name: 'English' },
] as const;

export type Language = (typeof languages)[number]['code'];
export const DEFAULT_LANGUAGE: Language = LANGUAGE.UK;
export const storageKey = 'warehouse.language';

export function isLanguage(value: unknown): value is Language {
  return languages.some(({ code }) => code === value);
}

export function parseLanguage(value: unknown): Language {
  return isLanguage(value) ? value : DEFAULT_LANGUAGE;
}
