import { GameClock } from './clock';
import { TIME } from './config';
import { Rng, parseSeed, randomSeed } from './rng';
import { setLocale, type Locale } from '../i18n';

/** ?scene= values → Phaser scene keys. */
const SCENES: Record<string, string> = {
  lookdev: 'LookDev',
  combat_gym: 'CombatGym',
  survival_gym: 'SurvivalGym',
  system_gym: 'SystemGym',
};

/** Launch options, read from the URL so QA can reproduce any run. */
export interface LaunchOptions {
  seed: number;
  locale: Locale;
  debug: boolean;
  startDay: number;
  startHour: number;
  /** Start scene key (?scene=lookdev). Default: Test. */
  scene: string;
  /** Look-dev only: start at night (?night=1). */
  night: boolean;
}

export function readLaunchOptions(search: string, isDev: boolean): LaunchOptions {
  const q = new URLSearchParams(search);
  const lang = q.get('lang');
  const day = Number(q.get('day') ?? '1');
  const hour = Number(q.get('hour') ?? '18');
  return {
    seed: parseSeed(q.get('seed')) ?? randomSeed(),
    locale: lang === 'en' ? 'en' : 'he',
    debug: isDev || q.get('debug') === '1',
    startDay: Number.isInteger(day) && day >= 1 ? day : 1,
    startHour: Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : 18,
    scene: SCENES[q.get('scene') ?? ''] ?? 'Test',
    night: q.get('night') === '1',
  };
}

/** Process-wide game session: the single RNG root and clock. */
export class Session {
  readonly options: LaunchOptions;
  readonly rng: Rng;
  readonly clock: GameClock;

  constructor(options: LaunchOptions) {
    this.options = options;
    setLocale(options.locale);
    this.rng = new Rng(options.seed);
    this.clock = new GameClock({ day: options.startDay, hour: options.startHour }, TIME.normalRealMsPerGameMinute);
  }
}

let current: Session | null = null;

export function startSession(options: LaunchOptions): Session {
  current = new Session(options);
  return current;
}

export function session(): Session {
  if (!current) throw new Error('Session not started');
  return current;
}
