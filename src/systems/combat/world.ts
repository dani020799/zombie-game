import { Rng } from '../../core/rng';
import { rayCircle, rayRectExit, rayRect } from './ray';
import {
  dist,
  norm,
  sub,
  type AttackKind,
  type CombatEvent,
  type GunState,
  type HitKind,
  type WeaponKind,
  type PlayerState,
  type Rect,
  type TickInput,
  type Tuning,
  type Vec,
  type WalkerState,
  type WalkerStateName,
} from './types';

const DT = 1 / 60;
export const KEYS = {
  up: 'KeyW',
  down: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  roll: 'Space',
  light: 'Mouse0',
  heavy: 'Mouse2',
  /** gun mode: Mouse0 fires, Mouse2 reloads */
  fire: 'Mouse0',
  reload: 'Mouse2',
  holster: 'KeyX',
  swap: 'KeyC',
} as const;

/**
 * Deterministic combat simulation at a fixed 60 Hz tick (M01 movement/roll, M02 melee, M03 walker).
 * No Phaser here: the gym scene renders from this state, and tests/QA step it tick by tick.
 * All timings are in ticks (PLAN/DESIGN specs, agreed with QA).
 */
export class CombatWorld {
  tick = 0;
  /** Gameplay ticks only (does not advance during hit-stop). The combo buffer ages on this clock. */
  simTick = 0;
  hitStop = 0;
  player: PlayerState;
  walkers: WalkerState[] = [];
  events: CombatEvent[] = [];
  /** Total events ever emitted (the events array is trimmed; consumers track this). */
  eventCount = 0;
  gun: GunState;
  /** external modifiers set by other systems (M05 survival): walk speed, stamina regen, melee damage */
  mods = {
    speed: 1, // survival penalty
    regen: 1, // survival penalty
    meleeDamage: 1, // weapon rarity / fists
    // M06 System
    speedExtra: 1,
    regenExtra: 1,
    meleeExtra: 1,
    damageTaken: 1,
    critChance: 0,
    hpMax: 100,
    staminaMax: 100,
  };
  private critRng: Rng;
  private nextId = 1;
  private rng: Rng;
  private gunRng: Rng;
  /** hit-stop requested by the player's shot this tick (merged in step) */
  private shotStop = 0;
  /** set when an X/C transition happens this tick: it consumes the tick's attack/fire presses (QA M04-01) */
  private transitionConsumed = false;

  constructor(
    public tuning: Tuning,
    public bounds: Rect,
    public obstacles: Rect[],
    seed: number,
  ) {
    this.rng = new Rng(seed);
    this.gunRng = this.rng.fork('guns');
    this.critRng = this.rng.fork('crit');
    this.mods.hpMax = tuning.player.hpMax;
    this.mods.staminaMax = tuning.player.staminaMax;
    this.player = this.makePlayer({ x: bounds.x + bounds.w / 2, y: bounds.y + bounds.h / 2 });
    const G = tuning.guns;
    this.gun = {
      mode: 'melee',
      weapon: 'pistol',
      drawTick: 0,
      reloadTick: -1,
      weapons: {
        pistol: { mag: G.pistol.startMag, reserve: G.pistol.startReserve, cooldown: 0 },
        shotgun: { mag: G.shotgun.startMag, reserve: G.shotgun.startReserve, cooldown: 0 },
      },
    };
  }

  setAmmo(weapon: WeaponKind, mag: number, reserve: number): void {
    this.gun.weapons[weapon].mag = mag;
    this.gun.weapons[weapon].reserve = reserve;
  }

  private makePlayer(pos: Vec): PlayerState {
    const p = this.tuning.player;
    return {
      pos: { ...pos },
      vel: { x: 0, y: 0 },
      facing: { x: 1, y: 0 },
      hp: p.hpMax,
      stamina: p.staminaMax,
      staminaIdleTicks: 0,
      phase: 'free',
      phaseTick: 0,
      rollDir: { x: 1, y: 0 },
      rollCooldown: 0,
      ticksSinceRoll: 999,
      attack: null,
      attackDir: { x: 1, y: 0 },
      attackMul: 1,
      comboIndex: 0,
      buffer: null,
      hitIds: new Set(),
    };
  }

  placePlayer(x: number, y: number): void {
    this.player.pos = { x, y };
    this.player.vel = { x: 0, y: 0 };
  }

  spawnWalker(x: number, y: number): number {
    const id = this.nextId++;
    this.walkers.push({
      id,
      pos: { x, y },
      vel: { x: 0, y: 0 },
      kb: { x: 0, y: 0 },
      hp: this.tuning.walker.hp,
      state: 'wander',
      stateTick: 0,
      heading: { x: 0, y: 1 },
      wanderTicks: 0,
      lungeHit: false,
      lungeMoving: false,
      target: null,
      lastPos: null,
      stuckTicks: 0,
      staggerOverride: null,
      attackCooldown: 0,
    });
    return id;
  }

  clearWalkers(): void {
    this.walkers = [];
  }

  private emit(e: CombatEvent): void {
    this.events.push(e);
    this.eventCount++;
    if (this.events.length > 2000) this.events.splice(0, this.events.length - 2000);
  }

