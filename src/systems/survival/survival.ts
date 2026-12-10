import { Rng } from '../../core/rng';
import itemsJson from '../../data/items.json';
import type { CombatWorld } from '../combat/world';
import { dist, type ItemQty, type Rarity, type TickInput, type Vec } from '../combat/types';

export type ItemsData = typeof itemsJson;
type ItemDef = {
  kind: string;
  stack: number;
  effects?: Partial<Record<'hunger' | 'thirst' | 'hp' | 'infection', number>>;
  weapon?: 'pistol' | 'shotgun';
  baseDurability?: number;
};

export interface Slot {
  id: string;
  qty: number;
  rarity?: Rarity;
  durability?: number;
}

export interface Container {
  id: number;
  type: string;
  pos: Vec;
  rolled: boolean;
  remaining: Slot[];
}

export const SEARCH_KEY = 'KeyG'; // moved from E (M06: abilities on Q/E/R/F)
const MELEE_KINDS = new Set(['light1', 'light2', 'light3', 'heavy', 'dodgeAttack']);

/**
 * M05 survival layer on top of CombatWorld (design D7 "Light pressure").
 * Deterministic and Phaser-free. Per tick: combat → infection from walker damage → needs damage → search.
 * While `paused` (inventory open) nothing advances; use/equip still work.
 */
export class Survival {
  hunger = 100;
  thirst = 100;
  infection = 0;
  paused = false;
  needsScale = 1;
  slots: (Slot | null)[];
  equipped: Slot | null;
  containers: Container[] = [];
  search: { container: number; progress: number } | null = null;
  private needRelease = false;
  private zeroTimer = { hunger: 0, thirst: 0 };
  private below = { hunger: false, thirst: false };
  private nextContainerId = 1;
  private infectRng: Rng;
  private lootSeed: number;
  private eventCursor: number;
  private lastSimTick: number;

  constructor(
    public world: CombatWorld,
    public data: ItemsData,
    seed: number,
  ) {
    const S = data.survival;
    this.slots = Array.from({ length: S.slots }, () => null);
    this.equipped = this.makeWeapon(S.startWeapon, 'white');
    this.infectRng = new Rng(seed).fork('infection');
    this.lootSeed = seed;
    this.eventCursor = world.eventCount;
    this.lastSimTick = world.simTick;
    this.applyMods();
  }

  private def(id: string): ItemDef {
    const d = (this.data.items as Record<string, ItemDef>)[id];
    if (!d) throw new Error(`unknown item ${id}`);
    return d;
  }

  private rarityIndex(r: Rarity): number {
    return this.data.rarity.order.indexOf(r);
  }

  makeWeapon(id: string, rarity: Rarity): Slot {
    return { id, qty: 1, rarity, durability: this.data.rarity.durability[this.rarityIndex(rarity)]! };
  }

  // --- the tick ---------------------------------------------------------------------

  step(input: TickInput): void {
    if (this.paused) return; // whole simulation paused (inventory open)
    const w = this.world;
    const p = w.player;
    this.applyMods();
    w.step(input);
    const gameplayTick = w.simTick !== this.lastSimTick;
    this.lastSimTick = w.simTick;

    // events produced by this combat tick
    const fresh = this.freshEvents();
    let damaged = false;
    let attacked = false;
    for (const e of fresh) {
      if (e.type === 'damage') {
        damaged = true;
        // infection from successful walker damage
        if (this.infectRng.next() < this.data.survival.infectChance) {
          this.infection = Math.min(100, this.infection + this.data.survival.infectAmount);
          w.emitExternal({
            tick: w.tick,
            type: 'infected',
            amount: this.data.survival.infectAmount,
            total: this.infection,
          });
        }
      }
      if (e.type === 'swing' || e.type === 'shot' || e.type === 'roll' || e.type === 'abilityUsed') attacked = true;
      if (e.type === 'hit' && MELEE_KINDS.has(e.kind)) this.wearWeapon();
    }
    if (p.phase !== 'dead' && this.infection >= 100) w.killPlayer('turned');

    if (gameplayTick && p.phase !== 'dead') this.tickNeeds();
    this.tickSearch(input, damaged, attacked, gameplayTick);
    this.eventCursor = w.eventCount;
  }

