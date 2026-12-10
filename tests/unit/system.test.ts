import { describe, expect, it } from 'vitest';
import tuningJson from '../../src/data/tuning/combat.json';
import itemsJson from '../../src/data/items.json';
import systemJson from '../../src/data/tuning/system.json';
import { CombatWorld, KEYS } from '../../src/systems/combat/world';
import type { TickInput, Tuning } from '../../src/systems/combat/types';
import { Survival, type ItemsData } from '../../src/systems/survival/survival';
import { SystemLayer, type SystemData } from '../../src/systems/system/system';

const ARENA = { x: 96, y: 64, w: 448, h: 256 };
const inp = (pressed: string[] = [], held: string[] = []): TickInput => ({
  held: new Set(held),
  pressed: new Set(pressed),
  aim: { x: 480, y: 190 },
});
function make(seed = 2026) {
  const w = new CombatWorld(JSON.parse(JSON.stringify(tuningJson)) as Tuning, ARENA, [], seed);
  w.placePlayer(330, 190);
  const s = new Survival(w, JSON.parse(JSON.stringify(itemsJson)) as ItemsData, seed);
  const sys = new SystemLayer(s, JSON.parse(JSON.stringify(systemJson)) as SystemData);
  return { w, s, sys };
}
const count = (w: CombatWorld, type: string) => w.events.filter((e) => e.type === type).length;
const run = (sys: SystemLayer, n: number, pressed: string[] = [], held: string[] = []) => {
  for (let i = 0; i < n; i++) sys.step(inp(i === 0 ? pressed : [], held));
};

describe('M06 XP and levels', () => {
  it('XP per level is floor(100 × L^1.5); overflow is kept', () => {
    const { sys } = make();
    expect([1, 2, 3, 4].map((l) => sys.xpToNext(l))).toEqual([100, 282, 519, 800]);
    sys.giveXp(150);
    expect(sys.level).toBe(2);
    expect(sys.xp).toBe(50);
    expect(sys.points).toBe(5);
  });

  it('one grant across several levels: points and unlocks once each, one freeze and one window', () => {
    const { w, sys } = make();
    sys.giveXp(100 + 282 + 519 + 10);
    expect(sys.level).toBe(4);
    expect(sys.points).toBe(15);
    expect(count(w, 'unlock')).toBe(3);
    run(sys, 1);
    expect(sys.freezeTicks).toBe(36);
    const t = w.tick;
    run(sys, 36);
    expect(w.tick).toBe(t); // nothing advances during the freeze
    expect(sys.windowOpen).toBe(true);
    run(sys, 10);
    expect(w.tick).toBe(t); // the window pauses too
  });

  it('20 walker kills reach level 2', () => {
    const { sys } = make();
    for (let i = 0; i < 20; i++) sys.giveXp(5);
    expect(sys.level).toBe(2);
  });

  it('the level-up freeze is deferred while the inventory is open', () => {
    const { s, sys } = make();
    s.paused = true;
    sys.giveXp(100);
    run(sys, 5);
    expect(sys.freezeTicks).toBe(0);
    s.paused = false;
    run(sys, 1);
    expect(sys.freezeTicks).toBe(36);
  });
});

describe('M06 stats', () => {
  it('VIT raises max HP and current HP by the same amount (missing amount kept)', () => {
    const { w, sys } = make();
    w.player.hp = 80;
    sys.points = 2;
    sys.spendPoint('vit');
    expect(w.mods.hpMax).toBe(106);
    expect(w.player.hp).toBe(86);
  });

  it('STR and Rage are captured at swing start even if Rage ends mid-swing', () => {
    const { w, sys } = make();
    sys.stats.str = 10; // +20%
    sys.abilities.E.active = 2; // Rage about to end
    w.tuning.walker.hp = 1000;
    w.spawnWalker(345, 190);
    run(sys, 1, [KEYS.light]);
    run(sys, 20);
    const hit = w.events.find((e) => e.type === 'hit') as { damage: number };
    expect(hit.damage).toBeCloseTo(10 * 1.2 * 1.4);
  });

  it('INT cooldown reduction applies at activation; running cooldowns keep their value', () => {
    const { sys } = make();
    sys.unlockAll();
    run(sys, 1, ['KeyE']);
    expect(sys.abilities.E.cooldown).toBe(1500 - 1);
    sys.stats.int = 15; // −30%
    expect(sys.abilities.E.cooldown).toBe(1499);
    sys.abilities.E.cooldown = 0;
    sys.energy = 100;
    run(sys, 1, ['KeyE']);
    expect(sys.abilities.E.cooldown).toBe(Math.ceil(1500 * 0.7) - 1);
  });

  it('crit: rolls only on landed hits; 100% chance = ×1.5', () => {
    const { w, sys } = make();
    sys.stats.per = 5 + 34; // > 100% → capped
    w.tuning.walker.hp = 1000;
    run(sys, 1, [KEYS.light]); // miss: no walker
    run(sys, 20);
    expect(count(w, 'crit')).toBe(0);
    w.spawnWalker(345, 190);
    run(sys, 1, [KEYS.light]);
    run(sys, 20);
    expect(count(w, 'crit')).toBe(1);
    expect((w.events.find((e) => e.type === 'hit') as { damage: number }).damage).toBeCloseTo(15);
  });
});