  /** Advance one logic tick. During hit-stop nothing advances except the hit-stop counter. */
  step(input: TickInput): void {
    this.tick++;
    if (this.hitStop > 0) {
      this.hitStop--;
      this.bufferPresses(input); // a press during the freeze survives it (QA M02-01)
      return;
    }
    this.simTick++;
    let stop = 0;
    this.shotStop = 0;
    this.updatePlayer(input);
    stop = Math.max(stop, this.shotStop, this.resolvePlayerHits());
    for (const w of this.walkers) this.updateWalker(w);
    stop = Math.max(stop, this.resolveWalkerHits());
    this.separate();
    this.hitStop = Math.max(this.hitStop, stop);
  }

  // --- player -----------------------------------------------------------------

  isInvulnerable(): boolean {
    const p = this.player;
    const r = this.tuning.roll;
    // phaseTick counts executed roll ticks; the roll tick that just ran is phaseTick - 1
    const t = p.phaseTick - 1;
    if (p.phase === 'dash') return true; // M06 Shadow Dash: i-frames on all its ticks
    return p.phase === 'roll' && t >= r.iframeStart && t <= r.iframeEnd;
  }

  private attackTotal(kind: AttackKind): number {
    const a = this.tuning.attacks[kind];
    return a.startup + a.active + a.recovery;
  }

  /** 'startup' | 'active' | 'recovery' and the tick inside it. */
  attackSubphase(): { sub: 'startup' | 'active' | 'recovery'; t: number } | null {
    const p = this.player;
    if (p.phase !== 'attack' || !p.attack) return null;
    const a = this.tuning.attacks[p.attack];
    const t = Math.max(0, p.phaseTick - 1); // the attack tick that just ran
    if (t < a.startup) return { sub: 'startup', t };
    if (t < a.startup + a.active) return { sub: 'active', t: t - a.startup };
    return { sub: 'recovery', t: t - a.startup - a.active };
  }

  private startAttack(kind: AttackKind, aim: Vec): void {
    const p = this.player;
    const a = this.tuning.attacks[kind];
    p.stamina -= a.stamina;
    if (a.stamina > 0) p.staminaIdleTicks = 0;
    p.phase = 'attack';
    p.phaseTick = 0;
    p.attack = kind;
    const dir = norm(sub(aim, p.pos));
    p.attackDir = dir.x === 0 && dir.y === 0 ? p.facing : dir;
    p.attackMul = this.mods.meleeDamage * this.mods.meleeExtra; // the whole swing keeps this multiplier
    p.facing = p.attackDir;
    p.hitIds = new Set();
    p.vel = { x: 0, y: 0 };
    this.emit({ tick: this.tick, type: 'swing', kind });
  }

  private tryRoll(moveDir: Vec, aim: Vec): boolean {
    const p = this.player;
    const r = this.tuning.roll;
    if (p.phase === 'attack') {
      const sp = this.attackSubphase();
      if (!sp || sp.sub !== 'recovery' || sp.t < this.tuning.combo.rollCancelFromRecoveryTick) {
        this.emit({ tick: this.tick, type: 'rollDenied', reason: 'busy' });
        return false;
      }
    } else if (p.phase !== 'free') {
      this.emit({ tick: this.tick, type: 'rollDenied', reason: 'busy' });
      return false;
    }
    if (p.rollCooldown > 0) {
      this.emit({ tick: this.tick, type: 'rollDenied', reason: 'cooldown' });
      return false;
    }
    if (p.stamina < r.stamina) {
      this.emit({ tick: this.tick, type: 'rollDenied', reason: 'stamina' });
      return false;
    }
    p.stamina -= r.stamina;
    p.staminaIdleTicks = 0;
    p.phase = 'roll';
    p.phaseTick = 0;
    p.attack = null;
    p.buffer = null;
    const dir = moveDir.x === 0 && moveDir.y === 0 ? norm(sub(aim, p.pos)) : moveDir;
    p.rollDir = dir.x === 0 && dir.y === 0 ? p.facing : dir;
    this.emit({ tick: this.tick, type: 'roll' });
    return true;
  }

