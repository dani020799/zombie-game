import Phaser from 'phaser';
import { session } from '../core/session';

/** Sprite sheets: [key, frameWidth, frameHeight]. Single images use the full size. */
const SHEETS: [string, number, number][] = [
  ['adam_idle', 16, 24],
  ['walker', 16, 24],
  ['house', 64, 48],
  ['ground', 16, 16],
  ['blood', 24, 24],
  ['detail', 16, 16],
];
const IMAGES = [
  'water_tower',
  'greenhouse',
  'citrus_tree',
  'lamp_post',
  'fence',
  'crate',
  'gas_tank',
  'laundry_line',
  'fence_side',
  'fridge',
  'cupboard',
  'car',
];

/** Boot: loads shared assets, then starts the requested scene (?scene=lookdev) or the S0 test scene. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    this.load.setPath('assets/sprites/');
    for (const [key, w, h] of SHEETS) this.load.spritesheet(key, `${key}.png`, { frameWidth: w, frameHeight: h });
    for (const key of IMAGES) this.load.image(key, `${key}.png`);
  }

  create(): void {
    this.scene.start(session().options.scene);
  }
}