  private freshEvents() {
    const w = this.world;
    const n = Math.min(w.eventCount - this.eventCursor, w.events.length);
    return n > 0 ? w.events.slice(w.events.length - n) : [];
  }

  private applyMods(): void {
    const S = this.data.survival;
    const pen = this.hunger < S.penaltyBelow || this.thirst < S.penaltyBelow;
    this.world.mods.speed = pen ? S.penaltySpeed : 1;
    this.world.mods.regen = pen ? S.penaltyRegen : 1;
    this.world.mods.meleeDamage = this.equipped
      ? this.data.rarity.damage[this.rarityIndex(this.equipped.rarity ?? 'white')]!
      : S.fistsDamage;
  }

  get penalties(): boolean {
    const S = this.data.survival;
    return this.hunger < S.penaltyBelow || this.thirst < S.penaltyBelow;
  }

  private tickNeeds(): void {
    const S = this.data.survival;
    const w = this.world;
    const hours = this.needsScale / S.ticksPerHour;
    const zeroShare = { hunger: 0, thirst: 0 };
    for (const need of ['hunger', 'thirst'] as const) {
      const rate = need === 'hunger' ? S.hungerPerHour : S.thirstPerHour;
      const before = this[need];
      const drain = rate * hours;
      this[need] = Math.max(0, before - drain);
      // share of this tick's needs-time spent at zero (QA M05-07): equal elapsed time → equal damage at any scale
      zeroShare[need] = this[need] > 0 ? 0 : drain > 0 ? Math.min(1, Math.max(0, (drain - before) / drain)) : 1;
      const isBelow = this[need] < S.penaltyBelow;
      if (isBelow !== this.below[need]) {
        this.below[need] = isBelow;
        w.emitExternal({ tick: w.tick, type: 'needThreshold', need, below: isBelow });
      }
    }
    if (this.infection > 0 && this.infection < 100) {
      this.infection = Math.min(100, this.infection + S.infectionPerHour * hours);
      if (this.infection >= 100) w.killPlayer('turned');
    }
    // needs damage (independent zero timers; scaled with needs time)
    for (const need of ['hunger', 'thirst'] as const) {
      if (this[need] > 0) {
        this.zeroTimer[need] = 0;
        continue;
      }
      this.zeroTimer[need] += this.needsScale * zeroShare[need];
      while (this.zeroTimer[need] >= S.starveEveryTicks && w.player.phase !== 'dead') {
        this.zeroTimer[need] -= S.starveEveryTicks;
        w.player.hp = Math.max(0, w.player.hp - 1);
        w.emitExternal({ tick: w.tick, type: 'starve', need, hp: w.player.hp });
        if (w.player.hp <= 0) w.killPlayer('starve');
      }
    }
  }

  // --- durability ------------------------------------------------------------------

  private wearWeapon(): void {
    const e = this.equipped;
    if (!e || e.durability === undefined || e.durability <= 0) return;
    e.durability--;
    if (e.durability === 0) {
      this.world.emitExternal({ tick: this.world.tick, type: 'weaponBroke', item: e.id });
      this.equipped = null; // fists from the next swing (applyMods runs before the next step)
    }
  }

  // --- search ------------------------------------------------------------------------

  spawnContainer(type: string, x: number, y: number): number {
    const id = this.nextContainerId++;
    this.containers.push({ id, type, pos: { x, y }, rolled: false, remaining: [] });
    return id;
  }

  nearestContainer(): Container | null {
    const p = this.world.player.pos;
    const R = this.data.survival.searchRange;
    let best: Container | null = null;
    let bestD = Infinity;
    for (const c of this.containers) {
      if (c.rolled && c.remaining.length === 0) continue; // exhausted: never masks another (QA M05-02)
      const d = dist(c.pos, p);
      if (d > R) continue;
      if (d < bestD || (d === bestD && best && c.id < best.id)) {
        best = c;
        bestD = d;
      }
    }
    return best;
  }

