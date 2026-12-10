import systemJson from '../../data/tuning/system.json';
import type { Survival } from '../survival/survival';
import type { CombatWorld } from '../combat/world';
import { norm, type TickInput } from '../combat/types';
import { KEYS } from '../combat/world';

export type SystemData = typeof systemJson;
export type StatId = 'str' | 'agi' | 'vit' | 'sta' | 'per' | 'int';
export type SlotKey = 'Q' | 'E' | 'R' | 'F';
export const STAT_IDS: StatId[] = ['str', 'agi', 'vit', 'sta', 'per', 'int'];
export const SLOTS: SlotKey[] = ['Q', 'E', 'R', 'F'];
const SLOT_CODE: Record<SlotKey, string> = { Q: 'KeyQ', E: 'KeyE', R: 'KeyR', F: 'KeyF' };

interface AbilityState {
  unlocked: boolean;
  cooldown: number;
  active: number; // remaining effect ticks (Rage, Harvest)
}

/**
 * M06 the System (design D10 "Classic System") on top of Survival → CombatWorld.
 * Per step: window/freeze gates → ability presses (Q>E>R>F, one per tick) → stat mods → survival/combat
 * step → kills (XP, energy, Harvest heal) → gameplay-tick timers (cooldowns, effects, energy).
 */
export class SystemLayer {
  level = 1;
  xp = 0; // progress within the current level
  points = 0;
  stats: Record<StatId, number>;
  energy: number;
  windowOpen = false;
  freezeTicks = 0;
  private pendingLevelUp = false;
  abilities: Record<SlotKey, AbilityState>;
  private eventCursor: number;
  private lastSimTick: number;

  constructor(
    public survival: Survival,
    public data: SystemData,
  ) {
    this.stats = { str: 0, agi: 0, vit: 0, sta: 0, per: 0, int: 0 };
    for (const s of STAT_IDS) this.stats[s] = data.startStat;
    this.energy = data.energy.max;
    this.abilities = {
      Q: { unlocked: false, cooldown: 0, active: 0 },
      E: { unlocked: false, cooldown: 0, active: 0 },
      R: { unlocked: false, cooldown: 0, active: 0 },
      F: { unlocked: false, cooldown: 0, active: 0 },
    };
    this.eventCursor = this.world.eventCount;
    this.lastSimTick = this.world.simTick;
    this.applyStatMods(false);
  }

  get world(): CombatWorld {
    return this.survival.world;
  }

  xpToNext(level = this.level): number {
    return Math.floor(this.data.xp.base * Math.pow(level, this.data.xp.exponent));
  }

  // --- the tick ------------------------------------------------------------------------

  step(input: TickInput): void {
    const w = this.world;
    if (this.windowOpen || this.survival.paused) return;
    if (this.freezeTicks > 0) {
      this.freezeTicks--;
      if (this.freezeTicks === 0) this.windowOpen = true;
      return;
    }
    if (this.pendingLevelUp && w.hitStop === 0) {
      this.pendingLevelUp = false;
      this.freezeTicks = this.data.levelUpFreezeTicks;
      return; // the freeze consumes this tick
    }

    const gameplayBefore = w.hitStop === 0; // abilities only on gameplay ticks
    if (gameplayBefore) this.handleAbilities(input);
    this.applyStatMods(false);
    this.survival.step(input);
    const gameplayTick = w.simTick !== this.lastSimTick;
    this.lastSimTick = w.simTick;

    const n = Math.min(w.eventCount - this.eventCursor, w.events.length);
    const fresh = n > 0 ? w.events.slice(w.events.length - n) : [];
    this.eventCursor = w.eventCount;
    for (const e of fresh) {
      if (e.type === 'kill') {
        this.energy = Math.min(this.data.energy.max, this.energy + this.data.energy.perKill);
        if (this.abilities.R.active > 0 && w.player.phase !== 'dead') {
          w.player.hp = Math.min(w.mods.hpMax, w.player.hp + this.data.abilities.R.healPerKill);
        }
        this.giveXp(this.data.xp.walkerKill);
      }
    }
    if (gameplayTick) this.tickTimers();
    this.eventCursor = w.eventCount;
  }

  private tickTimers(): void {
    for (const k of SLOTS) {
      const a = this.abilities[k];
      if (a.cooldown > 0) a.cooldown--;
      if (a.active > 0) {
        a.active--;
        if (a.active === 0)
          this.world.emitExternal({ tick: this.world.tick, type: 'abilityEnd', id: this.data.abilities[k].id });
      }
    }
    this.energy = Math.min(this.data.energy.max, this.energy + this.data.energy.regenPerTick);
  }

  // --- XP / levels -----------------------------------------------------------------------

  giveXp(amount: number): void {
    const w = this.world;
    this.xp += amount;
    w.emitExternal({ tick: w.tick, type: 'xp', amount, total: this.xp });
    let leveled = false;
    while (this.xp >= this.xpToNext()) {
      this.xp -= this.xpToNext();
      this.level++;
      this.points += this.data.pointsPerLevel;
      leveled = true;
      w.emitExternal({ tick: w.tick, type: 'levelUp', level: this.level, points: this.points });
      for (const k of SLOTS) {
        const A = this.data.abilities[k];
        if (!this.abilities[k].unlocked && this.level >= A.unlockLevel) {
          this.abilities[k].unlocked = true;
          w.emitExternal({ tick: w.tick, type: 'unlock', slot: k, id: A.id });
        }
      }
    }
    if (leveled && this.freezeTicks === 0 && !this.windowOpen) this.pendingLevelUp = true; // one freeze/window per grant
  }

