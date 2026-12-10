/** Global tunables. Balance values live in src/data/*.json from S1 on; engine-level constants live here. */

/** Internal render resolution (pixel-art canvas, scaled to fit the window). */
export const GAME_WIDTH = 640;
export const GAME_HEIGHT = 360;

/** Base font size for the 8x16 Unifont pixel font (keep at multiples of 16 for crisp glyphs). */
export const FONT_FAMILY = 'Unifont';
export const FONT_SIZE = 16;

/** Time scales (PLAN.md section 3). */
export const TIME = {
  /** Normal play: 1 in-game hour = 2 real minutes → 1 in-game minute = 2 real seconds. */
  normalRealMsPerGameMinute: 2000,
  /** Prologue: 90 in-game minutes over this many real minutes. */
  prologueRealMinutes: 12,
  prologueGameMinutes: 90,
  /** First night (19:30 → 06:00 = 630 in-game minutes) over this many real minutes. */
  firstNightRealMinutes: 10,
  firstNightGameMinutes: 630,
  /** Debug/QA speed multipliers offered by the overlay. */
  debugSpeeds: [1, 10, 60] as const,
} as const;

/** Real ms per game minute for a segment that compresses `gameMinutes` into `realMinutes`. */
export function realMsPerGameMinute(realMinutes: number, gameMinutes: number): number {
  return (realMinutes * 60_000) / gameMinutes;
}
