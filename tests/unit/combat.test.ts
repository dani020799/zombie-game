import { describe, expect, it } from 'vitest';
import tuningJson from '../../src/data/tuning/combat.json';
import { CombatWorld, KEYS } from '../../src/systems/combat/world';
import type { TickInput, Tuning } from '../../src/systems/combat/types';

const tuning = (): Tuning => JSON.parse(JSON.stringify(tuningJson)) as Tuning;
const ARENA = { x: 0, y: 0, w: 400, h: 400 };

function input(pressed: string[] = [], held: string[] = [], aim = { x: 300, y: 200 }): TickInput {
  return { held: new Set(held), pressed: new Set(pressed), aim };
}

function world(): CombatWorld {
  const w = new CombatWorld(tuning(), ARENA, [], 1);
  w.placePlayer(200, 200);
  return w;
}

describe('M01 roll', () => {
  it('i-frames cover exactly roll ticks 3–15 (ticks 0–2 and 16–18 are vulnerable)', () => {
    const results: boolean[] = [];
    for (let rollTick = 0; rollTick < 19; rollTick++) {
      const w = world();
      const id = w.spawnWalker(260, 200);
      w.step(input([KEYS.roll], [KEYS.right])); // roll tick 0 executes on this step
      for (let i = 0; i < rollTick; i++) w.step(input([], [KEYS.right]));
      const res = w.forceContact(id);
      results.push(res === 'iframeBlock');
    }
    const expected = Array.from({ length: 19 }, (_, t) => t >= 3 && t <= 15);
    expect(results).toEqual(expected);
  });

  it('takes 19 ticks, costs 20 stamina once, then a 9-tick cooldown', () => {
    const w = world();
    w.step(input([KEYS.roll], [KEYS.right]));
    expect(w.player.stamina).toBe(80);
    for (let i = 0; i < 17; i++) w.step(input());
    expect(w.player.phase).toBe('roll');
    w.step(input());
    expect(w.player.phase).toBe('free');
    w.step(input([KEYS.roll]));
    expect(w.events.at(-1)).toMatchObject({ type: 'rollDenied', reason: 'cooldown' });
    expect(w.player.stamina).toBe(80);
  });

  it('a roll denied for stamina costs nothing', () => {
    const w = world();
    w.player.stamina = 10;
    w.step(input([KEYS.roll], [KEYS.right]));
    expect(w.player.phase).toBe('free');
    expect(w.events.at(-1)).toMatchObject({ type: 'rollDenied', reason: 'stamina' });
    expect(w.player.stamina).toBeGreaterThanOrEqual(10);
  });

  it('diagonal movement is normalised', () => {
    const w = world();
    for (let i = 0; i < 30; i++) w.step(input([], [KEYS.right, KEYS.down]));
    expect(Math.hypot(w.player.vel.x, w.player.vel.y)).toBeCloseTo(tuning().player.walkSpeed, 5);
  });
});

