import en from './en.json';
import mr from './mr.json';

export type Language = 'mr' | 'en';
export type TranslationKey = keyof typeof mr;
export type Messages = Record<TranslationKey, string>;

export const DEFAULT_LANGUAGE: Language = 'mr';

const MESSAGES: Record<Language, Messages> = {
  mr,
  en,
};

export function isLanguage(value: unknown): value is Language {
  return value === 'mr' || value === 'en';
}

export function translate(language: Language, key: TranslationKey): string {
  return MESSAGES[language][key];
}

export function getMessages(language: Language): Messages {
  return MESSAGES[language];
}
