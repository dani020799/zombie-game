import Phaser from 'phaser';
import systemJson from '../../data/tuning/system.json';
import { GAME_HEIGHT, GAME_WIDTH } from '../../core/config';
import { sfx } from '../../audio/sfx';
import type { CombatEvent, TickInput } from '../../systems/combat/types';
import { SLOTS, STAT_IDS, SystemLayer, type StatId, type SystemData } from '../../systems/system/system';
import { makeText } from '../../ui/text';
import { t, type StringKey } from '../../i18n';
import { SurvivalGymScene } from './SurvivalGymScene';

/**
 * System gym (M06, design D10 "Classic System"): XP, levels, stats, Q/E/R/F abilities, System Energy.
 * ?scene=system_gym. Extra keys: Q/E/R/F abilities, K System window. Search is G, restart is Backspace.
 */
export class SystemGymScene extends SurvivalGymScene {
  system!: SystemLayer;
  private sysPanel: HTMLDivElement | null = null;
  private sysHud!: {
    slots: { box: Phaser.GameObjects.Rectangle; sweep: Phaser.GameObjects.Graphics; label: Phaser.GameObjects.Text }[];
    energy: Phaser.GameObjects.Rectangle;
    xp: Phaser.GameObjects.Rectangle;
    level: Phaser.GameObjects.Text;
    flash: Phaser.GameObjects.Rectangle;
  };
  private fxRing!: Phaser.GameObjects.Graphics;
  private sysSignature = '';

  constructor() {
    super('SystemGym');
  }

  protected override stepSim(input: TickInput): void {
    const wasOpen = this.system.windowOpen;
    this.system.step(input);
    if (this.system.windowOpen && !wasOpen) this.openSystemPanel();
  }

  protected override onReset(): void {
    super.onReset();
    this.system = new SystemLayer(this.survival, structuredClone(systemJson) as SystemData);
    this.closeSystemPanel();
  }

  protected override inputBlocked(): boolean {
    return super.inputBlocked() || this.sysPanel !== null;
  }

  protected override extraKeys(e: KeyboardEvent): void {
    if (e.repeat) return;
    if (e.code === 'KeyK') {
      if (this.invPanel) return; // never stack with the inventory
      if (this.sysPanel) this.closeSystemPanel();
      else {
        this.system.openWindow();
        if (this.system.windowOpen) this.openSystemPanel();
      }
      return;
    }
    if (this.sysPanel) return; // the System window owns input (only K closes)
    super.extraKeys(e);
  }

  protected override openInventory(): void {
    if (this.sysPanel || this.system?.windowOpen) return;
    super.openInventory();
  }

  // --- System window (DOM, RTL) -----------------------------------------------------------

  private openSystemPanel(): void {
    if (this.sysPanel) return;
    const panel = document.createElement('div');
    panel.id = 'system-panel';
    panel.dataset.testid = 'system-panel';
    panel.dir = 'rtl';
    document.body.appendChild(panel);
    this.sysPanel = panel;
    this.sysSignature = '';
    this.renderSystemPanel();
    sfx.draw();
  }

  private closeSystemPanel(): void {
    this.sysPanel?.remove();
    this.sysPanel = null;
    this.system?.closeWindow();
    this.pressedQueue.clear();
  }

  private renderSystemPanel(): void {
    const panel = this.sysPanel;
    if (!panel) return;
    const S = this.system;
    const sig = JSON.stringify([S.level, S.points, S.stats, S.xp]);
    if (sig === this.sysSignature) return;
    this.sysSignature = sig;
    const rows = STAT_IDS.map(
      (id) =>
        `<div class="row"><span class="name">${t(`stat.${id}` as StringKey)}</span><span class="val">${S.stats[id]}</span>` +
        `<span class="desc">${t(`stat.${id}.d` as StringKey)}</span>` +
        `<button data-stat="${id}" ${S.points > 0 ? '' : 'disabled'}>+</button></div>`,
    ).join('');
    panel.innerHTML =
      `<h2>${t('system.window.title', { level: S.level })}</h2>` +
      `<p>${t('system.window.points', { n: S.points })} · ${t('system.window.xp', { xp: Math.floor(S.xp), next: S.xpToNext() })}</p>` +
      rows +
      `<p class="hint">${t('system.window.close')}</p>`;
    panel.querySelectorAll<HTMLButtonElement>('button[data-stat]').forEach((b) =>
      b.addEventListener('click', () => {
        if (S.spendPoint(b.dataset.stat as StatId)) sfx.reload();
        this.renderSystemPanel();
      }),
    );
  }

  // --- HUD --------------------------------------------------------------------------------

