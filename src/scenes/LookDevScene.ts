import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../core/config';
import { session } from '../core/session';
import { isRtl, t } from '../i18n';
import { makeText } from '../ui/text';

/**
 * Look-dev scene (studioigor phase 5): "this is how the game will look".
 * A slice of the moshav with hero props, Adam, walkers, permanent blood, the HUD mock-up
 * and the System window, in day or night lighting per ART_BIBLE.md.
 * Open with ?scene=lookdev (add &night=1 for night). Press N to toggle day/night.
 */
export class LookDevScene extends Phaser.Scene {
  private night = false;
  private nightLayer?: Phaser.GameObjects.RenderTexture;
  private vignette?: Phaser.FX.Vignette;

  constructor() {
    super('LookDev');
  }

  create(): void {
    this.night = session().options.night;
    this.buildGround();
    this.buildProps();
    this.buildBlood();
    this.buildActors();
    this.buildNight();
    this.buildHud();

    // Gauntlet lookdev 02: gameplay framing is 2× (320×180 world view), centred on the action.
    this.cameras.main.setZoom(2).centerOn(330, 212);
    this.vignette = this.cameras.main.postFX.addVignette(0.5, 0.5, 0.88, 0.35);
    // HUD on its own camera: unaffected by world post-FX and camera shake.
    this.cameras.main.ignore([...this.hudObjects]);
    const ui = this.cameras.add(0, 0, GAME_WIDTH, GAME_HEIGHT);
    ui.ignore(this.children.list.filter((o) => !this.hudObjects.has(o)));
    this.applyLighting();
    this.input.keyboard?.on('keydown-N', () => {
      this.night = !this.night;
      this.applyLighting();
    });
    this.registry.set('ready', true);
  }

  // --- world ------------------------------------------------------------------