  private cancelSearch(reason: string): void {
    if (!this.search) return;
    this.world.emitExternal({ tick: this.world.tick, type: 'searchCancel', container: this.search.container, reason });
    this.search = null;
    this.needRelease = reason !== 'released'; // the releasing tick itself rearms (QA M05-01)
  }

  private tickSearch(input: TickInput, damaged: boolean, attacked: boolean, gameplayTick: boolean): void {
    const w = this.world;
    const held = input.held.has(SEARCH_KEY);
    if (!held) this.needRelease = false;
    if (w.player.phase === 'dead') {
      if (this.search) this.cancelSearch('dead');
      return;
    }
    if (this.search) {
      const c = this.containers.find((x) => x.id === this.search!.container)!;
      let reason: string | null = null;
      if (!held) reason = 'released';
      else if (dist(c.pos, w.player.pos) > this.data.survival.searchRange) reason = 'range';
      else if (damaged) reason = 'damage';
      else if (attacked) reason = 'action';
      else if (w.player.phase === 'roll' || w.player.phase === 'attack') reason = 'action';
      if (reason) {
        this.cancelSearch(reason);
        return;
      }
      if (w.simTick === this.lastSimTickForSearch) return; // hit-stop: no progress
      this.lastSimTickForSearch = w.simTick;
      this.search.progress++;
      if (this.search.progress >= this.data.survival.searchTicks) this.completeSearch(c);
      return;
    }
    // a search can only start on a gameplay tick (not in hit-stop) with no conflicting action (QA M05-03)
    if (held && !this.needRelease && w.player.phase === 'free' && gameplayTick && !attacked && !damaged) {
      const c = this.nearestContainer();
      if (!c) return;
      this.search = { container: c.id, progress: 1 };
      this.lastSimTickForSearch = w.simTick;
      w.emitExternal({ tick: w.tick, type: 'searchStart', container: c.id });
      w.emitNoise(c.pos, this.data.survival.searchNoise);
      if (this.search.progress >= this.data.survival.searchTicks) this.completeSearch(c);
    }
  }
  private lastSimTickForSearch = -1;

  private rollLoot(c: Container): void {
    const spec = (this.data.containers as Record<string, { rolls: number[]; table: (string | number)[][] }>)[c.type];
    if (!spec) throw new Error(`unknown container ${c.type}`);
    const rng = new Rng(this.lootSeed).fork(`loot-${c.id}-${c.type}`);
    const n = rng.int(spec.rolls[0]!, spec.rolls[1]!);
    const total = spec.table.reduce((s, row) => s + (row[1] as number), 0);
    for (let i = 0; i < n; i++) {
      let r = rng.next() * total;
      let row = spec.table[0]!;
      for (const t of spec.table) {
        r -= t[1] as number;
        if (r < 0) {
          row = t;
          break;
        }
      }
      const id = row[0] as string;
      const qty = rng.int(row[2] as number, row[3] as number);
      if (this.def(id).kind === 'melee') c.remaining.push(this.makeWeapon(id, this.rollRarity(rng)));
      else c.remaining.push({ id, qty });
    }
    c.rolled = true;
  }

  private rollRarity(rng: Rng): Rarity {
    const W = this.data.rarity.weights;
    let r = rng.next() * W.reduce((a, b) => a + b, 0);
    for (let i = 0; i < W.length; i++) {
      r -= W[i]!;
      if (r < 0) return this.data.rarity.order[i] as Rarity;
    }
    return 'white';
  }

  private completeSearch(c: Container): void {
    if (!c.rolled) this.rollLoot(c);
    const taken: ItemQty[] = [];
    const left: Slot[] = [];
    for (const item of c.remaining) {
      const moved = this.addItem(item);
      if (moved > 0) taken.push({ id: item.id, qty: moved, rarity: item.rarity });
      if (moved < item.qty) left.push({ ...item, qty: item.qty - moved });
    }
    c.remaining = left;
    this.world.emitExternal({
      tick: this.world.tick,
      type: 'searchDone',
      container: c.id,
      taken,
      left: left.map((l) => ({ id: l.id, qty: l.qty, rarity: l.rarity })),
    });
    this.search = null;
    this.needRelease = true;
  }

