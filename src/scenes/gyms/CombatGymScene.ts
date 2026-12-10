import Phaser from 'phaser';
import tuningJson from '../../data/tuning/combat.json';
import { GAME_HEIGHT, GAME_WIDTH } from '../../core/config';
import { session } from '../../core/session';
import { sfx } from '../../audio/sfx';
import { CombatWorld, KEYS } from '../../systems/combat/world';
import type { CombatEvent, TickInput, Tuning } from '../../systems/combat/types';
import { installTuningPanel } from '../../debug/tuningPanel';
import { makeText } from '../../ui/text';
import { t } from '../../i18n';

const TICK_MS = 1000 / 60;
export const ARENA = { x: 96, y: 64, w: 448, h: 256 };
export const OBSTACLES = [
  { x: 200, y: 120, w: 16, h: 14 },
  { x: 420, y: 230, w: 16, h: 14 },
  { x: 300, y: 250, w: 10, h: 16 },
];
const STORAGE_KEY = 'tlc.tuning.combat';

/**
 * Combat gym (M01 movement + roll, M02 melee combo, M03 walker).
 * ?scene=combat_gym. Keys: WASD move, mouse aim, LMB light, RMB heavy, Space roll,
 * R restart, Tab tuning panel, O overlay, T slow-mo ×0.25, 3/4/5 spawn 1/3/8 walkers,
 * P save tuning, 1/2 load default/saved tuning.
 */
export class CombatGymScene extends Phaser.Scene {
  world!: CombatWorld;
  protected tuning!: Tuning;
  protected acc = 0;
  protected slowmo = false;
  protected paused = false;
  protected overlay = false;
  protected held = new Set<string>();
  protected pressedQueue = new Set<string>();
  protected aim = { x: 0, y: 0 };
  protected adam!: Phaser.GameObjects.Sprite;
  protected adamShadow!: Phaser.GameObjects.Ellipse;
  protected walkerSprites = new Map<
    number,
    { sprite: Phaser.GameObjects.Sprite; shadow: Phaser.GameObjects.Ellipse }
  >();
  protected slash!: Phaser.GameObjects.Graphics;
  protected gunGfx!: Phaser.GameObjects.Graphics;
  protected fxGfx!: Phaser.GameObjects.Graphics;
  /** short-lived visual effects: tracers, muzzle flashes, noise rings (real-time ms) */
  protected fx: {
    kind: 'tracer' | 'flash' | 'ring';
    a: { x: number; y: number };
    b?: { x: number; y: number };
    r?: number;
    t0: number;
    dur: number;
  }[] = [];
  protected debugGfx!: Phaser.GameObjects.Graphics;
  protected blood!: Phaser.GameObjects.RenderTexture;
  protected hud!: {
    hp: Phaser.GameObjects.Rectangle;
    st: Phaser.GameObjects.Rectangle;
    info: Phaser.GameObjects.Text;
    kills: Phaser.GameObjects.Text;
    ammo: Phaser.GameObjects.Text;
  };
  protected uiObjects = new Set<Phaser.GameObjects.GameObject>();
  protected worldCam!: Phaser.Cameras.Scene2D.Camera;
  protected kills = 0;
  protected eventCursor = 0;
  protected flashUntil = new Map<number, number>();
  protected adamFlashUntil = 0;
  protected overlayText!: Phaser.GameObjects.Text;

  constructor(key = 'CombatGym') {
    super(key);
  }

  // --- extension hooks (SurvivalGymScene) ---
  /** Advance the simulation one tick (subclasses wrap the combat world). */
  protected stepSim(input: TickInput): void {
    this.world.step(input);
  }
  protected onReset(): void {
    this.spawnWave(3);
  }
  protected extraHud(): void {}
  protected renderExtra(): void {}
  protected extraHooks(): Record<string, unknown> {
    return {};
  }
  protected extraKeys(_e: KeyboardEvent): void {}

