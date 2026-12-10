import Phaser from 'phaser';
import { FONT_FAMILY, FONT_SIZE } from '../core/config';
import { isRtl } from '../i18n';

export interface TextOptions {
  size?: number; // multiples of 16 keep the pixel font crisp
  color?: string;
  align?: 'start' | 'center';
  wrapWidth?: number;
}

/**
 * Create game text in the pixel font, laid out for the current locale.
 * In Hebrew, text is RTL and "start" alignment anchors at the right edge (x is the right edge).
 */
export function makeText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  content: string,
  opts: TextOptions = {},
): Phaser.GameObjects.Text {
  const rtl = isRtl();
  const align = opts.align ?? 'start';
  const style: Phaser.Types.GameObjects.Text.TextStyle = {
    fontFamily: FONT_FAMILY,
    fontSize: `${opts.size ?? FONT_SIZE}px`,
    color: opts.color ?? '#e8e8e8',
    rtl,
    align: align === 'center' ? 'center' : rtl ? 'right' : 'left',
  };
  if (opts.wrapWidth) style.wordWrap = { width: opts.wrapWidth, useAdvancedWrap: true };
  const text = scene.add.text(Math.round(x), Math.round(y), content, style);
  text.setOrigin(align === 'center' ? 0.5 : rtl ? 1 : 0, 0);
  return text;
}
