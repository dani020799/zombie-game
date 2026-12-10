import type tuningJson from '../../data/tuning/combat.json';

export type Tuning = typeof tuningJson;
export type AttackKind = 'light1' | 'light2' | 'light3' | 'heavy' | 'dodgeAttack';
export type WeaponKind = 'pistol' | 'shotgun';
export type HitKind = AttackKind | WeaponKind | 'slam';

export interface WeaponAmmo {
  mag: number;
  reserve: number;
  cooldown: number;
}

export interface GunState {
  mode: 'melee' | 'gun';
  weapon: WeaponKind;
  drawTick: number; // >0 while drawing/swapping
  reloadTick: number; // -1 = not reloading; else progress ticks of the current reload (or current shell)
  weapons: Record<WeaponKind, WeaponAmmo>;
}

export interface Vec {
  x: number;
  y: number;
}

/** One logic tick of input. `held` and `pressed` are physical key codes / mouse buttons ("Mouse0", "Mouse2"). */
export interface TickInput {
  held: ReadonlySet<string>;
  pressed: ReadonlySet<string>;
  aim: Vec; // world position of the cursor
}

export type PlayerPhase = 'free' | 'roll' | 'attack' | 'hurt' | 'dead' | 'dash' | 'slam';

export interface PlayerState {
  pos: Vec;
  vel: Vec;
  facing: Vec; // unit vector
  hp: number;
  stamina: number;
  staminaIdleTicks: number;
  phase: PlayerPhase;
  phaseTick: number;
  rollDir: Vec;
  rollCooldown: number;
  ticksSinceRoll: number;
  attack: AttackKind | null;
  attackDir: Vec;
  /** melee damage multiplier captured at swing start (QA M05-04) */
  attackMul: number;
  comboIndex: number; // 0..2 within the light chain
  buffer: { kind: 'light' | 'heavy'; tick: number } | null;
  hitIds: Set<number>;
}

export type WalkerStateName =
  'wander' | 'notice' | 'investigate' | 'chase' | 'telegraph' | 'lunge' | 'recover' | 'stagger' | 'dead';

export interface WalkerState {
  id: number;
  pos: Vec;
  vel: Vec;
  kb: Vec; // knockback velocity, decays
  hp: number;
  state: WalkerStateName;
  stateTick: number;
  heading: Vec;
  wanderTicks: number;
  lungeHit: boolean;
  lungeMoving: boolean; // true on ticks where the lunge moved (damage window)
  target: Vec | null; // investigate destination (latest qualifying noise)
  lastPos: Vec | null; // investigate progress check
  stuckTicks: number;
  staggerOverride: number | null; // stun length from Ground Slam (M06)
  attackCooldown: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type CombatEvent =
  | { tick: number; type: 'swing'; kind: AttackKind }
  | { tick: number; type: 'hit'; walker: number; kind: HitKind; damage: number; dir: Vec; pos: Vec }
  | { tick: number; type: 'kill'; walker: number; pos: Vec; dir: Vec }
  | { tick: number; type: 'damage'; walker: number; damage: number; hp: number; dir: Vec }
  | { tick: number; type: 'iframeBlock'; walker: number }
  | { tick: number; type: 'roll' }
  | { tick: number; type: 'rollDenied'; reason: 'cooldown' | 'stamina' | 'busy' }
  | { tick: number; type: 'comboAdvance'; from: AttackKind; to: AttackKind }
  | { tick: number; type: 'stateChange'; walker: number; from: WalkerStateName; to: WalkerStateName }
  | { tick: number; type: 'playerDead'; cause: 'combat' | 'starve' | 'turned' }
  | { tick: number; type: 'shot'; weapon: WeaponKind; hits: number[]; from: Vec; ends: Vec[] }
  | { tick: number; type: 'noise'; pos: Vec; radius: number }
  | { tick: number; type: 'reloadStart'; weapon: WeaponKind }
  | { tick: number; type: 'reloadDone'; weapon: WeaponKind; loaded: number }
  | { tick: number; type: 'reloadCancel'; weapon: WeaponKind; reason: 'roll' | 'holster' | 'swap' | 'fire' }
  | { tick: number; type: 'dryFire'; weapon: WeaponKind }
  | { tick: number; type: 'weaponSwap'; weapon: WeaponKind }
  | { tick: number; type: 'draw'; mode: 'melee' | 'gun' }
  // M05 survival
  | { tick: number; type: 'searchStart'; container: number }
  | { tick: number; type: 'searchCancel'; container: number; reason: string }
  | { tick: number; type: 'searchDone'; container: number; taken: ItemQty[]; left: ItemQty[] }
  | { tick: number; type: 'itemUsed'; slot: number; item: string }
  | { tick: number; type: 'itemUseDenied'; slot: number; reason: string }
  | { tick: number; type: 'equip'; item: string; rarity: Rarity }
  | { tick: number; type: 'weaponBroke'; item: string }
  | { tick: number; type: 'infected'; amount: number; total: number }
  | { tick: number; type: 'needThreshold'; need: 'hunger' | 'thirst'; below: boolean }
  | { tick: number; type: 'starve'; need: 'hunger' | 'thirst'; hp: number }
  // M06 the System
  | { tick: number; type: 'crit'; walker: number; damage: number }
  | { tick: number; type: 'abilityInterrupt'; id: string }
  | { tick: number; type: 'slamImpact'; hits: number[] }
  | { tick: number; type: 'xp'; amount: number; total: number }
  | { tick: number; type: 'levelUp'; level: number; points: number }
  | { tick: number; type: 'pointSpent'; stat: string; value: number }
  | { tick: number; type: 'abilityUsed'; slot: string; id: string }
  | { tick: number; type: 'abilityDenied'; slot: string; reason: string }
  | { tick: number; type: 'abilityEnd'; id: string }
  | { tick: number; type: 'unlock'; slot: string; id: string };

export type Rarity = 'white' | 'green' | 'blue' | 'purple' | 'gold';
export interface ItemQty {
  id: string;
  qty: number;
  rarity?: Rarity;
}

export const len = (v: Vec) => Math.hypot(v.x, v.y);
export const norm = (v: Vec): Vec => {
  const l = len(v);
  return l > 1e-9 ? { x: v.x / l, y: v.y / l } : { x: 0, y: 0 };
};
export const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
export const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);