  private updatePlayer(input: TickInput): void {
    const p = this.player;
    const T = this.tuning;
    if (p.phase === 'dead') return;

    const h = input.held;
    const mx = (h.has(KEYS.right) ? 1 : 0) - (h.has(KEYS.left) ? 1 : 0);
    const my = (h.has(KEYS.down) ? 1 : 0) - (h.has(KEYS.up) ? 1 : 0);
    const moveDir = norm({ x: mx, y: my });
    const pressed = input.pressed;
    let rollEndedThisTick = false;

    // buffer attack presses made during a swing (M02: expires bufferTicks after the press)
    this.bufferPresses(input);
    if (p.buffer && this.simTick - p.buffer.tick > T.combo.bufferTicks) p.buffer = null;

    // M04 tick order: 1 transitions (roll > X > C), 2 timers, 3 reload press, 4 fire
    const rolled = pressed.has(KEYS.roll) && this.tryRoll(moveDir, input.aim);
    const gunOut = this.updateGunBeforeMove(pressed, rolled, input.aim);

    switch (p.phase) {
      case 'free': {
        if (gunOut || this.transitionConsumed) {
          this.freeMove(moveDir, input.aim, gunOut ? T.guns.moveMultiplier : 1);
        } else if (pressed.has(KEYS.heavy) && p.stamina >= T.attacks.heavy.stamina) {
          this.startAttack('heavy', input.aim);
          this.runAttackTick(input.aim);
        } else if (pressed.has(KEYS.light)) {
          const dodge = p.ticksSinceRoll <= T.combo.dodgeAttackWindowTicks;
          p.comboIndex = 0;
          this.startAttack(dodge ? 'dodgeAttack' : 'light1', input.aim);
          this.runAttackTick(input.aim);
        } else {
          this.freeMove(moveDir, input.aim, 1);
        }
        break;
      }
      case 'roll': {
        const r = T.roll;
        const speed = r.distance / (r.ticks * DT);
        this.movePlayer({ x: p.rollDir.x * speed, y: p.rollDir.y * speed });
        p.phaseTick++;
        if (p.phaseTick >= r.ticks) {
          p.phase = 'free';
          p.phaseTick = 0;
          p.rollCooldown = r.cooldownTicks;
          p.ticksSinceRoll = 0;
          rollEndedThisTick = true;
          if (p.buffer) this.consumeBufferFromFree(input.aim);
        }
        break;
      }
      case 'attack':
        this.runAttackTick(input.aim);
        break;
      case 'dash': {
        const D = this.tuning.dash;
        if (p.phaseTick >= D.ticks) {
          // the dash ended after its last movement tick (protected); free from this tick
          p.phase = 'free';
          p.phaseTick = 0;
          this.freeMove(moveDir, input.aim, this.gun.mode === 'gun' ? T.guns.moveMultiplier : 1);
          break;
        }
        const speed = D.distance / (D.ticks * DT);
        this.movePlayer({ x: p.rollDir.x * speed, y: p.rollDir.y * speed });
        p.phaseTick++;
        break;
      }
      case 'slam': {
        const S = this.tuning.slam;
        if (p.phaseTick >= S.windup) {
          this.slamImpact();
          p.phase = 'free';
          p.phaseTick = 0;
          break;
        }
        p.vel = { x: 0, y: 0 };
        p.phaseTick++;
        break;
      }
      case 'hurt': {
        p.vel = scale(p.vel, 0.85);
        this.movePlayer(p.vel);
        p.phaseTick++;
        if (p.phaseTick >= T.player.hurtTicks) {
          p.phase = 'free';
          p.phaseTick = 0;
        }
        break;
      }
    }

    if (p.phase !== 'roll' && !rollEndedThisTick) {
      if (p.rollCooldown > 0) p.rollCooldown--;
      p.ticksSinceRoll++;
    }
    // stamina regen after a short delay
    p.staminaIdleTicks++;
    if (p.staminaIdleTicks > T.player.staminaRegenDelayTicks) {
      p.stamina = Math.min(
        this.mods.staminaMax,
        p.stamina + T.player.staminaRegenPerTick * this.mods.regen * this.mods.regenExtra,
      );
    }
  }

  private freeMove(moveDir: Vec, aim: Vec, mul: number): void {
    const p = this.player;
    const T = this.tuning;
    const speed = T.player.walkSpeed * mul * this.mods.speed * this.mods.speedExtra;
    const target = { x: moveDir.x * speed, y: moveDir.y * speed };
    const moving = moveDir.x !== 0 || moveDir.y !== 0;
    const stepV = speed / (moving ? T.player.accelTicks : T.player.decelTicks);
    p.vel = approach(p.vel, target, stepV);
    if (moving) p.facing = moveDir;
    const aimDir = norm(sub(aim, p.pos));
    if (aimDir.x !== 0 || aimDir.y !== 0) p.facing = aimDir;
    this.movePlayer(p.vel);
  }

  // --- M04 guns -------------------------------------------------------------------

  /** Crit roll on a landed hit only (never on misses/denied inputs). Returns the final damage. */
  private applyCrit(walkerId: number, dmg: number): number {
    const c = Math.min(1, this.mods.critChance);
    if (c <= 0) return dmg;
    if (this.critRng.next() >= c) return dmg;
    const out = dmg * this.tuning.crit.multiplier;
    this.emit({ tick: this.tick, type: 'crit', walker: walkerId, damage: out });
    return out;
  }

  /** Legal like a roll: free, or melee attack recovery from the roll-cancel tick. */
  canEvade(): boolean {
    const p = this.player;
    if (p.phase === 'free') return true;
    if (p.phase !== 'attack') return false;
    const sp = this.attackSubphase();
    return !!sp && sp.sub === 'recovery' && sp.t >= this.tuning.combo.rollCancelFromRecoveryTick;
  }

  /** M06 Shadow Dash (the System layer checks energy/cooldown/unlock). */
  startDash(moveDir: Vec, aim: Vec): boolean {
    if (!this.canEvade()) return false;
    const p = this.player;
    this.cancelReload('roll');
    p.phase = 'dash';
    p.phaseTick = 0;
    p.attack = null;
    p.buffer = null;
    let dir = moveDir.x === 0 && moveDir.y === 0 ? norm(sub(aim, p.pos)) : moveDir;
    if (dir.x === 0 && dir.y === 0) dir = p.facing;
    p.rollDir = dir;
    return true;
  }