describe('M02 melee', () => {
  it('a buffered light press chains light1 → light2 → light3', () => {
    const w = world();
    w.step(input([KEYS.light]));
    expect(w.player.attack).toBe('light1');
    w.step(input([KEYS.light])); // buffered during startup
    const kinds = new Set<string>();
    for (let i = 0; i < 18; i++) {
      w.step(input(i === 10 ? [KEYS.light] : []));
      if (w.player.attack) kinds.add(w.player.attack);
    }
    expect([...kinds]).toEqual(expect.arrayContaining(['light1', 'light2']));
    for (let i = 0; i < 40; i++) {
      w.step(input(i % 6 === 0 ? [KEYS.light] : []));
      if (w.player.attack) kinds.add(w.player.attack);
    }
    expect(kinds.has('light3')).toBe(true);
  });

  it('a buffered press expires after 18 ticks', () => {
    const w = world();
    w.tuning.attacks.light1.recovery = 40; // make the swing longer than the buffer
    w.step(input([KEYS.light]));
    w.step(input([KEYS.light])); // buffered at swing tick 1
    for (let i = 0; i < 60; i++) w.step(input());
    expect(w.events.some((e) => e.type === 'comboAdvance')).toBe(false);
  });

  it('hits each walker at most once per swing; 3 lights kill a 30-HP walker', () => {
    const w = world();
    const id = w.spawnWalker(214, 200);
    const aim = { x: 300, y: 200 };
    w.step(input([KEYS.light], [], aim));
    for (let i = 0; i < 25; i++) w.step(input([], [], aim));
    const hits = w.events.filter((e) => e.type === 'hit' && e.walker === id);
    expect(hits).toHaveLength(1);
    expect(w.walkers[0]!.hp).toBe(20);
  });

  it('simultaneous hits use the max hit-stop, not the sum', () => {
    const w = world();
    w.spawnWalker(214, 196);
    w.spawnWalker(214, 204);
    w.step(input([KEYS.light], [], { x: 300, y: 200 }));
    let maxStop = 0;
    for (let i = 0; i < 12; i++) {
      w.step(input([], [], { x: 300, y: 200 }));
      maxStop = Math.max(maxStop, w.hitStop);
    }
    expect(w.events.filter((e) => e.type === 'hit')).toHaveLength(2);
    expect(maxStop).toBe(tuning().attacks.light1.hitStop);
  });

  it('hit-stop freezes the whole simulation, including the combo buffer', () => {
    const w = world();
    w.spawnWalker(214, 200);
    w.step(input([KEYS.light], [], { x: 300, y: 200 }));
    while (w.hitStop === 0) w.step(input([], [], { x: 300, y: 200 }));
    const before = w.snapshot();
    w.step(input());
    const after = w.snapshot();
    expect(after.adam.phaseTick).toBe(before.adam.phaseTick);
    expect(after.walkers[0]!.stateTick).toBe(before.walkers[0]!.stateTick);
  });
});

describe('M03 walker', () => {
  it('telegraphs 27 ticks, lunges 7 ticks, deals at most one damage per lunge', () => {
    const w = world();
    const id = w.spawnWalker(214, 200);
    w.walkers[0]!.state = 'chase';
    const states: string[] = [];
    for (let i = 0; i < 80; i++) {
      const frozen = w.hitStop > 0; // hit-stop ticks freeze the simulation; don't count them
      w.step(input());
      if (!frozen) states.push(w.walkers[0]!.state);
    }
    // run lengths of the first telegraph and the first lunge
    const run = (name: string) => {
      const start = states.indexOf(name);
      let n = 0;
      while (states[start + n] === name) n++;
      return n;
    };
    expect(run('telegraph')).toBe(27);
    expect(run('lunge')).toBe(7);
    const firstLungeEnd = states.indexOf('recover');
    const dmgTicks = w.events.filter((e) => e.type === 'damage' && e.walker === id).map((e) => e.tick);
    expect(dmgTicks.filter((t) => t <= firstLungeEnd + 1)).toHaveLength(1);
  });

  it('a lateral roll during the telegraph avoids the lunge', () => {
    const w = world();
    w.spawnWalker(214, 200);
    w.walkers[0]!.state = 'chase';
    let rolled = false;
    for (let i = 0; i < 80; i++) {
      const tele = (w.walkers[0]!.state as string) === 'telegraph' && w.walkers[0]!.stateTick === 20;
      if (tele && !rolled) {
        w.step(input([KEYS.roll], [KEYS.down]));
        rolled = true;
      } else w.step(input([], rolled ? [KEYS.down] : []));
    }
    expect(rolled).toBe(true);
    expect(w.events.some((e) => e.type === 'damage')).toBe(false);
  });

  it('is deterministic for the same seed', () => {
    const run = () => {
      const w = new CombatWorld(tuning(), ARENA, [], 42);
      w.placePlayer(200, 200);
      for (let i = 0; i < 5; i++) w.spawnWalker(100 + i * 20, 80);
      for (let i = 0; i < 300; i++) w.step(input(i % 40 === 0 ? [KEYS.light] : [], [KEYS.up]));
      return JSON.stringify(w.snapshot());
    };
    expect(run()).toBe(run());
  });
});

