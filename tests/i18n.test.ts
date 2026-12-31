import { describe, expect, it } from 'vitest';
import {
  getSavedLanguage,
  LANGUAGE_STORAGE_KEY,
  saveLanguage,
  type StorageLike,
} from '../src/data/settings';
import en from '../src/i18n/en.json';
import mr from '../src/i18n/mr.json';
import { DEFAULT_LANGUAGE, isLanguage, translate } from '../src/i18n/t';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key) {
      return data.get(key) ?? null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
  };
}

function createThrowingStorage(): StorageLike {
  return {
    getItem() {
      throw new Error('storage blocked');
    },
    setItem() {
      throw new Error('storage full');
    },
  };
}

describe('i18n language files', () => {
  it('has the exact same keys in mr.json and en.json', () => {
    const mrKeys = Object.keys(mr).sort();
    const enKeys = Object.keys(en).sort();
    expect(mrKeys).toEqual(enKeys);
  });

  it('has no empty text values in either language file', () => {
    for (const [key, value] of Object.entries(mr)) {
      expect(value.trim().length, `Empty Marathi value for ${key}`).toBeGreaterThan(0);
    }
    for (const [key, value] of Object.entries(en)) {
      expect(value.trim().length, `Empty English value for ${key}`).toBeGreaterThan(0);
    }
  });

  it('defaults to Marathi and returns translated strings', () => {
    expect(DEFAULT_LANGUAGE).toBe('mr');
    expect(translate('mr', 'appName')).toBe('मनी डायरी');
    expect(translate('en', 'appName')).toBe('Money Diary');
    expect(translate('mr', 'totalBalance')).toBe('एकूण शिल्लक');
    expect(translate('en', 'totalBalance')).toBe('Total balance');
    expect(isLanguage('mr')).toBe(true);
    expect(isLanguage('en')).toBe(true);
    expect(isLanguage('hi')).toBe(false);
  });
});

describe('language setting persistence', () => {
  it('defaults to Marathi when storage is empty or invalid', () => {
    expect(getSavedLanguage(createMemoryStorage())).toBe('mr');
    expect(getSavedLanguage(createMemoryStorage({ [LANGUAGE_STORAGE_KEY]: 'fr' }))).toBe('mr');
    expect(getSavedLanguage(null)).toBe('mr');
  });

  it('keeps the selected language after reload', () => {
    const storage = createMemoryStorage();
    expect(saveLanguage('en', storage)).toBe(true);
    expect(getSavedLanguage(storage)).toBe('en');

    expect(saveLanguage('mr', storage)).toBe(true);
    expect(getSavedLanguage(storage)).toBe('mr');
  });

  it('handles blocked or full storage safely without throwing', () => {
    const storage = createThrowingStorage();
    expect(getSavedLanguage(storage)).toBe('mr');
    expect(saveLanguage('en', storage)).toBe(false);
  });
});