  /** M06 Ground Slam wind-up (Adam can't act until impact). */
  startSlam(): boolean {
    const p = this.player;
    if (p.phase !== 'free') return false;
    this.cancelReload('roll');
    p.phase = 'slam';
    p.phaseTick = 0;
    p.vel = { x: 0, y: 0 };
    return true;
  }

  private slamImpact(): void {
    const S = this.tuning.slam;
    const p = this.player;
    const hits: number[] = [];
    for (const w of this.walkers) {
      if (w.state === 'dead' || dist(w.pos, p.pos) > S.radius) continue;
      hits.push(w.id);
      w.hp -= S.damage;
      const dir = norm(sub(w.pos, p.pos));
      this.emit({ tick: this.tick, type: 'hit', walker: w.id, kind: 'slam', damage: S.damage, dir, pos: { ...w.pos } });
      if (w.hp <= 0) {
        this.setWalkerState(w, 'dead');
        this.emit({ tick: this.tick, type: 'kill', walker: w.id, pos: { ...w.pos }, dir });
      } else {
        w.lungeHit = true; // an interrupted lunge can no longer deal damage
        w.staggerOverride = S.stunTicks;
        this.setWalkerState(w, 'stagger');
      }
    }
    this.emit({ tick: this.tick, type: 'slamImpact', hits });
  }

  /** Public reload cancel for ability activations. */
  cancelReloadFor(reason: 'roll'): void {
    this.cancelReload(reason);
  }

  private cancelReload(reason: 'roll' | 'holster' | 'swap' | 'fire'): void {
    if (this.gun.reloadTick < 0) return;
    this.gun.reloadTick = -1;
    this.emit({ tick: this.tick, type: 'reloadCancel', weapon: this.gun.weapon, reason });
  }

  /**
   * Gun steps 1–4 of the agreed tick order. Returns true when the gun is out (melee input is then ignored).
   * Runs only on gameplay ticks (never during hit-stop).
   */
  private updateGunBeforeMove(pressed: ReadonlySet<string>, rolled: boolean, aim: Vec): boolean {
    const g = this.gun;
    const G = this.tuning.guns;
    const p = this.player;
    const busy = g.drawTick > 0; // presses during draw/swap are discarded
    this.transitionConsumed = false;
    // 1 · transitions: roll > X > C (first legal wins); a transition ends this tick's gun input
    if (rolled) {
      this.cancelReload('roll');
    } else if (!busy && pressed.has(KEYS.holster) && (p.phase === 'free' || p.phase === 'roll')) {
      this.cancelReload('holster');
      g.mode = g.mode === 'gun' ? 'melee' : 'gun';
      g.drawTick = G.drawTicks;
      this.transitionConsumed = true;
      this.emit({ tick: this.tick, type: 'draw', mode: g.mode });
      this.tickCooldowns();
      return g.mode === 'gun';
    } else if (!busy && g.mode === 'gun' && pressed.has(KEYS.swap) && (p.phase === 'free' || p.phase === 'roll')) {
      this.cancelReload('swap');
      g.weapon = g.weapon === 'pistol' ? 'shotgun' : 'pistol';
      g.drawTick = G.drawTicks;
      this.transitionConsumed = true;
      this.emit({ tick: this.tick, type: 'weaponSwap', weapon: g.weapon });
      this.tickCooldowns();
      return true;
    }
    // 2 · timers
    if (g.drawTick > 0) g.drawTick--;
    this.tickCooldowns();
    if (g.reloadTick >= 0) {
      g.reloadTick++;
      const W = G[g.weapon];
      const ammo = g.weapons[g.weapon];
      if (g.reloadTick >= W.reloadTicks) {
        const n = W.perShell ? Math.min(1, ammo.reserve) : Math.min(W.mag - ammo.mag, ammo.reserve);
        ammo.mag += n;
        ammo.reserve -= n;
        this.emit({ tick: this.tick, type: 'reloadDone', weapon: g.weapon, loaded: n });
        g.reloadTick = W.perShell && ammo.mag < W.mag && ammo.reserve > 0 ? 0 : -1;
      }
    }
    if (g.mode !== 'gun') return false;
    // presses made while the draw/swap timer was running are discarded; ready on the tick it reaches 0
    if (g.drawTick > 0) return true;
    if (p.phase !== 'free') return true;
    const W = G[g.weapon];
    const ammo = g.weapons[g.weapon];
    // 3 · reload press
    if (pressed.has(KEYS.reload) && g.reloadTick < 0 && ammo.mag < W.mag && ammo.reserve > 0) {
      g.reloadTick = 0;
      this.emit({ tick: this.tick, type: 'reloadStart', weapon: g.weapon });
    }
    // 4 · fire
    if (pressed.has(KEYS.fire) && ammo.cooldown === 0) {
      if (ammo.mag > 0 && (g.reloadTick < 0 || W.perShell)) {
        this.cancelReload('fire');
        this.fire(aim);
      } else if (ammo.mag === 0 && ammo.reserve > 0 && g.reloadTick < 0) {
        g.reloadTick = 0; // empty click auto-starts a reload: no ammo, no noise
        this.emit({ tick: this.tick, type: 'reloadStart', weapon: g.weapon });
      } else if (ammo.mag === 0 && ammo.reserve === 0) {
        this.emit({ tick: this.tick, type: 'dryFire', weapon: g.weapon });
      }
    }
    return true;
  }