  private buildGround(): void {
    const cols = Math.ceil(GAME_WIDTH / 16);
    const rows = Math.ceil(GAME_HEIGHT / 16);
    const rng = session().rng.fork('lookdev-ground');
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let frame = rng.int(0, 3); // dust
        if (y >= 10 && y <= 11)
          frame = 4 + rng.int(0, 1); // asphalt ring road
        else if (y >= 15 && x <= 11)
          frame = 6 + rng.int(0, 1); // field rows
        else if (y >= 18 && x >= 30) frame = 8 + rng.int(0, 1); // grass patch
        this.add
          .image(x * 16, y * 16, 'ground', frame)
          .setOrigin(0)
          .setDepth(-1000);
      }
    }
    this.buildGroundDetail(cols, rows);
  }

  /** Gauntlet lookdev 01: fill the ground with paving, kerbs, ruts, tufts, weeds, stones, cracks, litter. */
  private buildGroundDetail(cols: number, rows: number): void {
    const rng = session().rng.fork('lookdev-detail');
    const put = (frame: number, x: number, y: number, depth = -900) =>
      this.add.image(x, y, 'detail', frame).setOrigin(0).setDepth(depth);
    for (let x = 0; x < 32; x++) put(10, x * 16, 9 * 16); // paving in front of the houses
    for (let x = 0; x < cols; x++) {
      put(11, x * 16, 9 * 16, -890); // kerb above the road
      put(11, x * 16, 12 * 16 - 12, -890).setFlipY(true); // kerb below the road
    }
    for (let x = 13; x < 40; x++) put(9, x * 16, 14 * 16); // tyre ruts of a dirt track
    const occupied = (tx: number, ty: number) => (ty >= 8 && ty <= 12) || (ty >= 15 && tx <= 11) || ty === 14;
    for (let i = 0; i < 150; i++) {
      const tx = rng.int(0, cols - 1);
      const ty = rng.int(0, rows - 1);
      if (occupied(tx, ty)) continue;
      const roll = rng.next();
      const frame =
        roll < 0.35
          ? rng.int(0, 2)
          : roll < 0.5
            ? rng.int(3, 4)
            : roll < 0.68
              ? rng.int(5, 6)
              : roll < 0.85
                ? rng.int(7, 8)
                : roll < 0.93
                  ? 13
                  : 12;
      put(frame, tx * 16 + rng.int(-4, 4), ty * 16 + rng.int(-4, 4), frame === 13 ? ty * 16 + 14 : -900);
    }
  }

  /** Soft contact shadow under a grounded object (ART_BIBLE outline colour, low alpha). */
  private shadow(x: number, y: number, w: number): void {
    this.add.ellipse(x, y - 1, Math.round(w), Math.max(4, Math.round(w / 4)), 0x140812, 0.32).setDepth(-400);
  }

  /** y-sorted prop: origin at bottom-centre, depth = y. */
  private prop(key: string, x: number, y: number, frame?: number): Phaser.GameObjects.Image {
    const img = this.add.image(x, y, key, frame).setOrigin(0.5, 1).setDepth(y);
    if (key !== 'fence' && key !== 'fence_side') this.shadow(x, y, img.width * 0.9);
    return img;
  }

  /** Gauntlet lookdev 03: a moshav street — houses and yards on both sides of the road frame the fight. */
  private buildProps(): void {
    // north side of the road
    this.prop('house', 205, 150, 0);
    this.prop('house', 280, 150, 1);
    this.prop('water_tower', 345, 146);
    this.prop('house', 410, 150, 2);
    this.prop('greenhouse', 490, 150);
    this.prop('gas_tank', 244, 148);
    this.prop('crate', 318, 150);
    for (let x = 8; x < GAME_WIDTH; x += 16) {
      if (x > 236 && x < 258) continue; // gate gap
      this.prop('fence', x, 158);
    }
    // south side: a yard between two houses
    this.prop('house', 200, 318, 1);
    this.prop('house', 470, 318, 0);
    for (let x = 240; x < 430; x += 16) this.prop('fence', x, 300);
    for (let y = 212; y < 300; y += 16) {
      this.prop('fence_side', 236, y);
      this.prop('fence_side', 436, y);
    }
    this.prop('laundry_line', 280, 236);
    this.prop('crate', 420, 228);
    this.prop('crate', 412, 244);
    this.prop('gas_tank', 250, 290);
    for (const [x, y] of [
      [300, 296],
      [324, 296],
      [348, 296],
      [372, 296],
      [396, 296],
    ] as const) {
      this.prop('citrus_tree', x, y);
    }
    for (const x of [180, 330, 480]) this.prop('lamp_post', x, 196);
  }

  /** Permanent blood: stamped into one render texture under the actors (ART_BIBLE signature technique). */
  private buildBlood(): void {
    const rt = this.add.renderTexture(0, 0, GAME_WIDTH, GAME_HEIGHT).setOrigin(0).setDepth(-500);
    const rng = session().rng.fork('lookdev-blood');
    const stamps: [number, number][] = [
      [352, 232],
      [372, 244],
      [300, 214],
      [410, 262],
      [455, 224],
      [470, 232],
      [250, 250],
    ];
    for (const [x, y] of stamps) {
      rt.drawFrame('blood', rng.int(0, 3), x - 12, y - 12);
    }
    // a drag trail toward the road
    for (let i = 0; i < 6; i++) rt.drawFrame('blood', rng.int(0, 3), 470 + i * 14, 232 - i * 6);
  }

  private buildActors(): void {
    const adam = this.add.sprite(330, 248, 'adam_idle', 0).setOrigin(0.5, 1).setDepth(248);
    this.shadow(330, 248, 12);
    this.anims.create({
      key: 'adam-idle',
      frames: this.anims.generateFrameNumbers('adam_idle', { start: 0, end: 1 }),
      frameRate: 2,
      repeat: -1,
    });
    adam.play('adam-idle');

    this.anims.create({
      key: 'walker-shamble',
      frames: this.anims.generateFrameNumbers('walker', { start: 0, end: 1 }),
      frameRate: 3,
      repeat: -1,
    });
    for (const [x, y, delay] of [
      [392, 236, 0],
      [420, 270, 150],
      [372, 300, 300],
      [520, 214, 100],
      [560, 250, 250],
    ] as const) {
      const w = this.add.sprite(x, y, 'walker', 0).setOrigin(0.5, 1).setDepth(y);
      this.shadow(x, y, 12);
      this.time.delayedCall(delay, () => w.play('walker-shamble'));
      this.tweens.add({ targets: w, x: x - 6, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }

    // one walker caught mid-hit: white flash + knockback pose (hit juice reference)
    const hit = this.add.sprite(350, 262, 'walker', 1).setOrigin(0.5, 1).setDepth(262).setTintFill(0xffffff);
    this.time.addEvent({
      delay: 900,
      loop: true,
      callback: () => {
        hit.setTintFill(0xffffff);
        this.time.delayedCall(70, () => hit.clearTint());
      },
    });
  }

  /** Night: a dark multiply layer with warm lamp pools cut in (ART_BIBLE "lamp pools"). */
  private buildNight(): void {
    const light = this.makeLightTexture();
    const rt = this.add.renderTexture(0, 0, GAME_WIDTH, GAME_HEIGHT).setOrigin(0).setDepth(5000);
    // Night v3 (user: "after — night" not it; liked the Death Road night street):
    // a dim purple-blue ambient where everything stays readable, plus small warm lights.
    rt.fill(0x5a4c86);
    const lights: [number, number, number][] = [
      [180, 176, 0.45],
      [330, 176, 0.45],
      [480, 176, 0.45],
      [205, 128, 0.22], // window glows
      [280, 128, 0.22],
      [410, 128, 0.22],
      [470, 296, 0.22],
      [330, 240, 0.3], // Adam's lantern
    ];
    for (const [x, y, s] of lights) {
      const img = this.make.image({ x, y, key: light, add: false }).setScale(s).setBlendMode(Phaser.BlendModes.ADD);
      rt.draw(img);
    }
    rt.setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.nightLayer = rt;
  }

  /** Stepped (3-ring) warm light stamp: no smooth gradients, per the art bible. */
  private makeLightTexture(): string {
    const key = 'light-pool';
    if (this.textures.exists(key)) return key;
    const size = 160;
    const g = this.make.graphics({}, false);
    const rings: [number, number][] = [
      [80, 0x140c08],
      [56, 0x3a2614],
      [32, 0x8a6430],
    ];
    for (const [r, c] of rings) {
      g.fillStyle(c, 1);
      g.fillCircle(size / 2, size / 2, r);
    }
    g.generateTexture(key, size, size);
    g.destroy();
    return key;
  }

  private applyLighting(): void {
    this.nightLayer?.setVisible(this.night);
    if (this.vignette) this.vignette.strength = this.night ? 0.6 : 0.35;
    this.hudTime?.setText(t('hud.dayTime', { day: 1, time: this.night ? '22:40' : '17:20' }));
  }

  // --- HUD mock-up ------------------------------------------------------------

  private hudTime?: Phaser.GameObjects.Text;
  private hudObjects = new Set<Phaser.GameObjects.GameObject>();

  private buildHud(): void {
    const D = 10_000;
    const before = new Set(this.children.list);
    const rtl = isRtl();
    const right = GAME_WIDTH - 10;
    const edge = rtl ? right : 10;

    // top-right (RTL start): day + clock and the three bars
    this.hudTime = makeText(this, edge, 8, '', { color: '#ffd54f' }).setDepth(D);
    const bars: [number, number][] = [
      [0xc0182c, 0.72], // HP
      [0xd9bb85, 0.55], // stamina
      [0x4fc3f7, 0.4], // System Energy
    ];
    bars.forEach(([color, v], i) => {
      const y = 30 + i * 8;
      const w = 90;
      const x0 = rtl ? right - w : 10;
      this.add.rectangle(x0, y, w, 5, 0x140812).setOrigin(0).setDepth(D);
      const fillW = Math.round((w - 2) * v);
      this.add
        .rectangle(rtl ? x0 + w - 1 - fillW : x0 + 1, y + 1, fillW, 3, color)
        .setOrigin(0)
        .setDepth(D);
    });

    // System notification (cyan, reserved for the System)
    const boxW = 300;
    const bx = GAME_WIDTH / 2 - boxW / 2;
    this.add.rectangle(bx, 8, boxW, 44, 0x0b2a4a, 0.9).setOrigin(0).setStrokeStyle(1, 0x4fc3f7).setDepth(D);
    this.add
      .rectangle(bx + 1, 9, boxW - 2, 1, 0xb3e5fc)
      .setOrigin(0)
      .setDepth(D);
    makeText(this, bx + boxW - 8, 12, t('system.title'), { color: '#4fc3f7' }).setDepth(D);
    makeText(this, bx + boxW - 8, 30, t('lookdev.daily'), { color: '#e8e8e8' }).setDepth(D);

    // ability cooldowns, bottom-left, keys Q E R F with radial sweeps
    const keys = ['Q', 'E', 'R', 'F'];
    const cooldown = [0, 0.65, 0.3, 1];
    keys.forEach((k, i) => {
      const x = 12 + i * 30;
      const y = GAME_HEIGHT - 36;
      this.add.rectangle(x, y, 26, 26, 0x0b2a4a, 0.9).setOrigin(0).setStrokeStyle(1, 0x4fc3f7).setDepth(D);
      const cd = cooldown[i] ?? 0;
      if (cd > 0) {
        const g = this.add.graphics().setDepth(D + 1);
        g.fillStyle(0x000000, 0.6);
        g.slice(x + 13, y + 13, 12, Phaser.Math.DegToRad(-90), Phaser.Math.DegToRad(-90 + 360 * cd), false);
        g.fillPath();
      }
      this.add
        .text(x + 13, y + 13, k, { fontFamily: 'Unifont', fontSize: '16px', color: cd === 1 ? '#5c6370' : '#e8e8e8' })
        .setOrigin(0.5)
        .setDepth(D + 2);
    });

    makeText(this, GAME_WIDTH / 2, GAME_HEIGHT - 18, t('lookdev.hint'), { color: '#8a93a6', align: 'center' }).setDepth(
      D,
    );
    for (const o of this.children.list) if (!before.has(o)) this.hudObjects.add(o);
  }
}