  spendPoint(stat: StatId): boolean {
    if (this.points <= 0 || this.world.player.phase === 'dead') return false;
    this.points--;
    this.stats[stat]++;
    this.applyStatMods(true);
    this.world.emitExternal({ tick: this.world.tick, type: 'pointSpent', stat, value: this.stats[stat] });
    return true;
  }

  /** Apply stat effects to the world. `preserveMissing`: a VIT/STA raise also raises current HP/stamina. */
  applyStatMods(preserveMissing: boolean): void {
    const w = this.world;
    const D = this.data;
    const above = (s: StatId) => this.stats[s] - D.startStat;
    const p = w.player;
    const oldHpMax = w.mods.hpMax;
    const oldStMax = w.mods.staminaMax;
    w.mods.hpMax = w.tuning.player.hpMax + above('vit') * D.stats.vit.hp;
    w.mods.staminaMax = w.tuning.player.staminaMax + above('sta') * D.stats.sta.stamina;
    if (preserveMissing && p.phase !== 'dead') {
      p.hp = Math.min(w.mods.hpMax, p.hp + Math.max(0, w.mods.hpMax - oldHpMax));
      p.stamina = Math.min(w.mods.staminaMax, p.stamina + Math.max(0, w.mods.staminaMax - oldStMax));
    }
    w.mods.speedExtra = 1 + (above('agi') * D.stats.agi.speedPct) / 100;
    w.mods.regenExtra = 1 + (above('sta') * D.stats.sta.regenPct) / 100;
    const rage = this.abilities?.E.active > 0 ? D.abilities.E.melee : 1;
    w.mods.meleeExtra = (1 + (above('str') * D.stats.str.meleePct) / 100) * rage;
    w.mods.damageTaken = this.abilities?.E.active > 0 ? D.abilities.E.damageTaken : 1;
    w.mods.critChance = Math.min(1, Math.max(0, (above('per') * D.stats.per.critPct) / 100));
  }

  cooldownFactor(): number {
    const I = this.data.stats.int;
    return Math.max(I.cooldownFloor, 1 - ((this.stats.int - this.data.startStat) * I.cooldownPct) / 100);
  }

  // --- abilities ---------------------------------------------------------------------------

  private handleAbilities(input: TickInput): void {
    const w = this.world;
    let used = false;
    for (const k of SLOTS) {
      if (!input.pressed.has(SLOT_CODE[k])) continue;
      const deny = (reason: string) => w.emitExternal({ tick: w.tick, type: 'abilityDenied', slot: k, reason });
      const a = this.abilities[k];
      const A = this.data.abilities[k];
      if (!a.unlocked) {
        deny('locked');
        continue;
      }
      if (used) {
        deny('sameTick');
        continue;
      }
      if (a.cooldown > 0) {
        deny('cooldown');
        continue;
      }
      if (this.energy < A.energy) {
        deny('energy');
        continue;
      }
      if (w.player.phase === 'dead') {
        deny('dead');
        continue;
      }
      if (!this.activate(k, input)) {
        deny('busy');
        continue;
      }
      this.energy -= A.energy;
      a.cooldown = Math.ceil(A.cooldown * this.cooldownFactor());
      used = true;
      w.emitExternal({ tick: w.tick, type: 'abilityUsed', slot: k, id: A.id });
    }
  }

  private activate(k: SlotKey, input: TickInput): boolean {
    const w = this.world;
    const p = w.player;
    switch (k) {
      case 'Q': {
        const h = input.held;
        const mv = norm({
          x: (h.has(KEYS.right) ? 1 : 0) - (h.has(KEYS.left) ? 1 : 0),
          y: (h.has(KEYS.down) ? 1 : 0) - (h.has(KEYS.up) ? 1 : 0),
        });
        return w.startDash(mv, input.aim);
      }
      case 'E':
        if (p.phase === 'dead') return false;
        this.abilities.E.active = this.data.abilities.E.duration;
        return true;
      case 'R':
        if (p.phase === 'dead') return false;
        this.abilities.R.active = this.data.abilities.R.duration;
        return true;
      case 'F':
        return w.startSlam();
    }
  }

  // --- QA helpers ------------------------------------------------------------------------

  unlockAll(): void {
    for (const k of SLOTS) this.abilities[k].unlocked = true;
  }

  closeWindow(): void {
    this.windowOpen = false;
  }

  openWindow(): void {
    if (this.freezeTicks === 0) this.windowOpen = true;
  }

  snapshot() {
    return {
      level: this.level,
      xp: this.xp,
      xpToNext: this.xpToNext(),
      points: this.points,
      stats: { ...this.stats },
      energy: Math.round(this.energy * 1000) / 1000,
      maxHp: this.world.mods.hpMax,
      maxStamina: this.world.mods.staminaMax,
      critChance: this.world.mods.critChance,
      cooldownFactor: this.cooldownFactor(),
      abilities: SLOTS.map((slot) => ({
        slot,
        id: this.data.abilities[slot].id,
        unlocked: this.abilities[slot].unlocked,
        cooldown: this.abilities[slot].cooldown,
        activeTicks: this.abilities[slot].active,
      })),
      windowOpen: this.windowOpen,
      freezeTicks: this.freezeTicks,
      pendingLevelUp: this.pendingLevelUp,
    };
  }
}