  private tickCooldowns(): void {
    for (const k of ['pistol', 'shotgun'] as const) {
      const a = this.gun.weapons[k];
      if (a.cooldown > 0) a.cooldown--;
    }
  }

  private fire(aim: Vec): void {
    const g = this.gun;
    const W = this.tuning.guns[g.weapon];
    const p = this.player;
    const ammo = g.weapons[g.weapon];
    ammo.mag--;
    ammo.cooldown = W.cooldown;
    let base = norm(sub(aim, p.pos));
    if (base.x === 0 && base.y === 0) base = p.facing;
    p.facing = base;
    const baseAng = Math.atan2(base.y, base.x);
    const origin = { ...p.pos };
    const live = this.walkers.filter((w) => w.state !== 'dead');
    const damageBy = new Map<number, number>();
    const ends: Vec[] = [];
    for (let i = 0; i < W.pellets; i++) {
      const ang =
        W.pellets === 1
          ? baseAng + (this.gunRng.next() * 2 - 1) * W.spreadDeg * (Math.PI / 180)
          : baseAng + (-W.spreadDeg + (2 * W.spreadDeg * i) / (W.pellets - 1)) * (Math.PI / 180);
      const dir = { x: Math.cos(ang), y: Math.sin(ang) };
      let maxT = Math.min(W.range, rayRectExit(origin, dir, this.bounds));
      for (const o of this.obstacles) {
        const t = rayRect(origin, dir, o);
        if (t !== null && t < maxT) maxT = t;
      }
      let best: { id: number; t: number } | null = null;
      for (const w of live) {
        const t = rayCircle(origin, dir, w.pos, this.tuning.walker.radius);
        // strict: a target exactly at the blocking distance (incl. 0 inside a solid) is not hit (QA M04-03)
        if (t !== null && t < maxT && (!best || t < best.t)) best = { id: w.id, t };
      }
      if (best) damageBy.set(best.id, (damageBy.get(best.id) ?? 0) + W.damage);
      const len = best ? best.t : maxT;
      ends.push({ x: origin.x + dir.x * len, y: origin.y + dir.y * len });
    }
    // combined damage, one knockback and one hit/kill event per walker (pre-shot state)
    for (const [id, dmg] of damageBy) {
      const w = this.walkers.find((x) => x.id === id)!;
      const dir = norm(sub(w.pos, origin));
      const finalDmg = this.applyCrit(id, dmg);
      w.hp -= finalDmg;
      w.kb = { x: dir.x * W.knockback, y: dir.y * W.knockback };
      const kind: HitKind = g.weapon;
      this.emit({ tick: this.tick, type: 'hit', walker: id, kind, damage: finalDmg, dir, pos: { ...w.pos } });
      if (w.hp <= 0) {
        this.setWalkerState(w, 'dead');
        this.emit({ tick: this.tick, type: 'kill', walker: id, pos: { ...w.pos }, dir });
      } else {
        this.setWalkerState(w, 'stagger');
      }
    }
    if (damageBy.size > 0) this.shotStop = Math.max(this.shotStop, W.hitStop);
    this.emit({ tick: this.tick, type: 'shot', weapon: g.weapon, hits: [...damageBy.keys()], from: origin, ends });
    this.emitNoise(origin, W.noise);
  }

  /** One noise event per accepted shot; audible at dist <= radius (inclusive). */
  emitNoise(pos: Vec, radius: number): void {
    this.emit({ tick: this.tick, type: 'noise', pos: { ...pos }, radius });
    const notice = this.tuning.walker.noticeRadius;
    for (const w of this.walkers) {
      if (w.state !== 'wander' && w.state !== 'notice' && w.state !== 'chase' && w.state !== 'investigate') continue;
      if (dist(w.pos, pos) > radius) continue;
      if (dist(w.pos, this.player.pos) <= notice) {
        w.target = null;
        if (w.state !== 'chase') this.setWalkerState(w, 'chase');
      } else {
        w.target = { ...pos };
        w.stuckTicks = 0;
        w.lastPos = null;
        if (w.state !== 'investigate') this.setWalkerState(w, 'investigate');
      }
    }
  }

  /** Execute one tick of the current attack (lunge during startup+active), then advance. */
  private runAttackTick(aim: Vec): void {
    const p = this.player;
    const a = this.tuning.attacks[p.attack!];
    if (p.phaseTick < a.startup + a.active) {
      const lungeSpeed = a.lunge / ((a.startup + a.active) * DT);
      this.movePlayer({ x: p.attackDir.x * lungeSpeed, y: p.attackDir.y * lungeSpeed });
    }
    p.phaseTick++;
    if (p.phaseTick >= this.attackTotal(p.attack!)) this.finishAttack(aim);
  }

  /** Store attack presses made during a swing or roll; `tick` is on the gameplay clock (simTick). */
  private bufferPresses(input: TickInput): void {
    const p = this.player;
    if (this.gun.mode !== 'melee') return; // no gun input buffer (M04)
    if (p.phase !== 'attack' && p.phase !== 'roll') return;
    if (input.pressed.has(KEYS.light)) p.buffer = { kind: 'light', tick: this.simTick };
    if (input.pressed.has(KEYS.heavy)) p.buffer = { kind: 'heavy', tick: this.simTick };
  }

