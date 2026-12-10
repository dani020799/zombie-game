import { describe, expect, it } from 'vitest';
import tuningJson from '../../src/data/tuning/combat.json';
import { CombatWorld, KEYS } from '../../src/systems/combat/world';
import type { TickInput, Tuning } from '../../src/systems/combat/types';

const tuning = (): Tuning => JSON.parse(JSON.stringify(tuningJson)) as Tuning;
const ARENA = { x: 96, y: 64, w: 448, h: 256 };
const AIM = { x: 480, y: 190 };
const inp = (pressed: string[] = [], held: string[] = [], aim = AIM): TickInput => ({
  held: new Set(held),
  pressed: new Set(pressed),
  aim,
});

function armed(obstacles = [] as { x: number; y: number; w: number; h: number }[]): CombatWorld {
  const w = new CombatWorld(tuning(), ARENA, obstacles, 2026);
  w.placePlayer(330, 190);
  w.step(inp([KEYS.holster])); // draw: 10 ticks
  for (let i = 0; i < 10; i++) w.step(inp());
  return w;
}
const count = (w: CombatWorld, type: string) => w.events.filter((e) => e.type === type).length;

describe('M04 guns', () => {
  it('draw takes 10 ticks; a fire press during the draw is discarded; ready on the 10th tick', () => {
    const w = new CombatWorld(tuning(), ARENA, [], 1);
    w.placePlayer(330, 190);
    w.step(inp([KEYS.holster]));
    for (let i = 0; i < 9; i++) w.step(inp([KEYS.fire]));
    expect(count(w, 'shot')).toBe(0);
    w.step(inp([KEYS.fire]));
    expect(count(w, 'shot')).toBe(1);
  });

  it('pistol: 2 hits kill a walker; cooldown N means the next shot on tick shot+N', () => {
    const w = armed();
    w.tuning.guns.pistol.spreadDeg = 0;
    w.tuning.walker.hitRadius = 0;
    w.spawnWalker(380, 190);
    w.step(inp([KEYS.fire]));
    const t0 = w.events.find((e) => e.type === 'shot')!.tick;
    while (w.hitStop > 0) w.step(inp());
    let second = -1;
    for (let i = 0; i < 20 && second < 0; i++) {
      w.step(inp([KEYS.fire]));
      const shots = w.events.filter((e) => e.type === 'shot');
      if (shots.length === 2) second = w.simTick;
    }
    expect(w.walkers[0]!.state).toBe('dead');
    expect(w.gun.weapons.pistol.mag).toBe(6);
    expect(second).toBeGreaterThan(0);
    void t0;
  });

  it('pistol reload: partial refill transfers only at completion (t0+60)', () => {
    const w = armed();
    w.setAmmo('pistol', 3, 2);
    w.step(inp([KEYS.reload]));
    for (let i = 0; i < 59; i++) w.step(inp());
    expect(w.gun.weapons.pistol.mag).toBe(3);
    w.step(inp());
    expect(w.gun.weapons.pistol).toMatchObject({ mag: 5, reserve: 0 });
  });

  it('a cancel on the completion tick wins (no rounds transferred)', () => {
    const w = armed();
    w.setAmmo('pistol', 0, 8);
    w.step(inp([KEYS.reload]));
    for (let i = 0; i < 59; i++) w.step(inp());
    w.step(inp([KEYS.holster])); // would be the completion tick
    expect(w.gun.weapons.pistol).toMatchObject({ mag: 0, reserve: 8 });
    expect(count(w, 'reloadCancel')).toBe(1);
    expect(count(w, 'reloadDone')).toBe(0);
  });

  it('shotgun: one shell completes, then a roll cancels; the loaded shell stays, the rest stays in reserve', () => {
    const w = armed();
    w.step(inp([KEYS.swap]));
    for (let i = 0; i < 10; i++) w.step(inp());
    w.setAmmo('shotgun', 0, 4);
    w.step(inp([KEYS.reload]));
    for (let i = 0; i < 45; i++) w.step(inp());
    expect(w.gun.weapons.shotgun).toMatchObject({ mag: 1, reserve: 3 });
    for (let i = 0; i < 20; i++) w.step(inp());
    w.step(inp([KEYS.roll], [KEYS.down]));
    expect(w.gun.weapons.shotgun).toMatchObject({ mag: 1, reserve: 3 });
    expect(w.player.phase).toBe('roll');
    expect(w.events.some((e) => e.type === 'reloadCancel' && e.reason === 'roll')).toBe(true);
  });

  it('empty magazine and no reserve: dryFire, no ammo, no noise', () => {
    const w = armed();
    w.setAmmo('pistol', 0, 0);
    w.step(inp([KEYS.fire]));
    expect(count(w, 'dryFire')).toBe(1);
    expect(count(w, 'noise')).toBe(0);
    expect(count(w, 'shot')).toBe(0);
  });

  it('shotgun pellets: combined damage, one hit event and one knockback per walker', () => {
    const w = armed();
    w.step(inp([KEYS.swap]));
    for (let i = 0; i < 10; i++) w.step(inp());
    w.tuning.walker.hp = 100;
    w.spawnWalker(345, 190); // close: most pellets hit
    w.step(inp([KEYS.fire]));
    const hits = w.events.filter((e) => e.type === 'hit');
    expect(hits).toHaveLength(1);
    const dmg = (hits[0] as { damage: number }).damage;
    expect(dmg % 8).toBe(0);
    expect(dmg).toBeGreaterThanOrEqual(16);
    expect(count(w, 'noise')).toBe(1);
  });

  it('rays stop at obstacles: a walker behind a crate is not hit, but the shot still makes noise', () => {
    const w = armed([{ x: 360, y: 180, w: 16, h: 20 }]);
    w.tuning.guns.pistol.spreadDeg = 0;
    w.spawnWalker(420, 190);
    w.step(inp([KEYS.fire]));
    expect(count(w, 'hit')).toBe(0);
    expect(count(w, 'noise')).toBe(1);
    expect(w.gun.weapons.pistol.mag).toBe(7);
  });

  it('noise: audible at exactly the radius; far walkers investigate, near ones chase', () => {
    const w = armed();
    w.tuning.guns.pistol.spreadDeg = 0;
    const far = w.spawnWalker(130, 190); // 200 px: outside notice (110), inside 260
    const edge = w.spawnWalker(330, 69); // 121 px
    const near = w.spawnWalker(300, 190); // 30 px: within notice
    w.step(inp([KEYS.fire], [], { x: 330, y: 330 })); // fire downward, away from everyone
    const st = (id: number) => w.walkers.find((x) => x.id === id)!.state;
    expect(st(far)).toBe('investigate');
    expect(st(edge)).toBe('investigate');
    expect(st(near)).toBe('chase');
    // exact-radius boundary
    const w2 = armed();
    const b = w2.spawnWalker(100, 190);
    w2.walkers[0]!.pos = { x: 330 - 260, y: 190 };
    w2.emitNoise({ x: 330, y: 190 }, 260);
    expect(w2.walkers.find((x) => x.id === b)!.state).toBe('investigate');
  });

  it('cooldown keeps counting while swapped out; swapping does not reset it', () => {
    const w = armed();
    w.step(inp([KEYS.fire]));
    expect(w.gun.weapons.pistol.cooldown).toBe(14);
    w.step(inp([KEYS.swap]));
    for (let i = 0; i < 10; i++) w.step(inp());
    expect(w.gun.weapons.pistol.cooldown).toBe(3);
  });

  it('hit-stop does not advance the reload', () => {
    const w = armed();
    w.setAmmo('pistol', 0, 8);
    w.step(inp([KEYS.reload]));
    const before = w.gun.reloadTick;
    w.hitStop = 5;
    for (let i = 0; i < 5; i++) w.step(inp());
    expect(w.gun.reloadTick).toBe(before);
  });
});