  /** Add to inventory: ammo → gun reserve; then partial stacks; then free slots. Returns qty moved. */
  addItem(item: Slot): number {
    const d = this.def(item.id);
    if (d.kind === 'ammo' && d.weapon) {
      this.world.gun.weapons[d.weapon].reserve += item.qty;
      return item.qty;
    }
    let left = item.qty;
    if (d.stack > 1) {
      for (const s of this.slots) {
        if (left === 0) break;
        if (s && s.id === item.id && s.qty < d.stack) {
          const n = Math.min(d.stack - s.qty, left);
          s.qty += n;
          left -= n;
        }
      }
    }
    for (let i = 0; i < this.slots.length && left > 0; i++) {
      if (this.slots[i]) continue;
      const n = Math.min(d.stack, left);
      this.slots[i] = { ...item, qty: n };
      left -= n;
    }
    return item.qty - left;
  }

  // --- use / equip ---------------------------------------------------------------------

  useItem(slot: number): boolean {
    const w = this.world;
    const s = this.slots[slot];
    if (!s) return false;
    const d = this.def(s.id);
    if (d.kind === 'melee') return this.equip(slot);
    if (!d.effects || w.player.phase === 'dead') {
      w.emitExternal({ tick: w.tick, type: 'itemUseDenied', slot, reason: 'unusable' });
      return false;
    }
    const before = { hunger: this.hunger, thirst: this.thirst, hp: w.player.hp, infection: this.infection };
    const after = { ...before };
    const e = d.effects;
    if (e.hunger) after.hunger = clamp(before.hunger + e.hunger, 0, 100);
    if (e.thirst) after.thirst = clamp(before.thirst + e.thirst, 0, 100);
    if (e.hp) after.hp = clamp(before.hp + e.hp, 0, w.mods.hpMax);
    if (e.infection) after.infection = clamp(before.infection + e.infection, 0, 100);
    const changed = (Object.keys(after) as (keyof typeof after)[]).some((k) => after[k] !== before[k]);
    if (!changed) {
      w.emitExternal({ tick: w.tick, type: 'itemUseDenied', slot, reason: 'full' });
      return false;
    }
    this.hunger = after.hunger;
    this.thirst = after.thirst;
    w.player.hp = after.hp;
    this.infection = after.infection;
    s.qty--;
    if (s.qty <= 0) this.slots[slot] = null;
    w.emitExternal({ tick: w.tick, type: 'itemUsed', slot, item: s.id });
    this.applyMods();
    return true;
  }

  equip(slot: number): boolean {
    const s = this.slots[slot];
    if (!s || this.def(s.id).kind !== 'melee') return false;
    this.slots[slot] = this.equipped; // swap (may put null back)
    this.equipped = s;
    this.world.emitExternal({ tick: this.world.tick, type: 'equip', item: s.id, rarity: s.rarity ?? 'white' });
    this.applyMods();
    return true;
  }

  setNeeds(hunger: number, thirst: number, infection: number): void {
    this.hunger = clamp(hunger, 0, 100);
    this.thirst = clamp(thirst, 0, 100);
    this.infection = clamp(infection, 0, 100);
    this.below = {
      hunger: this.hunger < this.data.survival.penaltyBelow,
      thirst: this.thirst < this.data.survival.penaltyBelow,
    };
    this.applyMods();
  }

  snapshot() {
    return {
      hp: this.world.player.hp,
      paused: this.paused,
      hunger: round2(this.hunger),
      thirst: round2(this.thirst),
      infection: round2(this.infection),
      penalties: this.penalties,
      needsScale: this.needsScale,
      inventory: this.slots.map((s, slot) => (s ? { slot, ...s } : null)).filter((x) => x !== null),
      equipped: this.equipped ? { ...this.equipped } : null,
      search: this.search ? { ...this.search } : null,
      containers: this.containers.map((c) => ({
        id: c.id,
        type: c.type,
        pos: { ...c.pos },
        opened: c.rolled,
        remaining: c.remaining.map((r) => ({ ...r })),
      })),
    };
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
function round2(v: number): number {
  return Math.round(v * 100) / 100;
}
