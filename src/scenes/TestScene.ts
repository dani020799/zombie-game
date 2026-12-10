import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../core/config';
import { formatClock } from '../core/clock';
import { session } from '../core/session';
import { makeText } from '../ui/text';
import { isRtl, t } from '../i18n';

/**
 * Stage 0 test scene: shows Hebrew RTL text (including mixed numbers and key prompts),
 * the live game clock and seeded RNG output. Replaced by the real World scene in S1.
 */
export class TestScene extends Phaser.Scene {
  private hudText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private marker!: Phaser.GameObjects.Rectangle;

  constructor() {
    super('Test');
  }

  create(): void {
    const s = session();
    const margin = 16;
    const edge = isRtl() ? GAME_WIDTH - margin : margin;

    this.cameras.main.setBackgroundColor('#15171c');

    makeText(this, GAME_WIDTH / 2, 20, t('game.title'), { size: 32, color: '#c8f0ff', align: 'center' });
    makeText(this, GAME_WIDTH / 2, 58, t('game.subtitle'), { color: '#8a93a6', align: 'center' });

    // System-window style frame for the mixed-direction samples.
    const frameY = 90;
    this.add
      .rectangle(GAME_WIDTH / 2, frameY + 66, GAME_WIDTH - 2 * margin + 8, 140, 0x0b2a4a, 0.85)
      .setStrokeStyle(2, 0x4fc3f7);
    makeText(this, edge, frameY, t('system.title'), { color: '#4fc3f7' });
    const samples = ['test.mixed1', 'test.mixed2', 'test.mixed3', 'test.mixed4'] as const;
    samples.forEach((key, i) => makeText(this, edge, frameY + 24 + i * 24, t(key)));

    // Seeded RNG sample: the same seed must always produce the same numbers.
    const sampleRng = s.rng.fork('s0-sample');
    const values = Array.from({ length: 5 }, () => sampleRng.int(0, 99)).join(', ');
    makeText(this, edge, 244, t('test.seed', { seed: s.options.seed, values }), { color: '#b0e57c' });

    // HUD: day counter + clock (always visible in the real game too).
    this.hudText = makeText(this, edge, GAME_HEIGHT - 60, '', { color: '#ffd54f' });
    this.statusText = makeText(this, edge, GAME_HEIGHT - 40, '', { color: '#8a93a6' });
    // The debug shortcut only exists when debug tools are enabled (dev or ?debug=1).
    if (s.options.debug) {
      makeText(this, GAME_WIDTH / 2, GAME_HEIGHT - 20, t('test.hint'), { color: '#5c6370', align: 'center' });
    }

    // A marker that sweeps across the screen with the in-game hour, so clock changes are visible.
    this.marker = this.add.rectangle(0, 280, 6, 6, 0xd32f2f);

    this.registry.set('ready', true);
  }

  update(_time: number, delta: number): void {
    const clock = session().clock;
    clock.tick(delta);
    const now = clock.time;
    this.hudText.setText(t('hud.dayTime', { day: now.day, time: formatClock(now) }));
    const status = [clock.paused ? t('hud.paused') : '', t('hud.speed', { speed: clock.speed })]
      .filter(Boolean)
      .join(' · ');
    this.statusText.setText(status);
    const dayFraction = (now.hour * 60 + now.minute) / (24 * 60);
    this.marker.x = 16 + dayFraction * (GAME_WIDTH - 32);
  }
}
