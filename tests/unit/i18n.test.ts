import { describe, expect, it } from 'vitest';
import { missingKeys, setLocale, t } from '../../src/i18n';

describe('i18n', () => {
  it('he and en tables have the same keys', () => {
    expect(missingKeys()).toEqual({ inEn: [], inHe: [] });
  });

  it('Hebrew is the default and placeholders are filled', () => {
    setLocale('he');
    expect(t('hud.dayTime', { day: 3, time: '07:05' })).toBe('יום 3 · 07:05');
  });

  it('English works for debug', () => {
    setLocale('en');
    expect(t('hud.day', { day: 2 })).toBe('Day 2');
    setLocale('he');
  });
});
