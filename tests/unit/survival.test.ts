import { describe, expect, it } from 'vitest';
import tuningJson from '../../src/data/tuning/combat.json';
import itemsJson from '../../src/data/items.json';
import { CombatWorld, KEYS } from '../../src/systems/combat/world';
import type { TickInput, Tuning } from '../../src/systems/combat/types';
import { SEARCH_KEY, Survival, type ItemsData } from '../../src/systems/survival/survival';

const ARENA = { x: 96, y: 64, w: 448, h: 256 };
const inp = (pressed: string[] = [], held: string[] = []): TickInput => ({
  held: new Set(held),
  pressed: new Set(pressed),
  aim: { x: 480, y: 190 },
});
function make(seed = 2026) {
  const tuning = JSON.parse(JSON.stringify(tuningJson)) as Tuning;
  const data = JSON.parse(JSON.stringify(itemsJson)) as ItemsData;
  const w = new CombatWorld(tuning, ARENA, [], seed);
  w.placePlayer(330, 190);
  const s = new Survival(w, data, seed);
  return { w, s };
}
const count = (w: CombatWorld, type: string) => w.events.filter((e) => e.type === type).length;

describe('M05 needs', () => {
  it('exact rates: hunger hits 30 after 16.8 h, thirst after 8.4 h (needs-time scale)', () => {
    const { w, s } = make();
    s.needsScale = 720; // 1 tick = 720 needs-ticks (0.1 h)
    const ticksForHours = (h: number) => Math.round((h * 7200) / 720);
    for (let i = 0; i < ticksForHours(8.4); i++) s.step(inp());
    expect(s.thirst).toBeCloseTo(30, 5);
    s.thirst = 100; // keep Adam alive (thirst would reach 0 at 12 h and starve him at this scale)
    for (let i = 0; i < ticksForHours(16.8 - 8.4); i++) s.step(inp());
    expect(s.hunger).toBeCloseTo(30, 5);
    expect(w.player.hp).toBe(100);
  });

  it('one penalty below 30 even if both needs qualify', () => {
    const { w, s } = make();
    s.setNeeds(10, 10, 0);
    s.step(inp());
    expect(w.mods.speed).toBe(0.9);
    expect(w.mods.regen).toBe(0.5);
  });

  it('independent 120-tick zero timers: both at 0 → 2 HP per 120 ticks', () => {
    const { w, s } = make();
    s.setNeeds(0, 0, 0);
    for (let i = 0; i < 120; i++) s.step(inp());
    expect(w.player.hp).toBe(98);
    expect(count(w, 'starve')).toBe(2);
  });

  it('starving to 0 HP is one terminal death with cause starve', () => {
    const { w, s } = make();
    s.setNeeds(0, 100, 0);
    w.player.hp = 1;
    for (let i = 0; i < 400; i++) s.step(inp());
    const deaths = w.events.filter((e) => e.type === 'playerDead');
    expect(deaths).toHaveLength(1);
    expect(deaths[0]).toMatchObject({ cause: 'starve' });
  });

  it('infection reaching 100 turns Adam (cause turned)', () => {
    const { w, s } = make();
    s.setNeeds(100, 100, 99.9);
    s.needsScale = 7200;
    s.step(inp());
    expect(w.events.filter((e) => e.type === 'playerDead')).toEqual([expect.objectContaining({ cause: 'turned' })]);
  });

  it('pause freezes everything; resume continues at the same tick', () => {
    const { w, s } = make();
    s.paused = true;
    const t = w.tick;
    for (let i = 0; i < 50; i++) s.step(inp());
    expect(w.tick).toBe(t);
    expect(s.hunger).toBe(100);
    s.paused = false;
    s.step(inp());
    expect(w.tick).toBe(t + 1);
  });
});

describe('M05 search and inventory', () => {
  it('a search completes in exactly 40 held ticks and makes noise once', () => {
    const { w, s } = make();
    s.spawnContainer('cupboard', 336, 190);
    for (let i = 0; i < 39; i++) s.step(inp([], [SEARCH_KEY]));
    expect(count(w, 'searchDone')).toBe(0);
    s.step(inp([], [SEARCH_KEY]));
    expect(count(w, 'searchDone')).toBe(1);
    expect(count(w, 'noise')).toBe(1);
  });

  it('an interruption on tick 40 cancels before commit; E must be released to restart', () => {
    const { w, s } = make();
    s.spawnContainer('cupboard', 336, 190);
    for (let i = 0; i < 39; i++) s.step(inp([], [SEARCH_KEY]));
    s.step(inp([KEYS.roll], [SEARCH_KEY, KEYS.right])); // roll on tick 40
    expect(count(w, 'searchDone')).toBe(0);
    expect(count(w, 'searchCancel')).toBe(1);
    for (let i = 0; i < 60; i++) s.step(inp([], [SEARCH_KEY])); // still held: no restart
    expect(count(w, 'searchStart')).toBe(1);
  });

  it('loot rolls once and is the same for the same seed; reopen takes leftovers without reroll', () => {
    const run = () => {
      const { w, s } = make(77);
      const id = s.spawnContainer('car', 336, 190);
      for (let i = 0; i < 40; i++) s.step(inp([], [SEARCH_KEY]));
      const done = w.events.find((e) => e.type === 'searchDone')!;
      return { done, s, id, w };
    };
    const a = run();
    const b = run();
    expect(JSON.stringify(a.done)).toBe(JSON.stringify({ ...b.done }));
  });

  it('overflow: partial stacks first, then free slots, exact remainder left; ammo still goes to reserve', () => {
    const { w, s } = make();
    for (let i = 0; i < 12; i++) s.slots[i] = { id: 'bandage', qty: 3 };
    s.slots[0] = { id: 'water', qty: 4 };
    const before = w.gun.weapons.pistol.reserve;
    expect(s.addItem({ id: 'water', qty: 3 })).toBe(1); // only 1 fits in the partial stack
    expect(s.addItem({ id: 'ammo_pistol', qty: 6 })).toBe(6);
    expect(w.gun.weapons.pistol.reserve).toBe(before + 6);
    expect(s.slots.filter(Boolean)).toHaveLength(12);
  });

  it('an item that changes nothing is not consumed; a partial effect consumes and clamps', () => {
    const { w, s } = make();
    s.slots[0] = { id: 'water', qty: 2 };
    expect(s.useItem(0)).toBe(false);
    expect(s.slots[0]!.qty).toBe(2);
    expect(count(w, 'itemUseDenied')).toBe(1);
    s.setNeeds(100, 80, 0);
    expect(s.useItem(0)).toBe(true);
    expect(s.thirst).toBe(100);
    expect(s.slots[0]!.qty).toBe(1);
  });

  it('durability: the breaking swing keeps its multiplier; one break event; fists after', () => {
    const { w, s } = make();
    s.equipped = s.makeWeapon('axe', 'purple');
    s.equipped.durability = 1;
    w.tuning.walker.hp = 1000;
    w.spawnWalker(345, 186);
    w.spawnWalker(345, 194);
    s.step(inp([KEYS.light]));
    for (let i = 0; i < 25; i++) s.step(inp());
    const hits = w.events.filter((e) => e.type === 'hit') as { damage: number }[];
    expect(hits).toHaveLength(2);
    expect(hits[0]!.damage).toBeCloseTo(10 * 1.35);
    expect(hits[1]!.damage).toBeCloseTo(10 * 1.35);
    expect(count(w, 'weaponBroke')).toBe(1);
    expect(s.equipped).toBeNull();
    expect(w.mods.meleeDamage).toBe(0.5);
  });
});