describe('QA regressions (Codex M01-M03 report, c4db723)', () => {
  const GYM = { x: 96, y: 64, w: 448, h: 256 };
  const gym = () => {
    const w = new CombatWorld(tuning(), GYM, [], 2026);
    w.placePlayer(330, 190);
    return w;
  };
  const aim = { x: 480, y: 190 };

  it('M01-01: nine ticks after the roll deny a roll; the tenth starts one', () => {
    const w = gym();
    w.step(input([KEYS.roll], [KEYS.right]));
    for (let i = 0; i < 18; i++) w.step(input([], [KEYS.right]));
    expect(w.player.phase).toBe('free');
    let denied = 0;
    for (let i = 0; i < 12 && w.player.phase !== 'roll'; i++) {
      w.step(input([KEYS.roll]));
      if ((w.player.phase as string) !== 'roll') denied++;
    }
    expect(denied).toBe(9);
    expect(w.player.phase).toBe('roll');
  });

  it('M02-01: an early buffered press chains even when the first swing hits (hit-stop does not age it)', () => {
    const w = gym();
    w.spawnWalker(345, 190);
    w.step(input([KEYS.light], [], aim));
    w.step(input([KEYS.light], [], aim));
    for (let i = 0; i < 30; i++) w.step(input([], [], aim));
    expect(w.events.some((e) => e.type === 'comboAdvance')).toBe(true);
  });

  it('M02-01: a press made during hit-stop survives the freeze and chains', () => {
    const w = gym();
    w.spawnWalker(345, 190);
    w.step(input([KEYS.light], [], aim));
    while (w.hitStop === 0) w.step(input([], [], aim));
    w.step(input([KEYS.light], [], aim)); // pressed during the freeze
    expect(w.player.buffer).not.toBeNull();
    for (let i = 0; i < 30; i++) w.step(input([], [], aim));
    expect(w.events.some((e) => e.type === 'comboAdvance')).toBe(true);
  });

  it('M03-01: no damage on the lunge-entry tick; damage on the last lunge movement tick', () => {
    // entry tick: Adam 10 px to the right when the telegraph ends
    const a = gym();
    a.tuning.player.hurtHitStop = 0;
    const id = a.spawnWalker(310, 190);
    a.placePlayer(490, 190);
    a.walkers[0]!.state = 'telegraph';
    a.walkers[0]!.stateTick = 26;
    a.placePlayer(320, 190);
    a.step(input());
    expect(a.walkers[0]!.state).toBe('lunge');
    expect(a.events.some((e) => e.type === 'damage' && e.walker === id)).toBe(false);

    // last movement tick: Adam placed 9 px ahead at lunge tick 6
    const b = gym();
    b.spawnWalker(310, 190);
    b.placePlayer(490, 190);
    const wk = b.walkers[0]!;
    wk.state = 'lunge';
    wk.stateTick = 6;
    wk.heading = { x: 1, y: 0 };
    b.placePlayer(wk.pos.x + 9, wk.pos.y);
    b.step(input());
    expect(wk.state).toBe('recover');
    expect(b.events.filter((e) => e.type === 'damage')).toHaveLength(1);
  });

  it('M03-02: separation never pushes walkers through the arena wall', () => {
    for (const n of [1, 3, 8]) {
      const w = gym();
      w.placePlayer(500, 290);
      for (let i = 0; i < n; i++) w.spawnWalker(105, 175 + 0.5 * i);
      for (let s = 0; s < 60; s++) {
        w.step(input());
        const minX = Math.min(...w.walkers.map((k) => k.pos.x));
        expect(minX).toBeGreaterThanOrEqual(GYM.x + tuning().walker.radius - 1e-9);
      }
    }
  });
});
