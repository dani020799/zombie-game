import { describe, expect, it } from 'vitest';
import { Rng, parseSeed } from '../../src/core/rng';

describe('Rng', () => {
  it('is deterministic for the same seed', () => {
    const a = new Rng(123);
    const b = new Rng(123);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('differs for different seeds', () => {
    expect(new Rng(1).next()).not.toEqual(new Rng(2).next());
  });

  it('int stays within inclusive bounds', () => {
    const r = new Rng(7);
    for (let i = 0; i < 2000; i++) {
      const v = r.int(3, 6);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(6);
    }
  });

  it('fork is deterministic and independent of parent draws', () => {
    const a = new Rng(99);
    a.next();
    a.next();
    const b = new Rng(99);
    expect(a.fork('loot').next()).toEqual(b.fork('loot').next());
    expect(b.fork('loot').next()).not.toEqual(b.fork('ai').next());
  });

  it('parseSeed handles numbers, text and empty values', () => {
    expect(parseSeed('42')).toBe(42);
    expect(parseSeed('hello')).toBe(parseSeed('hello'));
    expect(parseSeed('')).toBeNull();
    expect(parseSeed(null)).toBeNull();
  });
});
