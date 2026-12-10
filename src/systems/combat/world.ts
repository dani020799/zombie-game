import { Rng } from '../../core/rng';
import {
  dist,
  norm,
  sub,
  type AttackKind,
  type CombatEvent,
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
  private nextId = 1;
  private rng: Rng;

  constructor(
    public tuning: Tuning,
    public bounds: Rect,
    public obstacles: Rect[],
    seed: number,
  ) {
    this.rng = new Rng(seed);
    this.player = this.makePlayer({ x: bounds.x + bounds.w / 2, y: bounds.y + bounds.h / 2 });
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
    this.updatePlayer(input);
    stop = Math.max(stop, this.resolvePlayerHits());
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

    if (pressed.has(KEYS.roll)) this.tryRoll(moveDir, input.aim);

    switch (p.phase) {
      case 'free': {
        if (pressed.has(KEYS.heavy) && p.stamina >= T.attacks.heavy.stamina) {
          this.startAttack('heavy', input.aim);
          this.runAttackTick(input.aim);
        } else if (pressed.has(KEYS.light)) {
          const dodge = p.ticksSinceRoll <= T.combo.dodgeAttackWindowTicks;
          p.comboIndex = 0;
          this.startAttack(dodge ? 'dodgeAttack' : 'light1', input.aim);
          this.runAttackTick(input.aim);
        } else {
          const target = { x: moveDir.x * T.player.walkSpeed, y: moveDir.y * T.player.walkSpeed };
          const moving = moveDir.x !== 0 || moveDir.y !== 0;
          const stepV = T.player.walkSpeed / (moving ? T.player.accelTicks : T.player.decelTicks);
          p.vel = approach(p.vel, target, stepV);
          if (moving) p.facing = moveDir;
          const aimDir = norm(sub(input.aim, p.pos));
          if (aimDir.x !== 0 || aimDir.y !== 0) p.facing = aimDir;
          this.movePlayer(p.vel);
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
      p.stamina = Math.min(T.player.staminaMax, p.stamina + T.player.staminaRegenPerTick);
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
      w.hp -= a.damage;
      const kbDir = d > 1e-6 ? dir : p.attackDir;
      w.kb = { x: kbDir.x * a.knockback, y: kbDir.y * a.knockback };
      this.emit({
        tick: this.tick,
        type: 'hit',
        walker: w.id,
        kind: p.attack,
        damage: a.damage,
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
        if (w.stateTick >= T.staggerTicks - 1) this.setWalkerState(w, 'chase');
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
    p.hp = Math.max(0, p.hp - damage);
    this.emit({ tick: this.tick, type: 'damage', walker: walkerId, damage, hp: p.hp, dir });
    p.buffer = null;
    p.attack = null;
    if (p.hp <= 0) {
      p.phase = 'dead';
      p.phaseTick = 0;
      this.emit({ tick: this.tick, type: 'playerDead' });
      return 'dead';
    }
    p.phase = 'hurt';
    p.phaseTick = 0;
    p.vel = scale(norm(dir), this.tuning.player.hurtKnockback);
    return 'damage';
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
      walkers: this.walkers.map((w) => ({
        id: w.id,
        pos: { ...w.pos },
        state: w.state,
        stateTick: w.stateTick,
        hp: w.hp,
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
