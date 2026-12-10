import { describe, expect, it } from 'vitest';
import { GameClock, formatClock, fromTotal, toTotal } from '../../src/core/clock';
import { TIME, realMsPerGameMinute } from '../../src/core/config';

describe('GameClock', () => {
  it('normal rate: 1 in-game hour = 2 real minutes', () => {
    const c = new GameClock({ day: 1, hour: 6 });
    c.tick(2 * 60_000);
    expect(c.time).toEqual({ day: 1, hour: 7, minute: 0 });
  });

  it('keeps sub-minute remainders between ticks', () => {
    const c = new GameClock({ day: 1, hour: 0 });
    for (let i = 0; i < 4; i++) c.tick(500); // 4 × 0.5 s = 2 s = 1 game minute
    expect(c.time.minute).toBe(1);
  });

  it('prologue: 90 game minutes take 12 real minutes', () => {
    const c = new GameClock(
      { day: 1, hour: 18 },
      realMsPerGameMinute(TIME.prologueRealMinutes, TIME.prologueGameMinutes),
    );
    c.tick(12 * 60_000);
    expect(c.time).toEqual({ day: 1, hour: 19, minute: 30 });
  });

  it('first night: 19:30 → 06:00 takes 10 real minutes', () => {
    const c = new GameClock(
      { day: 1, hour: 19, minute: 30 },
      realMsPerGameMinute(TIME.firstNightRealMinutes, TIME.firstNightGameMinutes),
    );
    c.tick(10 * 60_000);
    expect(c.time).toEqual({ day: 2, hour: 6, minute: 0 });
  });

  it('pause stops time; multiple pause reasons stack', () => {
    const c = new GameClock({ day: 1, hour: 10 });
    c.pause('inventory');
    c.pause('debug');
    c.tick(60_000);
    c.resume('inventory');
    c.tick(60_000);
    expect(c.time.hour).toBe(10);
    expect(c.time.minute).toBe(0);
    c.resume('debug');
    c.tick(60_000);
    expect(c.time.minute).toBe(30);
  });

  it('speed multiplies elapsed time', () => {
    const c = new GameClock({ day: 1, hour: 0 });
    c.setSpeed(60);
    c.tick(2_000); // 2 s × 60 = 120 s = 1 game hour
    expect(c.time.hour).toBe(1);
  });

  it('fires the new-day listener exactly once per day crossed', () => {
    const c = new GameClock({ day: 1, hour: 23, minute: 59 });
    const days: number[] = [];
    c.onNewDay((d) => days.push(d));
    c.advanceMinutes(1);
    expect(days).toEqual([2]);
    c.jumpTo({ day: 4, hour: 6 });
    expect(days).toEqual([2, 3, 4]);
    c.jumpTo({ day: 2, hour: 0 }); // backwards: debug only, no events
    expect(days).toEqual([2, 3, 4]);
  });

  it('rejects invalid speed and times', () => {
    const c = new GameClock();
    expect(() => c.setSpeed(0)).toThrow();
    expect(() => toTotal({ day: 0, hour: 0, minute: 0 })).toThrow();
    expect(() => toTotal({ day: 1, hour: 24, minute: 0 })).toThrow();
  });

  it('formats and converts', () => {
    expect(formatClock({ day: 3, hour: 7, minute: 5 })).toBe('07:05');
    expect(fromTotal(toTotal({ day: 3, hour: 7, minute: 5 }))).toEqual({ day: 3, hour: 7, minute: 5 });
  });
});
