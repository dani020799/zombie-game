import Phaser from 'phaser';
import './style.css';
import { FONT_FAMILY, FONT_SIZE, GAME_HEIGHT, GAME_WIDTH } from './core/config';
import { readLaunchOptions, startSession } from './core/session';
import { BootScene } from './scenes/BootScene';
import { TestScene } from './scenes/TestScene';
import { LookDevScene } from './scenes/LookDevScene';
import { CombatGymScene } from './scenes/gyms/CombatGymScene';
import { SurvivalGymScene } from './scenes/gyms/SurvivalGymScene';
import { SystemGymScene } from './scenes/gyms/SystemGymScene';
import { installDebugOverlay } from './debug/overlay';
import { installDebugApi } from './debug/api';
import { isRtl } from './i18n';

async function main(): Promise<void> {
  const options = readLaunchOptions(window.location.search, import.meta.env.DEV);
  const s = startSession(options);
  document.documentElement.lang = options.locale;
  document.documentElement.dir = isRtl() ? 'rtl' : 'ltr';

  // Make sure the pixel font is ready before Phaser rasterises any text.
  await document.fonts.load(`${FONT_SIZE}px ${FONT_FAMILY}`, 'אבג ABC 123');

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    pixelArt: true,
    backgroundColor: '#000000',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [BootScene, TestScene, LookDevScene, CombatGymScene, SurvivalGymScene, SystemGymScene],
  });

  if (options.debug) {
    installDebugApi(s, () => game.registry.get('ready') === true);
    installDebugOverlay(s);
  }
}

void main();
