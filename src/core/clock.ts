import { TIME } from './config';

export const MINUTES_PER_DAY = 24 * 60;

export interface ClockState {
  /** Total in-game minutes since Day 1 00:00. */
  totalMinutes: number;
  paused: boolean;
  speed: number;
  realMsPerGameMinute: number;
}

export interface ClockTime {
  day: number; // 1-based
  hour: number; // 0-23
  minute: number; // 0-59
}

type DayListener = (day: number) => void;

/**
 * The game clock. It is advanced explicitly with tick(realDeltaMs), so it is fully
 * deterministic and unit-testable, and QA can pause it, speed it up or jump in time.
 *
 * - `pause()` is a hard pause (debug, inventory, dialogue).
 * - `speed` multiplies real time (debug ×1/×10/×60).
 * - `realMsPerGameMinute` is the segment rate (normal 2000; prologue and first night are compressed).
 */
export class GameClock {
  private state: ClockState;
  private carryMs = 0;
  private pauseReasons = new Set<string>();
  private dayListeners: DayListener[] = [];

  constructor(start: Partial<ClockTime> = {}, realMsPerGameMinute: number = TIME.normalRealMsPerGameMinute) {
    this.state = {
      totalMinutes: toTotal({ day: start.day ?? 1, hour: start.hour ?? 0, minute: start.minute ?? 0 }),
      paused: false,
      speed: 1,
      realMsPerGameMinute,
    };
  }

  get time(): ClockTime {
    return fromTotal(this.state.totalMinutes);
  }

  get totalMinutes(): number {
    return this.state.totalMinutes;
  }

  get paused(): boolean {
    return this.pauseReasons.size > 0;
  }

  get speed(): number {
    return this.state.speed;
  }

  get rate(): number {
    return this.state.realMsPerGameMinute;
  }

  /** Advance by real elapsed time. Returns the number of whole game minutes that passed. */
  tick(realDeltaMs: number): number {
    if (this.paused || realDeltaMs <= 0) return 0;
    this.carryMs += realDeltaMs * this.state.speed;
    const minutes = Math.floor(this.carryMs / this.state.realMsPerGameMinute);
    if (minutes > 0) {
      this.carryMs -= minutes * this.state.realMsPerGameMinute;
      this.advanceMinutes(minutes);
    }
    return minutes;
  }

  /** Pause for a named reason; the clock runs only when no reasons remain. */
  pause(reason = 'manual'): void {
    this.pauseReasons.add(reason);
  }

  resume(reason = 'manual'): void {
    this.pauseReasons.delete(reason);
  }

  isPausedBy(reason: string): boolean {
    return this.pauseReasons.has(reason);
  }

  setSpeed(multiplier: number): void {
    if (!(multiplier > 0)) throw new RangeError(`GameClock.setSpeed: invalid ${multiplier}`);
    this.state.speed = multiplier;
  }

  setRate(realMsPerGameMinute: number): void {
    if (!(realMsPerGameMinute > 0)) throw new RangeError(`GameClock.setRate: invalid ${realMsPerGameMinute}`);
    this.state.realMsPerGameMinute = realMsPerGameMinute;
  }

  /** Jump to an absolute day/hour/minute. Day-change listeners fire once per day crossed forward. */
  jumpTo(target: Partial<ClockTime>): void {
    const cur = this.time;
    const total = toTotal({
      day: target.day ?? cur.day,
      hour: target.hour ?? cur.hour,
      minute: target.minute ?? cur.minute,
    });
    if (total >= this.state.totalMinutes) {
      this.advanceMinutes(total - this.state.totalMinutes);
    } else {
      // Going backwards is a debug-only operation: no day events fire.
      this.state.totalMinutes = total;
    }
    this.carryMs = 0;
  }

  advanceMinutes(minutes: number): void {
    if (minutes <= 0) return;
    const before = fromTotal(this.state.totalMinutes).day;
    this.state.totalMinutes += minutes;
    const after = fromTotal(this.state.totalMinutes).day;
    for (let d = before + 1; d <= after; d++) {
      for (const l of this.dayListeners) l(d);
    }
  }

  /** Called once each time a new day starts (00:00 rollover). */
  onNewDay(listener: DayListener): () => void {
    this.dayListeners.push(listener);
    return () => {
      this.dayListeners = this.dayListeners.filter((l) => l !== listener);
    };
  }

  serialize(): ClockState {
    return { ...this.state, paused: this.paused };
  }
}

export function toTotal(t: ClockTime): number {
  if (t.day < 1) throw new RangeError('day must be >= 1');
  if (t.hour < 0 || t.hour > 23) throw new RangeError('hour must be 0-23');
  if (t.minute < 0 || t.minute > 59) throw new RangeError('minute must be 0-59');
  return (t.day - 1) * MINUTES_PER_DAY + t.hour * 60 + t.minute;
}

export function fromTotal(total: number): ClockTime {
  const day = Math.floor(total / MINUTES_PER_DAY) + 1;
  const rem = total % MINUTES_PER_DAY;
  return { day, hour: Math.floor(rem / 60), minute: rem % 60 };
}

export function formatClock(t: ClockTime): string {
  return `${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}`;
}
