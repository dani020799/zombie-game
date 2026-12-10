import Phaser from 'phaser';
import itemsJson from '../../data/items.json';
import { GAME_HEIGHT, GAME_WIDTH } from '../../core/config';
import { sfx } from '../../audio/sfx';
import type { CombatEvent, TickInput } from '../../systems/combat/types';
import { SEARCH_KEY, Survival, type ItemsData } from '../../systems/survival/survival';
import { makeText } from '../../ui/text';
import { t, type StringKey } from '../../i18n';
import { CombatGymScene } from './CombatGymScene';

const RARITY_COLOR: Record<string, string> = {
  white: '#e8e8e8',
  green: '#7bd66b',
  blue: '#4fc3f7',
  purple: '#c58af9',
  gold: '#ffd54f',
};
const CONTAINER_SPRITE: Record<string, string> = {
  cupboard: 'cupboard',
  fridge: 'fridge',
  toolbox: 'crate',
  car: 'car',
};

/**
 * Survival gym (M05, design D7 "Light pressure"): a moshav yard with containers, walkers and the needs clock.
 * ?scene=survival_gym. Extra keys: E (hold) search, I inventory (pauses), 6/7/8 needs time ×1/×60/×600.
 */
export class SurvivalGymScene extends CombatGymScene {
  survival!: Survival;
  private needsHud!: {
    hunger: Phaser.GameObjects.Rectangle;
    thirst: Phaser.GameObjects.Rectangle;
    infection: Phaser.GameObjects.Text;
    equipped: Phaser.GameObjects.Text;
    banner: Phaser.GameObjects.Text;
  };
  private prompt!: Phaser.GameObjects.Text;
  private searchGfx!: Phaser.GameObjects.Graphics;
  private containerSprites = new Map<number, Phaser.GameObjects.Image>();
  protected invPanel: HTMLDivElement | null = null;

  constructor(key = 'SurvivalGym') {
    super(key);
  }

  protected override stepSim(input: TickInput): void {
    this.survival.step(input);
  }

  protected override onReset(): void {
    const data = structuredClone(itemsJson) as ItemsData;
    this.survival = new Survival(this.world, data, this.currentSeed); // QA M05-08
    for (const s of this.containerSprites.values()) s.destroy();
    this.containerSprites.clear();
    const S = this.survival;
    const place: [string, number, number][] = [
      ['cupboard', 180, 110],
      ['fridge', 260, 104],
      ['toolbox', 420, 120],
      ['car', 470, 260],
      ['cupboard', 140, 280],
      ['fridge', 360, 290],
    ];
    for (const [type, x, y] of place) S.spawnContainer(type, x, y);
    this.spawnWave(2);
    this.closeInventory();
  }

  protected override extraHud(): void {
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
    const label = (y: number, key: StringKey) =>
      makeText(this, right - 126, y - 5, t(key), { color: '#e8e8e8' })
        .setStroke('#140812', 3)
        .setDepth(10_000);
    const hunger = bar(110, 0xe08a2c);
    const thirst = bar(120, 0x4f9fd8);
    label(110, 'survival.hunger');
    label(124, 'survival.thirst');
    const infection = makeText(this, right, 132, '', { color: '#9fd86b' }).setStroke('#140812', 3).setDepth(10_000);
    const equipped = makeText(this, right, 150, '', { color: '#e8e8e8' }).setStroke('#140812', 3).setDepth(10_000);
    const banner = makeText(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 20, '', {
      size: 32,
      color: '#c0182c',
      align: 'center',
    })
      .setStroke('#140812', 4)
      .setDepth(10_002);
    this.needsHud = { hunger, thirst, infection, equipped, banner };
    for (const o of this.children.list) if (!before.has(o)) this.uiObjects.add(o);
  }

  protected override inputBlocked(): boolean {
    return this.invPanel !== null;
  }

  protected override extraKeys(e: KeyboardEvent): void {
    if (e.repeat) return;
    if (e.code === 'KeyI') {
      if (this.invPanel) this.closeInventory();
      else this.openInventory();
    } else if (this.invPanel) {
      // the open inventory owns input: only I (close) is handled (QA M05-05)
    } else if (e.code === 'Digit6') this.survival.needsScale = 1;
    else if (e.code === 'Digit7') this.survival.needsScale = 60;
    else if (e.code === 'Digit8') this.survival.needsScale = 600;
  }

  protected override extraHooks(): Record<string, unknown> {
    return {
      survival: () => this.survival.snapshot(),
      setNeeds: (h: number, th: number, inf: number) => this.survival.setNeeds(h, th, inf),
      needsScale: (x: number) => {
        this.survival.needsScale = x;
      },
      giveItem: (id: string, qty: number, rarity?: 'white' | 'green' | 'blue' | 'purple' | 'gold') =>
        this.survival.addItem(rarity ? { ...this.survival.makeWeapon(id, rarity) } : { id, qty }),
      useItem: (slot: number) => this.survival.useItem(slot),
      equip: (slot: number) => this.survival.equip(slot),
      spawnContainer: (type: string, x: number, y: number) => this.survival.spawnContainer(type, x, y),
      clearContainers: () => {
        this.survival.containers = [];
      },
      openInventory: () => this.openInventory(),
      closeInventory: () => this.closeInventory(),
      searchHold: (n: number) => {
        for (let i = 0; i < n; i++) {
          this.stepSim({
            held: new Set([SEARCH_KEY]),
            pressed: new Set(),
            aim: { x: this.world.player.pos.x + 10, y: this.world.player.pos.y },
          });
        }
        return this.survival.snapshot();
      },
    };
  }

