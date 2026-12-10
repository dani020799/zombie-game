import type { Tuning } from '../systems/combat/types';

/** [label, path, min, max, step] — the "feel" knobs from the M01–M03 specs. */
const KNOBS: [string, string, number, number, number][] = [
  ['walk speed', 'player.walkSpeed', 40, 160, 1],
  ['accel ticks', 'player.accelTicks', 1, 20, 1],
  ['decel ticks', 'player.decelTicks', 1, 20, 1],
  ['roll ticks', 'roll.ticks', 8, 40, 1],
  ['roll distance', 'roll.distance', 20, 120, 1],
  ['iframe start', 'roll.iframeStart', 0, 20, 1],
  ['iframe end', 'roll.iframeEnd', 0, 39, 1],
  ['roll cooldown', 'roll.cooldownTicks', 0, 40, 1],
  ['roll stamina', 'roll.stamina', 0, 50, 1],
  ['light startup', 'attacks.light1.startup', 1, 20, 1],
  ['light recovery', 'attacks.light1.recovery', 1, 30, 1],
  ['light damage', 'attacks.light1.damage', 1, 40, 1],
  ['light hit-stop', 'attacks.light1.hitStop', 0, 12, 1],
  ['light3 knockback', 'attacks.light3.knockback', 0, 300, 5],
  ['heavy startup', 'attacks.heavy.startup', 4, 30, 1],
  ['heavy damage', 'attacks.heavy.damage', 5, 60, 1],
  ['heavy hit-stop', 'attacks.heavy.hitStop', 0, 15, 1],
  ['combo buffer', 'combo.bufferTicks', 0, 40, 1],
  ['walker chase speed', 'walker.chaseSpeed', 10, 120, 1],
  ['walker telegraph', 'walker.telegraphTicks', 5, 60, 1],
  ['walker lunge speed', 'walker.lungeSpeed', 40, 260, 5],
  ['walker damage', 'walker.damage', 1, 50, 1],
  ['walker HP', 'walker.hp', 5, 100, 1],
  ['walker recovery', 'walker.recoveryTicks', 5, 90, 1],
];

function getPath(obj: unknown, path: string): number {
  return path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], obj) as number;
}

function setPath(obj: unknown, path: string, v: number): void {
  const keys = path.split('.');
  const last = keys.pop()!;
  const target = keys.reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], obj) as Record<string, number>;
  target[last] = v;
}

/** Live tuning panel for gyms (Tab). Edits the shared tuning object in place; P saves. */
export function installTuningPanel(tuning: Tuning, onSave: () => void): () => void {
  document.getElementById('tuning-panel')?.remove();
  const panel = document.createElement('div');
  panel.id = 'tuning-panel';
  panel.dataset.testid = 'tuning-panel';
  panel.dir = 'ltr';
  panel.hidden = true;
  const rows = KNOBS.map(
    ([label, path, min, max, step]) =>
      `<label><span>${label}</span><input type="range" data-path="${path}" min="${min}" max="${max}" step="${step}"><output></output></label>`,
  ).join('');
  panel.innerHTML = `<h2>TUNING (Tab) — P save · 1 default · 2 saved</h2>${rows}<button data-act="save">Save (P)</button>`;
  document.body.appendChild(panel);

  const sync = () => {
    panel.querySelectorAll<HTMLInputElement>('input[data-path]').forEach((inp) => {
      const v = getPath(tuning, inp.dataset.path!);
      inp.value = String(v);
      (inp.nextElementSibling as HTMLOutputElement).value = String(v);
    });
  };
  panel.addEventListener('input', (e) => {
    const inp = e.target as HTMLInputElement;
    if (!inp.dataset.path) return;
    const v = Number(inp.value);
    setPath(tuning, inp.dataset.path, v);
    // light2 mirrors light1 so the chain stays consistent
    if (inp.dataset.path.startsWith('attacks.light1.'))
      setPath(tuning, inp.dataset.path.replace('light1', 'light2'), v);
    (inp.nextElementSibling as HTMLOutputElement).value = String(v);
  });
  panel.querySelector('[data-act="save"]')!.addEventListener('click', onSave);
  const onKey = (e: KeyboardEvent) => {
    if (e.code === 'Tab') {
      e.preventDefault();
      panel.hidden = !panel.hidden;
      if (!panel.hidden) sync();
    }
  };
  window.addEventListener('keydown', onKey);
  sync();
  return () => {
    window.removeEventListener('keydown', onKey);
    panel.remove();
  };
}
