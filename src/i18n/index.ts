import { I18nStrings, en } from './en';
import { ka } from './ka';

export type Locale = 'ka' | 'en';

export const LOCALE_STORAGE_KEY = 'red-queen-locale';

export const DICTIONARIES: Record<Locale, I18nStrings> = {
  ka,
  en,
};

export function loadSavedLocale(): Locale {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (saved === 'en' || saved === 'ka') {
        return saved;
      }
    }
  } catch {
    // Ignore storage access errors (private browsing / sandbox)
  }
  return 'ka'; // Georgian is the default language
}

export function saveLocale(locale: Locale): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function getStrings(locale: Locale): I18nStrings {
  return DICTIONARIES[locale];
}

export type { I18nStrings };