describe('M06 abilities', () => {
  it('locked abilities are denied; Q > E > R > F with one activation per tick', () => {
    const { w, sys } = make();
    run(sys, 1, ['KeyE']);
    expect(w.events.at(-1)).toMatchObject({ type: 'abilityDenied', reason: 'locked' });
    sys.unlockAll();
    run(sys, 1, ['KeyQ', 'KeyE', 'KeyR']);
    const used = w.events.filter((e) => e.type === 'abilityUsed') as { slot: string }[];
    expect(used.map((u) => u.slot)).toEqual(['Q']);
    expect(w.events.filter((e) => e.type === 'abilityDenied' && e.reason === 'sameTick')).toHaveLength(2);
  });

  it('Shadow Dash: 10 ticks, protected on every tick incl. the last movement tick', () => {
    const { w, sys } = make();
    sys.unlockAll();
    const id = w.spawnWalker(400, 190);
    const blocked: boolean[] = [];
    sys.step(inp(['KeyQ'], [KEYS.right]));
    blocked.push(w.forceContact(id) === 'iframeBlock');
    for (let i = 0; i < 9; i++) {
      sys.step(inp([], [KEYS.right]));
      blocked.push(w.forceContact(id) === 'iframeBlock');
    }
    expect(blocked).toEqual(Array(10).fill(true));
    sys.step(inp([], [KEYS.right]));
    expect(w.player.phase).not.toBe('dash');
  });

  it('Ground Slam: no damage before the wind-up ends; ≤60 px stunned for 60 ticks; a lunge is cancelled', () => {
    const { w, sys } = make();
    sys.unlockAll();
    const near = w.spawnWalker(390, 190); // exactly 60 px
    const far = w.spawnWalker(400, 190); // 70 px
    run(sys, 1, ['KeyF']);
    run(sys, 11);
    expect(count(w, 'slamImpact')).toBe(0);
    run(sys, 1);
    expect(count(w, 'slamImpact')).toBe(1);
    const st = (id: number) => w.walkers.find((x) => x.id === id)!;
    expect(st(near).state).toBe('stagger');
    expect(st(near).staggerOverride).toBe(60);
    expect(st(far).hp).toBe(30);
  });

  it('a hit during the slam wind-up interrupts it: energy and cooldown stay spent, no effect', () => {
    const { w, sys } = make();
    sys.unlockAll();
    const id = w.spawnWalker(345, 190);
    run(sys, 1, ['KeyF']);
    w.forceContact(id);
    run(sys, 20);
    expect(count(w, 'abilityInterrupt')).toBe(1);
    expect(count(w, 'slamImpact')).toBe(0);
    expect(sys.energy).toBeLessThan(100 - 45 + 1);
    expect(sys.abilities.F.cooldown).toBeGreaterThan(1000);
  });

  it('Blood Harvest heals on kills, capped at max HP', () => {
    const { w, sys } = make();
    sys.unlockAll();
    w.player.hp = 50;
    run(sys, 1, ['KeyR']);
    w.tuning.walker.hp = 1;
    w.spawnWalker(345, 190);
    run(sys, 1, [KEYS.light]);
    run(sys, 15);
    expect(w.player.hp).toBe(58);
  });
});