  private consumeBufferFromFree(aim: Vec): void {
    const p = this.player;
    const b = p.buffer;
    p.buffer = null;
    if (!b) return;
    if (b.kind === 'heavy') {
      if (p.stamina >= this.tuning.attacks.heavy.stamina) this.startAttack('heavy', aim);
    } else {
      p.comboIndex = 0;
      this.startAttack(p.ticksSinceRoll <= this.tuning.combo.dodgeAttackWindowTicks ? 'dodgeAttack' : 'light1', aim);
    }
  }

  private finishAttack(aim: Vec): void {
    const p = this.player;
    const prev = p.attack!;
    const b = p.buffer;
    p.buffer = null;
    if (b) {
      let next: AttackKind | null = null;
      if (b.kind === 'heavy') {
        if (p.stamina >= this.tuning.attacks.heavy.stamina) next = 'heavy';
      } else {
        const chain: AttackKind[] = ['light1', 'light2', 'light3'];
        const isLight = prev === 'light1' || prev === 'light2' || prev === 'light3' || prev === 'dodgeAttack';
        p.comboIndex = isLight ? (p.comboIndex + 1) % 3 : 0;
        next = chain[p.comboIndex]!;
      }
      if (next) {
        this.emit({ tick: this.tick, type: 'comboAdvance', from: prev, to: next });
        this.startAttack(next, aim);
        return;
      }
    }
    p.phase = 'free';
    p.phaseTick = 0;
    p.attack = null;
    p.comboIndex = 0;
  }

  private movePlayer(vel: Vec): void {
    const p = this.player;
    p.pos = this.collide({ x: p.pos.x + vel.x * DT, y: p.pos.y + vel.y * DT }, this.tuning.player.radius);
  }

  /** Clamp to the arena and push out of obstacle rectangles (slides along walls). */
  private collide(pos: Vec, r: number): Vec {
    const b = this.bounds;
    let x = Math.min(b.x + b.w - r, Math.max(b.x + r, pos.x));
    let y = Math.min(b.y + b.h - r, Math.max(b.y + r, pos.y));
    for (const o of this.obstacles) {
      const cx = Math.max(o.x, Math.min(x, o.x + o.w));
      const cy = Math.max(o.y, Math.min(y, o.y + o.h));
      const dx = x - cx;
      const dy = y - cy;
      const d = Math.hypot(dx, dy);
      if (d < r) {
        if (d > 1e-6) {
          x = cx + (dx / d) * r;
          y = cy + (dy / d) * r;
        } else {
          // centre inside the rect: push out on the shortest axis
          const left = x - o.x;
          const right = o.x + o.w - x;
          const top = y - o.y;
          const bottom = o.y + o.h - y;
          const m = Math.min(left, right, top, bottom);
          if (m === left) x = o.x - r;
          else if (m === right) x = o.x + o.w + r;
          else if (m === top) y = o.y - r;
          else y = o.y + o.h + r;
        }
      }
    }
    return { x, y };
  }

  /** Player swing vs walkers during active ticks. Returns the hit-stop to apply (max, never summed). */
  private resolvePlayerHits(): number {
    const p = this.player;
    if (!p.attack || p.phase !== 'attack') return 0;
    const a = this.tuning.attacks[p.attack];
    const t = p.phaseTick - 1; // the attack tick that just ran
    if (t < a.startup || t >= a.startup + a.active) return 0;
    let stop = 0;
    const half = (a.arcDeg / 2) * (Math.PI / 180);
    for (const w of this.walkers) {
      if (w.state === 'dead' || p.hitIds.has(w.id)) continue;
      const d = dist(w.pos, p.pos);
      if (d > a.range + this.tuning.walker.radius) continue;
      const dir = norm(sub(w.pos, p.pos));
      const dot = dir.x * p.attackDir.x + dir.y * p.attackDir.y;
      if (d > 4 && Math.acos(Math.max(-1, Math.min(1, dot))) > half) continue;
      p.hitIds.add(w.id);
      const dmg = this.applyCrit(w.id, a.damage * p.attackMul);
      w.hp -= dmg;
      const kbDir = d > 1e-6 ? dir : p.attackDir;
      w.kb = { x: kbDir.x * a.knockback, y: kbDir.y * a.knockback };
      this.emit({
        tick: this.tick,
        type: 'hit',
        walker: w.id,
        kind: p.attack,
        damage: dmg,
        dir: kbDir,
        pos: { ...w.pos },
      });
      if (w.hp <= 0) {
        this.setWalkerState(w, 'dead');
        this.emit({ tick: this.tick, type: 'kill', walker: w.id, pos: { ...w.pos }, dir: kbDir });
      } else {
        this.setWalkerState(w, 'stagger');
      }
      stop = Math.max(stop, a.hitStop);
    }
    return stop;
  }

  // --- walkers ------------------------------------------------------------------