  protected override react(e: CombatEvent): void {
    super.react(e);
    switch (e.type) {
      case 'searchDone':
        sfx.reload();
        break;
      case 'itemUsed':
      case 'equip':
        sfx.draw();
        break;
      case 'weaponBroke':
        sfx.kill();
        break;
      case 'infected':
        sfx.groan();
        break;
      default:
        break;
    }
  }

  // --- inventory (DOM, RTL Hebrew) ----------------------------------------------------

  protected openInventory(): void {
    if (this.invPanel) return;
    this.survival.paused = true;
    const panel = document.createElement('div');
    panel.id = 'inventory-panel';
    panel.dataset.testid = 'inventory-panel';
    panel.dir = 'rtl';
    document.body.appendChild(panel);
    this.invPanel = panel;
    this.invSignature = '';
    this.renderInventory(true);
  }

  protected closeInventory(): void {
    this.invPanel?.remove();
    this.invPanel = null;
    if (this.survival) this.survival.paused = false;
    this.pressedQueue.clear(); // no replay of keys/clicks from the menu
  }

  private invSignature = '';

  private renderInventory(force = false): void {
    const panel = this.invPanel;
    if (!panel) return;
    const S = this.survival;
    // keep existing DOM nodes (and focus) unless the contents changed (QA M05-06)
    const sig = JSON.stringify(S.slots);
    if (!force && sig === this.invSignature) return;
    this.invSignature = sig;
    const cells = S.slots
      .map((s, i) => {
        if (!s) return `<button class="slot empty" data-slot="${i}" disabled>${t('survival.empty')}</button>`;
        const name = t(`item.${s.id}` as StringKey);
        const color = RARITY_COLOR[s.rarity ?? 'white'];
        const extra = s.durability !== undefined ? ` · ${s.durability}` : s.qty > 1 ? ` ×${s.qty}` : '';
        return `<button class="slot" data-slot="${i}" style="color:${color}">${name}${extra}</button>`;
      })
      .join('');
    panel.innerHTML = `<h2>${t('survival.inventory')}</h2><div class="grid">${cells}</div>`;
    panel.querySelectorAll<HTMLButtonElement>('button[data-slot]').forEach((b) =>
      b.addEventListener('click', () => {
        S.useItem(Number(b.dataset.slot));
        this.renderInventory();
      }),
    );
  }

  // --- render -----------------------------------------------------------------------

  protected override renderExtra(): void {
    const S = this.survival;
    const p = this.world.player;
    if (!this.searchGfx) {
      this.searchGfx = this.worldAdd(this.add.graphics().setDepth(5200));
      this.prompt = this.worldAdd(
        makeText(this, 0, 0, t('survival.search'), { size: 16, color: '#ffd54f', align: 'center' })
          .setStroke('#140812', 3)
          .setDepth(5300)
          .setScale(0.5),
      );
    }
    for (const c of S.containers) {
      let img = this.containerSprites.get(c.id);
      if (!img) {
        img = this.worldAdd(
          this.add.image(c.pos.x, c.pos.y + 6, CONTAINER_SPRITE[c.type] ?? 'crate').setOrigin(0.5, 1),
        );
        img.setDepth(c.pos.y + 6);
        this.containerSprites.set(c.id, img);
      }
      img.setAlpha(c.remaining.length === 0 && c.rolled ? 0.55 : 1);
    }
    // prompt and progress ring on the nearest searchable container
    const near = p.phase !== 'dead' ? S.nearestContainer() : null;
    this.searchGfx.clear();
    if (near && !(near.rolled && near.remaining.length === 0)) {
      this.prompt.setVisible(true).setPosition(near.pos.x, near.pos.y - 30);
      this.prompt.setText(S.search ? t('survival.searching') : t('survival.search'));
      if (S.search) {
        const k = S.search.progress / S.data.survival.searchTicks;
        this.searchGfx.lineStyle(2, 0xffd54f, 1).beginPath();
        this.searchGfx.arc(near.pos.x, near.pos.y - 18, 6, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
        this.searchGfx.strokePath();
      }
    } else this.prompt.setVisible(false);

    // HUD
    this.needsHud.hunger.width = Math.max(0, 118 * (S.hunger / 100));
    this.needsHud.thirst.width = Math.max(0, 118 * (S.thirst / 100));
    this.needsHud.hunger.setFillStyle(S.hunger < 30 ? 0xc0182c : 0xe08a2c);
    this.needsHud.thirst.setFillStyle(S.thirst < 30 ? 0xc0182c : 0x4f9fd8);
    this.needsHud.infection.setText(t('survival.infection', { n: Math.floor(S.infection) }));
    this.needsHud.infection.setColor(S.infection >= 50 ? '#c0182c' : '#9fd86b');
    const e = S.equipped;
    this.needsHud.equipped.setText(
      e
        ? t('survival.equipped', {
            item: t(`item.${e.id}` as StringKey),
            rarity: t(`rarity.${e.rarity ?? 'white'}` as StringKey),
            d: e.durability ?? 0,
          })
        : t('survival.fists'),
    );
    this.needsHud.equipped.setColor(e ? RARITY_COLOR[e.rarity ?? 'white']! : '#8a93a6');
    const dead = this.world.events.findLast((x) => x.type === 'playerDead');
    this.needsHud.banner.setText(
      p.phase === 'dead' && dead && dead.type === 'playerDead' ? t(`survival.dead.${dead.cause}` as StringKey) : '',
    );
    if (this.invPanel) this.renderInventory();
  }
}