  protected override extraHud(): void {
    super.extraHud();
    const before = new Set(this.children.list);
    const D = 10_000;
    const slots = SLOTS.map((k, i) => {
      const x = 12 + i * 30;
      const y = GAME_HEIGHT - 84;
      const box = this.add.rectangle(x, y, 26, 26, 0x0b2a4a, 0.9).setOrigin(0).setStrokeStyle(1, 0x4fc3f7).setDepth(D);
      const sweep = this.add.graphics().setDepth(D + 1);
      const label = this.add
        .text(x + 13, y + 13, k, { fontFamily: 'Unifont', fontSize: '16px', color: '#e8e8e8' })
        .setOrigin(0.5)
        .setDepth(D + 2);
      return { box, sweep, label };
    });
    this.add
      .rectangle(12, GAME_HEIGHT - 54, 116, 5, 0x140812)
      .setOrigin(0)
      .setDepth(D);
    const energy = this.add
      .rectangle(13, GAME_HEIGHT - 53, 114, 3, 0x4fc3f7)
      .setOrigin(0)
      .setDepth(D + 1);
    this.add
      .rectangle(GAME_WIDTH / 2 - 100, GAME_HEIGHT - 6, 200, 4, 0x140812)
      .setOrigin(0)
      .setDepth(D);
    const xp = this.add
      .rectangle(GAME_WIDTH / 2 - 99, GAME_HEIGHT - 5, 0, 2, 0xffd54f)
      .setOrigin(0)
      .setDepth(D + 1);
    const level = makeText(this, GAME_WIDTH - 10, 168, '', { color: '#4fc3f7' })
      .setStroke('#140812', 3)
      .setDepth(D);
    const flash = this.add
      .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x4fc3f7, 0)
      .setOrigin(0)
      .setDepth(D + 5);
    this.sysHud = { slots, energy, xp, level, flash };
    for (const o of this.children.list) if (!before.has(o)) this.uiObjects.add(o);
  }

  protected override react(e: CombatEvent): void {
    super.react(e);
    switch (e.type) {
      case 'levelUp':
        sfx.kill();
        break;
      case 'abilityUsed':
        sfx.draw();
        if (e.id === 'shadowDash') this.dust(this.world.player.pos.x, this.world.player.pos.y, 10);
        break;
      case 'slamImpact':
        sfx.shotgun();
        this.worldCam.shake(180, 0.008);
        this.fx.push({ kind: 'ring', a: { ...this.world.player.pos }, r: 60, t0: this.time.now, dur: 300 });
        break;
      case 'abilityDenied':
        if (e.reason !== 'locked') sfx.denied();
        break;
      case 'crit':
        sfx.hit(1.6);
        break;
      default:
        break;
    }
  }

  protected override renderExtra(): void {
    super.renderExtra();
    const S = this.system;
    if (!S) return;
    if (!this.fxRing) this.fxRing = this.worldAdd(this.add.graphics().setDepth(5150));
    // ability slots
    SLOTS.forEach((k, i) => {
      const a = S.abilities[k];
      const A = S.data.abilities[k];
      const sl = this.sysHud.slots[i]!;
      sl.sweep.clear();
      const x = 12 + i * 30 + 13;
      const y = GAME_HEIGHT - 84 + 13;
      if (!a.unlocked) {
        sl.sweep.fillStyle(0x000000, 0.7).fillRect(x - 13, y - 13, 26, 26);
        sl.label.setColor('#5c6370').setText(k);
      } else {
        sl.label.setColor(a.active > 0 ? '#ffd54f' : S.energy < A.energy ? '#c0182c' : '#e8e8e8').setText(k);
        if (a.cooldown > 0) {
          const total = Math.ceil(A.cooldown * S.cooldownFactor());
          sl.sweep.fillStyle(0x000000, 0.6);
          sl.sweep.slice(x, y, 12, -Math.PI / 2, -Math.PI / 2 + (a.cooldown / total) * Math.PI * 2, false);
          sl.sweep.fillPath();
        }
        if (a.active > 0) sl.sweep.lineStyle(2, 0xffd54f, 1).strokeRect(x - 13, y - 13, 26, 26);
      }
    });
    this.sysHud.energy.width = Math.max(0, 114 * (S.energy / S.data.energy.max));
    this.sysHud.xp.width = Math.max(0, 198 * (S.xp / S.xpToNext()));
    this.sysHud.level.setText(t('hud.level', { level: S.level }) + (S.points > 0 ? ` · +${S.points} (K)` : ''));
    this.sysHud.flash.setFillStyle(0x4fc3f7, S.freezeTicks > 0 ? 0.18 + 0.12 * Math.sin(this.time.now / 60) : 0);
    // Rage / Harvest tint on Adam
    const p = this.world.player;
    if (p.phase !== 'dead' && S.abilities.E.active > 0) this.tintAdam(0xff6b6b);
    else if (p.phase !== 'dead' && S.abilities.R.active > 0) this.tintAdam(0x9fd86b);
    // slam wind-up ring
    this.fxRing.clear();
    if (p.phase === 'slam') {
      const k = p.phaseTick / this.world.tuning.slam.windup;
      this.fxRing.lineStyle(1, 0x4fc3f7, 0.8).strokeCircle(p.pos.x, p.pos.y - 4, 60 * k);
    }
    this.renderSystemPanel();
  }

  private tintAdam(color: number): void {
    // the base render sets tint every frame; only add ours when no hit flash is showing
    const adam = this.children.list.find(
      (o) => o instanceof Phaser.GameObjects.Sprite && o.texture.key === 'adam_idle',
    ) as Phaser.GameObjects.Sprite | undefined;
    if (adam && !adam.isTinted) adam.setTint(color);
  }

  protected override extraHooks(): Record<string, unknown> {
    return {
      ...super.extraHooks(),
      system: () => this.system.snapshot(),
      giveXp: (n: number) => this.system.giveXp(n),
      setStats: (s: Partial<Record<StatId, number>>) => {
        Object.assign(this.system.stats, s);
        this.system.applyStatMods(false);
      },
      spendPoint: (stat: StatId) => this.system.spendPoint(stat),
      setEnergy: (n: number) => {
        this.system.energy = n;
      },
      unlockAll: () => this.system.unlockAll(),
      openSystem: () => {
        this.system.openWindow();
        if (this.system.windowOpen) this.openSystemPanel();
      },
      closeSystem: () => this.closeSystemPanel(),
    };
  }
}
