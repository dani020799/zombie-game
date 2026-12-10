import { TIME } from '../core/config';
import { formatClock } from '../core/clock';
import type { Session } from '../core/session';

/**
 * Dev/QA debug panel (DOM, not Phaser) so Playwright can drive it with stable selectors.
 * Toggle with the Backquote key (physical key, works on Hebrew layouts too).
 * Enabled in dev builds or with ?debug=1.
 */
export function installDebugOverlay(s: Session): void {
  const panel = document.createElement('div');
  panel.id = 'debug-panel';
  panel.dataset.testid = 'debug-panel';
  panel.dir = 'ltr';
  panel.hidden = true;
  panel.innerHTML = `
    <h2>DEBUG</h2>
    <div class="row"><span data-testid="dbg-time"></span></div>
    <div class="row">
      <button data-testid="dbg-pause">Pause</button>
      ${TIME.debugSpeeds.map((x) => `<button data-testid="dbg-speed-${x}" data-speed="${x}">×${x}</button>`).join('')}
    </div>
    <div class="row">
      Day <input data-testid="dbg-day" type="number" min="1" value="1">
      Hour <input data-testid="dbg-hour" type="number" min="0" max="23" value="18">
      <button data-testid="dbg-jump">Jump</button>
    </div>
    <div class="row">
      Seed <input data-testid="dbg-seed" type="text" value="${s.options.seed}">
      <button data-testid="dbg-seed-apply">Apply (reload)</button>
    </div>
  `;
  document.body.appendChild(panel);

  const q = <T extends HTMLElement>(id: string) => panel.querySelector<T>(`[data-testid="${id}"]`)!;
  const timeEl = q<HTMLSpanElement>('dbg-time');
  const pauseBtn = q<HTMLButtonElement>('dbg-pause');

  pauseBtn.addEventListener('click', () => {
    if (s.clock.isPausedBy('debug')) s.clock.resume('debug');
    else s.clock.pause('debug');
  });
  panel
    .querySelectorAll<HTMLButtonElement>('[data-speed]')
    .forEach((b) => b.addEventListener('click', () => s.clock.setSpeed(Number(b.dataset.speed))));
  q<HTMLButtonElement>('dbg-jump').addEventListener('click', () => {
    s.clock.jumpTo({
      day: Number(q<HTMLInputElement>('dbg-day').value),
      hour: Number(q<HTMLInputElement>('dbg-hour').value),
      minute: 0,
    });
  });
  q<HTMLButtonElement>('dbg-seed-apply').addEventListener('click', () => {
    const url = new URL(window.location.href);
    url.searchParams.set('seed', q<HTMLInputElement>('dbg-seed').value);
    window.location.href = url.toString();
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Backquote') {
      panel.hidden = !panel.hidden;
      e.preventDefault();
    }
  });

  const refresh = () => {
    const now = s.clock.time;
    timeEl.textContent = `Day ${now.day} ${formatClock(now)} | ${s.clock.paused ? 'PAUSED' : 'running'} | ×${s.clock.speed} | seed ${s.options.seed}`;
    pauseBtn.textContent = s.clock.isPausedBy('debug') ? 'Resume' : 'Pause';
    requestAnimationFrame(refresh);
  };
  refresh();
}