  create(): void {
    this.tuning = loadTuning();
    this.buildArena();
    this.blood = this.add.renderTexture(0, 0, GAME_WIDTH, GAME_HEIGHT).setOrigin(0).setDepth(-500);
    this.slash = this.add.graphics().setDepth(5000);
    this.gunGfx = this.add.graphics().setDepth(4990);
    this.fxGfx = this.add.graphics().setDepth(5100);
    this.debugGfx = this.add.graphics().setDepth(6000);
    this.adamShadow = this.add.ellipse(0, 0, 12, 4, 0x140812, 0.32).setDepth(-400);
    this.adam = this.add.sprite(0, 0, 'adam_idle', 0).setOrigin(0.5, 1);
    this.anims.create({
      key: 'gym-adam-idle',
      frames: this.anims.generateFrameNumbers('adam_idle', { start: 0, end: 1 }),
      frameRate: 2,
      repeat: -1,
    });
    this.anims.create({
      key: 'gym-walker',
      frames: this.anims.generateFrameNumbers('walker', { start: 0, end: 1 }),
      frameRate: 3,
      repeat: -1,
    });
    this.adam.play('gym-adam-idle');
    this.buildHud();

    this.worldCam = this.cameras.main;
    this.worldCam.setZoom(2).setBounds(ARENA.x - 40, ARENA.y - 40, ARENA.w + 80, ARENA.h + 80);
    this.worldCam.startFollow(this.adam, true, 0.2, 0.2);
    this.worldCam.postFX.addVignette(0.5, 0.5, 0.88, 0.3);
    this.worldCam.ignore([...this.uiObjects]);
    const ui = this.cameras.add(0, 0, GAME_WIDTH, GAME_HEIGHT);
    ui.ignore(this.children.list.filter((o) => !this.uiObjects.has(o)));
    this.uiCam = ui;

    this.reset(session().options.seed);
    this.bindInput();
    installTuningPanel(this.tuning, () => this.saveTuning());
    this.installDebugHooks();
    this.registry.set('ready', true);
  }

  protected uiCam!: Phaser.Cameras.Scene2D.Camera;

