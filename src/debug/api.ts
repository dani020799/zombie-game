import { formatClock, type ClockTime } from '../core/clock';
import type { Session } from '../core/session';
import { getLocale } from '../i18n';

/** Scriptable QA API on window.__tlc (debug builds / ?debug=1 only). Used by Playwright and by Codex in the console. */
export interface DebugApi {
  ready: () => boolean;
  seed: () => number;
  locale: () => string;
  time: () => ClockTime & { text: string; paused: boolean; speed: number };
  pause: () => void;
  resume: () => void;
  setSpeed: (x: number) => void;
  jumpTo: (t: Partial<ClockTime>) => void;
  advanceMinutes: (m: number) => void;
  rngSample: (label: string, count: number) => number[];
  /** Set by gym scenes (e.g. CombatGymScene): reset/step/spawn/snapshot/events hooks for QA. */
  gym?: Record<string, (...args: never[]) => unknown>;
}

declare global {
  interface Window {
    __tlc?: DebugApi;
  }
}

export function installDebugApi(s: Session, isReady: () => boolean): void {
  window.__tlc = {
    ready: isReady,
    seed: () => s.options.seed,
    locale: () => getLocale(),
    time: () => ({ ...s.clock.time, text: formatClock(s.clock.time), paused: s.clock.paused, speed: s.clock.speed }),
    pause: () => s.clock.pause('debug'),
    resume: () => s.clock.resume('debug'),
    setSpeed: (x) => s.clock.setSpeed(x),
    jumpTo: (t) => s.clock.jumpTo(t),
    advanceMinutes: (m) => s.clock.advanceMinutes(m),
    rngSample: (label, count) => {
      const r = s.rng.fork(label);
      return Array.from({ length: count }, () => r.int(0, 99));
    },
  };
}