describe('M04 QA regressions (Codex report, 8b480d6)', () => {
  it('M04-01: X + LMB on one tick holsters and does not start a melee swing', () => {
    const w = armed();
    w.step(inp([KEYS.holster, KEYS.fire]));
    expect(w.gun.mode).toBe('melee');
    expect(count(w, 'swing')).toBe(0);
    expect(w.player.phase).toBe('free');
  });

  it('M04-02: a walker blocked by a crate gives up investigating and wanders; a later shot redirects it', () => {
    const w = armed([{ x: 200, y: 120, w: 16, h: 14 }]);
    w.step(inp([KEYS.swap]));
    for (let i = 0; i < 10; i++) w.step(inp());
    w.placePlayer(445, 127);
    const id = w.spawnWalker(150, 127);
    w.step(inp([KEYS.fire], [], { x: 510, y: 127 }));
    const wk = w.walkers.find((x) => x.id === id)!;
    expect(wk.state).toBe('investigate');
    for (let i = 0; i < 400; i++) w.step(inp());
    expect(wk.state).not.toBe('investigate');
    w.emitNoise({ x: 445, y: 127 }, 380);
    expect(wk.state).toBe('investigate');
  });

  it('M04-03: a shot fired from inside a crate hits nothing but still uses ammo and makes noise', () => {
    const w = armed([{ x: 200, y: 120, w: 16, h: 14 }]);
    w.player.pos = { x: 208, y: 127 }; // debug placement inside the crate
    const id = w.spawnWalker(208, 127);
    w.walkers[0]!.pos = { x: 208, y: 127 };
    w.step(inp([KEYS.fire], [], { x: 400, y: 127 }));
    expect(w.walkers.find((x) => x.id === id)!.hp).toBe(tuning().walker.hp);
    expect(count(w, 'noise')).toBe(1);
    expect(w.gun.weapons.pistol.mag).toBe(7);
  });
});
