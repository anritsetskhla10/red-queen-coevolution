import { describe, expect, it } from 'vitest';
import { en } from '../src/i18n/en';

describe('scaffold smoke test', () => {
  it('loads i18n strings', () => {
    expect(en.appTitle).toContain('Red Queen');
  });
});