  private setWalkerState(w: WalkerState, to: WalkerStateName): void {
    if (w.state === to) {
      w.stateTick = 0;
      return;
    }
    this.emit({ tick: this.tick, type: 'stateChange', walker: w.id, from: w.state, to });
    w.state = to;
    w.stateTick = 0;
  }

  private updateWalker(w: WalkerState): void {
    const T = this.tuning.walker;
    const p = this.player;
    const toP = sub(p.pos, w.pos);
    const d = Math.hypot(toP.x, toP.y);
    const dirP = norm(toP);
    let v: Vec = { x: 0, y: 0 };
    const stateBefore = w.state;
    w.lungeMoving = false;
    if (w.attackCooldown > 0) w.attackCooldown--;

    switch (w.state) {
      case 'dead':
        w.kb = scale(w.kb, T.knockbackDecay);
        w.pos = this.collide({ x: w.pos.x + w.kb.x * DT, y: w.pos.y + w.kb.y * DT }, T.radius);
        return;
      case 'wander':
        if (w.wanderTicks <= 0) {
          const ang = this.rng.next() * Math.PI * 2;
          w.heading = { x: Math.cos(ang), y: Math.sin(ang) };
          w.wanderTicks = this.rng.int(60, 120);
        }
        w.wanderTicks--;
        v = scale(w.heading, T.wanderSpeed);
        if (d <= T.noticeRadius && p.phase !== 'dead') this.setWalkerState(w, 'notice');
        break;
      case 'investigate': {
        const t = w.target ?? w.pos;
        const toT = sub(t, w.pos);
        // stuck fallback (QA M04-02): no real progress for stuckTicks → give up and wander
        const moved = w.lastPos ? dist(w.pos, w.lastPos) : 1;
        w.lastPos = { ...w.pos };
        w.stuckTicks = moved < this.tuning.noise.stuckMinMove ? w.stuckTicks + 1 : 0;
        if (w.stuckTicks >= this.tuning.noise.stuckTicks) {
          w.target = null;
          w.stuckTicks = 0;
          this.setWalkerState(w, 'wander');
          break;
        }
        if (d <= T.noticeRadius && p.phase !== 'dead') {
          this.setWalkerState(w, 'chase');
          break;
        }
        if (Math.hypot(toT.x, toT.y) <= this.tuning.noise.arriveRadius) {
          w.target = null;
          this.setWalkerState(w, 'wander');
          break;
        }
        w.heading = norm(toT);
        v = scale(w.heading, T.chaseSpeed);
        break;
      }
      case 'notice':
        if (w.stateTick >= T.noticePauseTicks - 1) this.setWalkerState(w, 'chase');
        break;
      case 'chase':
        if (p.phase === 'dead') {
          this.setWalkerState(w, 'wander');
          break;
        }
        v = scale(dirP, T.chaseSpeed);
        w.heading = dirP;
        if (d <= T.attackRange && w.attackCooldown <= 0) this.setWalkerState(w, 'telegraph');
        break;
      case 'telegraph':
        // the heading follows the player through the last telegraph tick, then locks for the lunge
        w.heading = dirP;
        if (w.stateTick >= T.telegraphTicks - 1) {
          w.lungeHit = false;
          this.setWalkerState(w, 'lunge');
        }
        break;
      case 'lunge':
        v = scale(w.heading, T.lungeSpeed);
        w.lungeMoving = true;
        if (w.stateTick >= T.lungeTicks - 1) {
          this.setWalkerState(w, 'recover');
          w.attackCooldown = T.recoveryTicks;
        }
        break;
      case 'recover':
        if (w.stateTick >= T.recoveryTicks - 1) this.setWalkerState(w, 'chase');
        break;
      case 'stagger':
        if (w.stateTick >= (w.staggerOverride ?? T.staggerTicks) - 1) {
          w.staggerOverride = null;
          this.setWalkerState(w, 'chase');
        }
        break;
    }
    if (w.state === stateBefore) w.stateTick++;
    w.kb = scale(w.kb, T.knockbackDecay);
    w.vel = v;
    w.pos = this.collide({ x: w.pos.x + (v.x + w.kb.x) * DT, y: w.pos.y + (v.y + w.kb.y) * DT }, T.radius);
  }

  /** Walker lunges vs the player: at most one damage event per lunge; i-frames block. */
  private resolveWalkerHits(): number {
    const p = this.player;
    const T = this.tuning;
    if (p.phase === 'dead') return 0;
    let stop = 0;
    for (const w of this.walkers) {
      // only on ticks where the lunge actually moved (QA M03-01: not on entry, yes on the last move)
      if (!w.lungeMoving || w.lungeHit) continue;
      if (dist(w.pos, p.pos) > T.walker.hitRadius + T.player.radius) continue;
      if (this.isInvulnerable()) {
        this.emit({ tick: this.tick, type: 'iframeBlock', walker: w.id });
        continue;
      }
      w.lungeHit = true;
      this.applyPlayerDamage(w.id, T.walker.damage, w.heading);
      stop = Math.max(stop, T.player.hurtHitStop);
    }
    return stop;
  }