  /** Everything added after the UI camera exists must be hidden from it. */
  protected worldAdd<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.uiCam?.ignore(o);
    return o;
  }

  // --- setup ---------------------------------------------------------------------

  protected buildArena(): void {
    const rng = session().rng.fork('gym-ground');
    for (let y = 0; y < GAME_HEIGHT; y += 16)
      for (let x = 0; x < GAME_WIDTH; x += 16)
        this.add.image(x, y, 'ground', rng.int(0, 3)).setOrigin(0).setDepth(-1000);
    for (let i = 0; i < 90; i++) {
      const f = rng.int(0, 8);
      this.add.image(rng.int(0, GAME_WIDTH), rng.int(0, GAME_HEIGHT), 'detail', f).setOrigin(0).setDepth(-900);
    }
    // fenced yard
    for (let x = ARENA.x; x < ARENA.x + ARENA.w; x += 16) {
      this.add
        .image(x + 8, ARENA.y, 'fence')
        .setOrigin(0.5, 1)
        .setDepth(ARENA.y);
      this.add
        .image(x + 8, ARENA.y + ARENA.h + 12, 'fence')
        .setOrigin(0.5, 1)
        .setDepth(ARENA.y + ARENA.h + 12);
    }
    for (let y = ARENA.y; y < ARENA.y + ARENA.h + 12; y += 16) {
      this.add
        .image(ARENA.x - 2, y + 16, 'fence_side')
        .setOrigin(0.5, 1)
        .setDepth(y + 16);
      this.add
        .image(ARENA.x + ARENA.w + 2, y + 16, 'fence_side')
        .setOrigin(0.5, 1)
        .setDepth(y + 16);
    }
    for (const o of OBSTACLES) {
      const key = o.w === 16 ? 'crate' : 'gas_tank';
      this.add.ellipse(o.x + o.w / 2, o.y + o.h, o.w, 4, 0x140812, 0.32).setDepth(-400);
      this.add
        .image(o.x + o.w / 2, o.y + o.h, key)
        .setOrigin(0.5, 1)
        .setDepth(o.y + o.h);
    }
    // distance markers every 32 px along the bottom edge (gym catalog: labelled distances)
    for (let x = ARENA.x; x <= ARENA.x + ARENA.w; x += 32) {
      this.add.rectangle(x, ARENA.y + ARENA.h - 2, 1, 4, 0x140812, 0.5).setDepth(-800);
    }
  }

  protected buildHud(): void {
    const before = new Set(this.children.list);
    const right = GAME_WIDTH - 10;
    const bar = (y: number, color: number) => {
      this.add
        .rectangle(right - 120, y, 120, 7, 0x140812)
        .setOrigin(0)
        .setDepth(10_000);
      return this.add
        .rectangle(right - 119, y + 1, 118, 5, color)
        .setOrigin(0)
        .setDepth(10_001);
    };
    makeText(this, right, 8, t('gym.combat.title'), { color: '#4fc3f7' }).setStroke('#140812', 3).setDepth(10_000);
    const hp = bar(30, 0xc0182c);
    const st = bar(40, 0xd9bb85);
    const kills = makeText(this, right, 52, '', { color: '#e8e8e8' }).setStroke('#140812', 3).setDepth(10_000);
    const ammo = this.add
      .text(GAME_WIDTH - 10, 70, '', { fontFamily: 'Unifont', fontSize: '16px', color: '#ffd54f', align: 'right' })
      .setOrigin(1, 0)
      .setStroke('#140812', 3)
      .setDepth(10_000);
    const info = this.add
      .text(10, GAME_HEIGHT - 50, '', { fontFamily: 'Unifont', fontSize: '16px', color: '#e8e8e8', lineSpacing: 2 })
      .setStroke('#140812', 3)
      .setDepth(10_000);
    this.overlayText = this.add
      .text(10, 8, '', { fontFamily: 'Unifont', fontSize: '16px', color: '#b3e5fc' })
      .setStroke('#140812', 3)
      .setDepth(10_000)
      .setVisible(false);
    this.hud = { hp, st, info, kills, ammo };
    this.extraHud();
    for (const o of this.children.list) if (!before.has(o)) this.uiObjects.add(o);
  }

  protected bindInput(): void {
    const kb = this.input.keyboard!;
    kb.addCapture(['SPACE', 'TAB']);
    this.input.mouse?.disableContextMenu();
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.events.once('shutdown', () => {
      window.removeEventListener('keydown', this.onKeyDown);
      window.removeEventListener('keyup', this.onKeyUp);
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      sfx.unlock();
      if (this.inputBlocked()) return;
      this.pressedQueue.add(p.button === 2 ? KEYS.heavy : KEYS.light);
    });
  }

  /** True while a modal UI (e.g. the inventory) owns input: world and gym shortcuts are ignored. */
  protected inputBlocked(): boolean {
    return false;
  }

  protected onKeyDown = (e: KeyboardEvent): void => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    sfx.unlock();
    if (this.inputBlocked()) {
      this.extraKeys(e); // only the modal's own keys (e.g. I to close)
      return;
    }
    if (!e.repeat) {
      this.pressedQueue.add(e.code);
      this.held.add(e.code);
      switch (e.code) {
        case 'Backspace': // moved from R (M06: R is Blood Harvest)
          this.reset(session().options.seed);
          break;
        case 'KeyO':
          this.overlay = !this.overlay;
          this.overlayText.setVisible(this.overlay);
          break;
        case 'KeyT':
          this.slowmo = !this.slowmo;
          break;
        case 'Digit3':
          this.spawnWave(1);
          break;
        case 'Digit4':
          this.spawnWave(3);
          break;
        case 'Digit5':
          this.spawnWave(8);
          break;
        case 'KeyP':
          this.saveTuning();
          break;
        case 'Digit1':
          Object.assign(this.tuning, structuredClone(tuningJson));
          break;
        case 'Digit2': {
          const saved = readSaved();
          if (saved) Object.assign(this.tuning, saved);
          break;
        }
      }
    }
    this.extraKeys(e);
    if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();
  };

  protected onKeyUp = (e: KeyboardEvent): void => {
    this.held.delete(e.code);
  };

  // --- world control ------------------------------------------------------------

  /** Seed of the current world (reset(seed) or the launch seed). */
  protected currentSeed = 0;

  reset(seed: number): void {
    this.currentSeed = seed;
    this.world = new CombatWorld(this.tuning, ARENA, OBSTACLES, seed);
    this.world.placePlayer(ARENA.x + ARENA.w / 2, ARENA.y + ARENA.h / 2);
    for (const { sprite, shadow } of this.walkerSprites.values()) {
      sprite.destroy();
      shadow.destroy();
    }
    this.walkerSprites.clear();
    this.blood.clear();
    this.kills = 0;
    this.eventCursor = 0;
    this.onReset();
  }

  spawnWave(n: number): void {
    const rng = session().rng.fork(`wave-${this.world.tick}-${n}`);
    for (let i = 0; i < n; i++) {
      const edge = rng.int(0, 3);
      const x =
        edge === 0 ? ARENA.x + 10 : edge === 1 ? ARENA.x + ARENA.w - 10 : rng.int(ARENA.x + 10, ARENA.x + ARENA.w - 10);
      const y =
        edge === 2 ? ARENA.y + 10 : edge === 3 ? ARENA.y + ARENA.h - 10 : rng.int(ARENA.y + 10, ARENA.y + ARENA.h - 10);
      this.world.spawnWalker(x, y);
      this.world.walkers.at(-1)!.state = 'chase';
    }
  }

  protected currentInput(): TickInput {
    const ptr = this.input.activePointer;
    const wp = this.worldCam.getWorldPoint(ptr.x, ptr.y);
    this.aim = { x: wp.x, y: wp.y };
    const input: TickInput = { held: new Set(this.held), pressed: new Set(this.pressedQueue), aim: { ...this.aim } };
    this.pressedQueue.clear();
    return input;
  }

  // --- loop ---------------------------------------------------------------------

  update(_time: number, delta: number): void {
    if (!this.paused) {
      this.acc += Math.min(delta, 100) * (this.slowmo ? 0.25 : 1);
      while (this.acc >= TICK_MS) {
        this.acc -= TICK_MS;
        this.stepSim(this.currentInput());
      }
    }
    this.consumeEvents();
    this.render();
  }

  protected consumeEvents(): void {
    const w = this.world;
    const newCount = Math.min(w.eventCount - this.eventCursor, w.events.length);
    this.eventCursor = w.eventCount;
    if (newCount <= 0) return;
    for (const e of w.events.slice(w.events.length - newCount)) this.react(e);
  }

  protected react(e: CombatEvent): void {
    const now = this.time.now;
    switch (e.type) {
      case 'swing':
        sfx.swing(e.kind === 'heavy');
        break;
      case 'roll':
        sfx.roll();
        this.dust(this.world.player.pos.x, this.world.player.pos.y, 6);
        break;
      case 'rollDenied':
        sfx.denied();
        break;
      case 'hit': {
        sfx.hit(e.kind === 'heavy' || e.kind === 'light3' ? 1.4 : 1);
        this.flashUntil.set(e.walker, now + 2 * TICK_MS * 1.5);
        this.stampBlood(e.pos.x + e.dir.x * 6, e.pos.y + e.dir.y * 4, 0.7);
        this.bloodParticles(e.pos.x, e.pos.y - 8, e.dir, 7);
        if (e.kind === 'heavy' || e.kind === 'light3') this.worldCam.shake(100, 0.004);
        break;
      }
      case 'kill':
        sfx.kill();
        this.kills++;
        this.stampBlood(e.pos.x + e.dir.x * 10, e.pos.y + e.dir.y * 6, 1.2);
        this.stampBlood(e.pos.x, e.pos.y, 1);
        this.bloodParticles(e.pos.x, e.pos.y - 8, e.dir, 14);
        break;
      case 'damage':
        sfx.hurt();
        this.adamFlashUntil = now + 120;
        this.worldCam.shake(120, 0.006);
        this.stampBlood(this.world.player.pos.x, this.world.player.pos.y, 0.5);
        break;
      case 'stateChange':
        if (e.to === 'notice' || e.to === 'investigate') sfx.groan();
        break;
      case 'shot': {
        if (e.weapon === 'shotgun') {
          sfx.shotgun();
          this.worldCam.shake(140, 0.006);
        } else sfx.pistol();
        for (const end of e.ends) this.fx.push({ kind: 'tracer', a: { ...e.from }, b: { ...end }, t0: now, dur: 60 });
        const d0 = e.ends[Math.floor(e.ends.length / 2)]!;
        const dir = { x: d0.x - e.from.x, y: d0.y - e.from.y };
        const l = Math.hypot(dir.x, dir.y) || 1;
        this.fx.push({
          kind: 'flash',
          a: { x: e.from.x + (dir.x / l) * 9, y: e.from.y - 8 + (dir.y / l) * 9 },
          t0: now,
          dur: 50,
        });
        // brass casing stays on the ground
        const casing = new Phaser.GameObjects.Rectangle(
          this,
          e.from.x + (Math.random() - 0.5) * 10,
          e.from.y + 2,
          2,
          1,
          0xe08a2c,
        );
        this.blood.draw(casing);
        casing.destroy();
        break;
      }
      case 'noise':
        this.fx.push({ kind: 'ring', a: { ...e.pos }, r: e.radius, t0: now, dur: 700 });
        break;
      case 'reloadStart':
      case 'reloadDone':
        sfx.reload();
        break;
      case 'dryFire':
        sfx.dryFire();
        break;
      case 'draw':
      case 'weaponSwap':
        sfx.draw();
        break;
      default:
        break;
    }
  }

  protected stampBlood(x: number, y: number, scale: number): void {
    const frame = Math.floor(Math.random() * 4);
    const img = this.make
      .image({ x, y, key: 'blood', frame, add: false })
      .setScale(scale)
      .setAngle(Math.random() * 360);
    this.blood.draw(img);
    img.destroy();
  }

  protected bloodParticles(x: number, y: number, dir: { x: number; y: number }, n: number): void {
    for (let i = 0; i < n; i++) {
      const p = this.worldAdd(this.add.rectangle(x, y, 2, 2, i % 3 === 0 ? 0x620f27 : 0xc0182c).setDepth(4000));
      const spread = (Math.random() - 0.5) * 1.4;
      const ang = Math.atan2(dir.y, dir.x) + spread;
      const d = 10 + Math.random() * 18;
      this.tweens.add({
        targets: p,
        x: x + Math.cos(ang) * d,
        y: y + Math.sin(ang) * d + 8,
        duration: 220 + Math.random() * 120,
        ease: 'Quad.out',
        onComplete: () => {
          this.blood.draw(p);
          p.destroy();
        },
      });
    }
  }

  protected dust(x: number, y: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const p = this.worldAdd(this.add.rectangle(x, y - 1, 2, 2, 0xd9bb85, 0.9).setDepth(3000));
      this.tweens.add({
        targets: p,
        x: x + (Math.random() - 0.5) * 16,
        y: y - 2 - Math.random() * 6,
        alpha: 0,
        duration: 260,
        onComplete: () => p.destroy(),
      });
    }
  }

  protected render(): void {
    const w = this.world;
    const p = w.player;
    const now = this.time.now;

    // Adam
    this.adam.setPosition(Math.round(p.pos.x), Math.round(p.pos.y)).setDepth(p.pos.y);
    this.adamShadow.setPosition(p.pos.x, p.pos.y - 1);
    this.adam.setFlipX(p.facing.x < 0);
    if (p.phase === 'roll') {
      const k = p.phaseTick / this.tuning.roll.ticks;
      this.adam.setAngle(k * 360 * (p.rollDir.x < 0 ? -1 : 1)).setScale(1, 0.85);
      this.adam.setAlpha(w.isInvulnerable() ? 0.75 : 1);
    } else {
      this.adam.setAngle(0).setScale(1).setAlpha(1);
    }
    if (p.phase === 'dead') this.adam.setAngle(90).setTint(0x7a6a5a);
    else if (now < this.adamFlashUntil) this.adam.setTintFill(0xffffff);
    else this.adam.clearTint();

    // slash arc during active ticks
    this.slash.clear();
    const sp = w.attackSubphase();
    if (p.attack && sp && (sp.sub === 'active' || (sp.sub === 'recovery' && sp.t < 2))) {
      const a = this.tuning.attacks[p.attack];
      const ang = Math.atan2(p.attackDir.y, p.attackDir.x);
      const half = Phaser.Math.DegToRad(a.arcDeg / 2);
      const heavy = p.attack === 'heavy' || p.attack === 'light3';
      this.slash.lineStyle(heavy ? 3 : 2, sp.sub === 'active' ? 0xffffff : 0xd9bb85, sp.sub === 'active' ? 0.95 : 0.5);
      this.slash.beginPath();
      this.slash.arc(p.pos.x, p.pos.y - 8, a.range, ang - half, ang + half);
      this.slash.strokePath();
    }

    // gun in hand (gun mode) and effects
    this.gunGfx.clear();
    const g = w.gun;
    if (g.mode === 'gun') {
      const ang = Math.atan2(this.aim.y - (p.pos.y - 8), this.aim.x - p.pos.x);
      const len = g.weapon === 'shotgun' ? 10 : 7;
      const cx = p.pos.x;
      const cy = p.pos.y - 8;
      this.gunGfx.lineStyle(g.weapon === 'shotgun' ? 3 : 2, g.drawTick > 0 ? 0x5e666b : 0x140812, 1);
      this.gunGfx.lineBetween(cx, cy, cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
      // aim dot at range
      const W = this.tuning.guns[g.weapon];
      const ad = Math.min(W.range, Math.hypot(this.aim.x - cx, this.aim.y - cy));
      this.gunGfx
        .fillStyle(0xc0182c, 0.8)
        .fillRect(Math.round(cx + Math.cos(ang) * ad) - 1, Math.round(cy + Math.sin(ang) * ad) - 1, 2, 2);
      if (g.reloadTick >= 0) {
        const k = g.reloadTick / W.reloadTicks;
        this.gunGfx.lineStyle(2, 0xffd54f, 1).beginPath();
        this.gunGfx.arc(p.pos.x, p.pos.y - 28, 5, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
        this.gunGfx.strokePath();
      }
    }
    this.fxGfx.clear();
    this.fx = this.fx.filter((f) => now - f.t0 < f.dur);
    for (const f of this.fx) {
      const k = (now - f.t0) / f.dur;
      if (f.kind === 'tracer' && f.b) {
        this.fxGfx.lineStyle(1, 0xfff3c4, 1 - k).lineBetween(f.a.x, f.a.y - 8, f.b.x, f.b.y - 8);
      } else if (f.kind === 'flash') {
        this.fxGfx.fillStyle(0xfff3c4, 1).fillCircle(f.a.x, f.a.y, 4 * (1 - k) + 1);
        this.fxGfx.fillStyle(0xf2a541, 1).fillCircle(f.a.x, f.a.y, 2);
      } else if (f.kind === 'ring' && f.r) {
        this.fxGfx.lineStyle(1, 0xf2a541, 0.5 * (1 - k)).strokeCircle(f.a.x, f.a.y, f.r * Math.min(1, k * 1.6));
      }
    }

    // walkers
    const live = new Set<number>();
    for (const wk of w.walkers) {
      live.add(wk.id);
      let entry = this.walkerSprites.get(wk.id);
      if (!entry) {
        const shadow = this.worldAdd(this.add.ellipse(0, 0, 12, 4, 0x140812, 0.32).setDepth(-400));
        const sprite = this.worldAdd(this.add.sprite(0, 0, 'walker', 0).setOrigin(0.5, 1));
        sprite.play({ key: 'gym-walker', startFrame: wk.id % 2 });
        entry = { sprite, shadow };
        this.walkerSprites.set(wk.id, entry);
      }
      const { sprite, shadow } = entry;
      let dy = 0;
      if (wk.state === 'telegraph') dy = -1 - (wk.stateTick % 6 < 3 ? 1 : 0);
      sprite.setPosition(Math.round(wk.pos.x), Math.round(wk.pos.y) + dy);
      shadow.setPosition(wk.pos.x, wk.pos.y - 1);
      sprite.setFlipX(wk.heading.x < 0);
      if (wk.state === 'dead') {
        sprite.stop();
        sprite
          .setAngle(90)
          .setTint(0x5f6a4c)
          .setDepth(wk.pos.y - 20);
        shadow.setVisible(false);
        continue;
      }
      sprite.setDepth(wk.pos.y).setAngle(wk.state === 'lunge' ? (wk.heading.x < 0 ? -12 : 12) : 0);
      const flash = (this.flashUntil.get(wk.id) ?? 0) > now;
      if (flash) sprite.setTintFill(0xffffff);
      else if (wk.state === 'telegraph' && wk.stateTick % 6 < 3) sprite.setTint(0xff6b6b);
      else sprite.clearTint();
    }
    for (const [id, e] of this.walkerSprites) {
      if (!live.has(id)) {
        e.sprite.destroy();
        e.shadow.destroy();
        this.walkerSprites.delete(id);
      }
    }

    // HUD
    const T = this.tuning;
    this.hud.hp.width = Math.max(0, 118 * (p.hp / w.mods.hpMax));
    this.hud.st.width = Math.max(0, 118 * (p.stamina / w.mods.staminaMax));
    this.hud.kills.setText(
      t('gym.combat.kills', { n: this.kills, alive: w.walkers.filter((x) => x.state !== 'dead').length }),
    );
    const ga = g.weapons[g.weapon];
    this.hud.ammo.setText(
      g.mode === 'gun'
        ? `${g.weapon.toUpperCase()} ${ga.mag}/${ga.reserve}${g.reloadTick >= 0 ? '  RELOADING' : ''}${g.drawTick > 0 ? '  ...' : ''}\n` +
            `other: ${g.weapon === 'pistol' ? 'SHOTGUN' : 'PISTOL'} ${g.weapons[g.weapon === 'pistol' ? 'shotgun' : 'pistol'].mag}/${g.weapons[g.weapon === 'pistol' ? 'shotgun' : 'pistol'].reserve}`
        : `MELEE  (X: gun  P ${g.weapons.pistol.mag}/${g.weapons.pistol.reserve}  S ${g.weapons.shotgun.mag}/${g.weapons.shotgun.reserve})`,
    );
    this.hud.info.setText(
      (g.mode === 'gun'
        ? 'WASD move  LMB fire  RMB reload  C swap  X holster  SPACE roll'
        : 'WASD move  LMB light  RMB heavy  X draw gun  SPACE roll') +
        '\nBackspace restart  3/4/5 spawn 1/3/8  Tab tune  O overlay  T slow-mo' +
        (this.slowmo ? '  [SLOW ×0.25]' : '') +
        (p.phase === 'dead' ? '  — DEAD: press R' : ''),
    );

    this.renderExtra();

    // overlay: hitboxes, states, tick
    this.debugGfx.clear();
    if (this.overlay) {
      const g = this.debugGfx;
      g.lineStyle(1, w.isInvulnerable() ? 0x4fc3f7 : 0x00ff00, 1).strokeCircle(p.pos.x, p.pos.y, T.player.radius);
      if (p.attack && sp?.sub === 'active') {
        const a = T.attacks[p.attack];
        const ang = Math.atan2(p.attackDir.y, p.attackDir.x);
        g.lineStyle(1, 0xffff00, 1);
        g.slice(
          p.pos.x,
          p.pos.y,
          a.range,
          ang - Phaser.Math.DegToRad(a.arcDeg / 2),
          ang + Phaser.Math.DegToRad(a.arcDeg / 2),
        );
        g.strokePath();
      }
      for (const wk of w.walkers) {
        if (wk.state === 'dead') continue;
        g.lineStyle(1, wk.state === 'lunge' ? 0xff0000 : wk.state === 'telegraph' ? 0xffaa00 : 0xffffff, 1);
        g.strokeCircle(wk.pos.x, wk.pos.y, wk.state === 'lunge' ? T.walker.hitRadius : T.walker.radius);
      }
      const s = w.snapshot();
      this.overlayText.setText(
        `tick ${s.tick}  hitStop ${s.hitStop}\n` +
          `adam ${s.adam.phase}:${s.adam.phaseTick} ${s.adam.attack ?? ''} ${s.adam.attackSubphase ?? ''}${s.adam.iframes ? ' IFRAMES' : ''}\n` +
          `hp ${s.adam.hp} st ${s.adam.stamina.toFixed(0)} buf ${s.buffer ? s.buffer.kind + '@' + s.buffer.tick : '-'}`,
      );
    }
  }

  protected saveTuning(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.tuning));
    } catch {
      /* storage unavailable */
    }
    console.info('[combat tuning]', JSON.stringify(this.tuning, null, 2));
  }

  // --- QA hooks (window.__tlc.gym), debug builds only -----------------------------

  protected installDebugHooks(): void {
    const tlc = window.__tlc;
    if (!tlc) return;
    const codes = (a?: string[]) => new Set(a ?? []);
    tlc.gym = {
      reset: (seed?: number) => {
        this.reset(seed ?? session().options.seed);
        this.world.clearWalkers();
      },
      pause: () => {
        this.paused = true;
      },
      resume: () => {
        this.paused = false;
      },
      step: (n = 1, inp: { held?: string[]; pressed?: string[]; aim?: { x: number; y: number } } = {}) => {
        for (let i = 0; i < n; i++) {
          this.stepSim({
            held: codes(inp.held),
            pressed: i === 0 ? codes(inp.pressed) : new Set(),
            aim: inp.aim ?? { x: this.world.player.pos.x + 10, y: this.world.player.pos.y },
          });
        }
        return this.world.snapshot();
      },
      placeAdam: (x: number, y: number) => this.world.placePlayer(x, y),
      spawnWalker: (x: number, y: number) => this.world.spawnWalker(x, y),
      clearWalkers: () => this.world.clearWalkers(),
      forceContact: (id: number) => this.world.forceContact(id),
      snapshot: () => this.world.snapshot(),
      events: (sinceTick = 0) => this.world.events.filter((e) => e.tick >= sinceTick).map((e) => ({ ...e })),
      tuning: () => structuredClone(this.tuning),
      setAmmo: (weapon: 'pistol' | 'shotgun', mag: number, reserve: number) => this.world.setAmmo(weapon, mag, reserve),
      ...this.extraHooks(),
    };
  }
}

function readSaved(): Tuning | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Tuning) : null;
  } catch {
    return null;
  }
}

function loadTuning(): Tuning {
  return structuredClone(tuningJson) as Tuning;
}
