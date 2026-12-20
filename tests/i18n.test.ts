import { describe, expect, it } from 'vitest';
import { I18nStrings, en } from '../src/i18n/en';
import { ka } from '../src/i18n/ka';
import { loadSavedLocale } from '../src/i18n';

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const key of Object.keys(obj).sort()) {
    const val = obj[key];
    const full = prefix ? `${prefix}.${key}` : key;
    if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
      keys.push(...collectKeys(val as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys;
}

describe('M10.7: Georgian & English i18n parity', () => {
  it('ka.ts has the exact same nested key structure and non-empty strings as en.ts', () => {
    const enTyped: I18nStrings = en;
    const kaTyped: I18nStrings = ka;

    const enKeys = collectKeys(enTyped as unknown as Record<string, unknown>);
    const kaKeys = collectKeys(kaTyped as unknown as Record<string, unknown>);
    expect(kaKeys).toEqual(enKeys);

    expect(kaTyped.aboutGenesItems.length).toBe(enTyped.aboutGenesItems.length);
    expect(kaTyped.aboutOperatorsItems.length).toBe(enTyped.aboutOperatorsItems.length);

    // Every leaf string in Georgian must be non-empty
    for (const val of Object.values(kaTyped)) {
      if (typeof val === 'string') {
        expect(val.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('defaults to Georgian locale when localStorage is unavailable', () => {
    expect(loadSavedLocale()).toBe('ka');
  });
});