  /** The single damage resolver (also used by the QA forceContact hook). */
  applyPlayerDamage(walkerId: number, damage: number, dir: Vec): 'damage' | 'iframeBlock' | 'dead' {
    const p = this.player;
    if (p.phase === 'dead') return 'dead';
    if (this.isInvulnerable()) {
      this.emit({ tick: this.tick, type: 'iframeBlock', walker: walkerId });
      return 'iframeBlock';
    }
    damage = Math.round(damage * this.mods.damageTaken);
    if (p.phase === 'slam') this.emit({ tick: this.tick, type: 'abilityInterrupt', id: 'slam' });
    p.hp = Math.max(0, p.hp - damage);
    this.emit({ tick: this.tick, type: 'damage', walker: walkerId, damage, hp: p.hp, dir });
    p.buffer = null;
    p.attack = null;
    if (p.hp <= 0) {
      p.phase = 'dead';
      p.phaseTick = 0;
      this.emit({ tick: this.tick, type: 'playerDead', cause: 'combat' });
      return 'dead';
    }
    p.phase = 'hurt';
    p.phaseTick = 0;
    p.vel = scale(norm(dir), this.tuning.player.hurtKnockback);
    return 'damage';
  }

  /** Terminal death from a non-combat cause (M05: starvation, turning). Emits exactly one playerDead. */
  killPlayer(cause: 'starve' | 'turned'): void {
    const p = this.player;
    if (p.phase === 'dead') return;
    p.hp = 0;
    p.phase = 'dead';
    p.phaseTick = 0;
    p.attack = null;
    p.buffer = null;
    this.emit({ tick: this.tick, type: 'playerDead', cause });
  }

  /** Emit an event from another system on the world's event stream (keeps one ordered log). */
  emitExternal(e: CombatEvent): void {
    this.emit(e);
  }

  /** QA hook: a walker touches the player now, through the normal resolver. */
  forceContact(walkerId: number): 'damage' | 'iframeBlock' | 'dead' | 'noWalker' {
    const w = this.walkers.find((x) => x.id === walkerId);
    if (!w) return 'noWalker';
    const res = this.applyPlayerDamage(w.id, this.tuning.walker.damage, norm(sub(this.player.pos, w.pos)));
    if (res === 'damage') this.hitStop = Math.max(this.hitStop, this.tuning.player.hurtHitStop);
    return res;
  }

  /** Soft circle separation so a horde reads as a crowd. */
  private separate(): void {
    const S = this.tuning.walker.separation;
    const live = this.walkers.filter((w) => w.state !== 'dead');
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i]!;
        const b = live[j]!;
        const dx = b.pos.x - a.pos.x;
        const dy = b.pos.y - a.pos.y;
        const d = Math.hypot(dx, dy);
        if (d < S) {
          const push = (S - d) / 2;
          const n = d > 1e-6 ? { x: dx / d, y: dy / d } : { x: 1, y: 0 };
          a.pos = { x: a.pos.x - n.x * push, y: a.pos.y - n.y * push };
          b.pos = { x: b.pos.x + n.x * push, y: b.pos.y + n.y * push };
        }
      }
    }
    // walkers can't stand inside the player (except when lunging through a roll)
    const p = this.player;
    const minD = this.tuning.walker.radius + this.tuning.player.radius;
    for (const w of live) {
      if (w.state === 'lunge') continue;
      const d = dist(w.pos, p.pos);
      if (d < minD && d > 1e-6) {
        const n = norm(sub(w.pos, p.pos));
        w.pos = { x: p.pos.x + n.x * minD, y: p.pos.y + n.y * minD };
      }
    }
    // separation must never push a body through the arena wall or an obstacle (QA M03-02)
    for (const w of live) w.pos = this.collide(w.pos, this.tuning.walker.radius);
  }

  snapshot() {
    const p = this.player;
    const sp = this.attackSubphase();
    return {
      tick: this.tick,
      simTick: this.simTick,
      hitStop: this.hitStop,
      adam: {
        pos: { ...p.pos },
        vel: { ...p.vel },
        hp: p.hp,
        stamina: Math.round(p.stamina * 100) / 100,
        phase: p.phase,
        phaseTick: p.phaseTick,
        attack: p.attack,
        attackSubphase: sp?.sub ?? null,
        iframes: this.isInvulnerable(),
        rollCooldown: p.rollCooldown,
      },
      buffer: p.buffer ? { ...p.buffer } : null,
      gun: {
        mode: this.gun.mode,
        weapon: this.gun.weapon,
        drawTick: this.gun.drawTick,
        reloadTick: this.gun.reloadTick,
        weapons: {
          pistol: { ...this.gun.weapons.pistol },
          shotgun: { ...this.gun.weapons.shotgun },
        },
      },
      walkers: this.walkers.map((w) => ({
        id: w.id,
        pos: { ...w.pos },
        state: w.state,
        stateTick: w.stateTick,
        hp: w.hp,
        target: w.target ? { ...w.target } : null,
      })),
    };
  }
}

function approach(v: Vec, target: Vec, maxStep: number): Vec {
  const dx = target.x - v.x;
  const dy = target.y - v.y;
  const d = Math.hypot(dx, dy);
  if (d <= maxStep) return { ...target };
  return { x: v.x + (dx / d) * maxStep, y: v.y + (dy / d) * maxStep };
}

function scale(v: Vec, s: number): Vec {
  return { x: v.x * s, y: v.y * s };
}