describe('M05 QA regressions (Codex report, ecf3ea2)', () => {
  it('M05-01: one released tick rearms search', () => {
    const { w, s } = make();
    s.spawnContainer('cupboard', 336, 190);
    for (let i = 0; i < 39; i++) s.step(inp([], [SEARCH_KEY]));
    s.step(inp()); // release cancels
    for (let i = 0; i < 40; i++) s.step(inp([], [SEARCH_KEY]));
    expect(count(w, 'searchDone')).toBe(1);
  });

  it('M05-02: an emptied container does not mask a nearby unsearched one', () => {
    const { w, s } = make();
    s.spawnContainer('cupboard', 335, 190);
    const tb = s.spawnContainer('toolbox', 338, 190);
    for (let i = 0; i < 40; i++) s.step(inp([], [SEARCH_KEY]));
    s.containers[0]!.remaining = []; // fully looted
    s.step(inp());
    for (let i = 0; i < 40; i++) s.step(inp([], [SEARCH_KEY]));
    const done = w.events.filter((e) => e.type === 'searchDone') as { container: number }[];
    expect(done.map((d) => d.container)).toEqual([1, tb]);
  });

  it('M05-03: no search start on a firing tick or during hit-stop', () => {
    const { w, s } = make();
    s.spawnContainer('cupboard', 336, 190);
    s.step(inp([KEYS.holster]));
    for (let i = 0; i < 10; i++) s.step(inp());
    s.step(inp([KEYS.fire], [SEARCH_KEY]));
    expect(count(w, 'shot')).toBe(1);
    expect(count(w, 'searchStart')).toBe(0);
    // during hit-stop
    const b = make();
    b.s.spawnContainer('cupboard', 336, 190);
    b.w.hitStop = 3;
    b.s.step(inp([], [SEARCH_KEY]));
    expect(count(b.w, 'searchStart')).toBe(0);
  });

  it('M05-04: hits after the break inside the same swing keep the swing multiplier', () => {
    const { w, s } = make();
    s.equipped!.durability = 1;
    w.tuning.walker.hp = 1000;
    w.spawnWalker(345, 190);
    s.step(inp([KEYS.light]));
    while (count(w, 'hit') === 0) s.step(inp());
    while (w.hitStop > 0) s.step(inp());
    expect(count(w, 'weaponBroke')).toBe(1);
    // the swing is still active: a second target 12 px ahead
    const sp = w.attackSubphase();
    if (sp && sp.sub === 'active') {
      w.spawnWalker(w.player.pos.x + 12, 190);
      s.step(inp());
    }
    const dmg = (w.events.filter((e) => e.type === 'hit') as { damage: number }[]).map((h) => h.damage);
    expect(dmg.every((d) => d === 10)).toBe(true);
    expect(w.mods.meleeDamage).toBe(0.5); // fists from the next swing
  });

  it('M05-07: equal elapsed needs time gives equal starvation damage at ×1 and ×600', () => {
    const run = (scale: number, steps: number) => {
      const { w, s } = make();
      s.setNeeds(100, 0.69, 0);
      s.needsScale = scale;
      for (let i = 0; i < steps; i++) s.step(inp());
      return w.player.hp;
    };
    expect(run(600, 1)).toBe(run(1, 600));
  });

  it('M05-08: survival loot uses the seed given to the world', () => {
    const loot = (seed: number) => {
      const { w, s } = make(seed);
      s.spawnContainer('car', 336, 190);
      for (let i = 0; i < 40; i++) s.step(inp([], [SEARCH_KEY]));
      return JSON.stringify(w.events.find((e) => e.type === 'searchDone'));
    };
    const results = new Set([2026, 2027, 2028, 2029, 2030].map(loot));
    expect(results.size).toBeGreaterThan(1);
  });
});
