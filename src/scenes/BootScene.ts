import Phaser from 'phaser';

/** Boot: loads shared assets, then starts the S0 test scene. The pixel font is loaded before the game starts (main.ts). */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    this.scene.start('Test');
  }
}
