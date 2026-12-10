import { expect, test } from '@playwright/test';

test.describe('S0 smoke', () => {
  test('boots, renders Hebrew test scene and exposes debug API', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

    await page.goto('/?debug=1&seed=12345');
    await page.waitForFunction(() => window.__tlc?.ready() === true);

    await expect(page.locator('#game canvas').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.dir)).toBe('rtl');
    expect(await page.evaluate(() => window.__tlc!.locale())).toBe('he');
    expect(await page.evaluate(() => document.fonts.check('16px Unifont', 'אבג'))).toBe(true);
    expect(errors).toEqual([]);

    await page.screenshot({ path: 'test-results/s0-test-scene.png' });
  });

  test('seed is reproducible across reloads', async ({ page }) => {
    await page.goto('/?debug=1&seed=777');
    await page.waitForFunction(() => window.__tlc?.ready() === true);
    const first = await page.evaluate(() => window.__tlc!.rngSample('qa', 8));
    await page.reload();
    await page.waitForFunction(() => window.__tlc?.ready() === true);
    const second = await page.evaluate(() => window.__tlc!.rngSample('qa', 8));
    expect(second).toEqual(first);
    expect(await page.evaluate(() => window.__tlc!.seed())).toBe(777);
  });

  test('clock can be paused, sped up and jumped', async ({ page }) => {
    await page.goto('/?debug=1&seed=1&day=1&hour=18');
    await page.waitForFunction(() => window.__tlc?.ready() === true);

    await page.evaluate(() => window.__tlc!.pause());
    const paused = await page.evaluate(() => window.__tlc!.time());
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.__tlc!.time().minute)).toBe(paused.minute);
    expect(paused.paused).toBe(true);

    await page.evaluate(() => window.__tlc!.jumpTo({ day: 3, hour: 6, minute: 0 }));
    expect(await page.evaluate(() => window.__tlc!.time())).toMatchObject({ day: 3, hour: 6, minute: 0 });

    await page.evaluate(() => {
      window.__tlc!.resume();
      window.__tlc!.setSpeed(60);
    });
    await page.waitForTimeout(1500); // ≥ 1.5 s × 60 = 90 s real-equivalent ≈ 45 game minutes
    const t = await page.evaluate(() => window.__tlc!.time());
    expect(t.hour * 60 + t.minute).toBeGreaterThan(6 * 60 + 20);
  });

  test('debug panel toggles with Backquote and drives the clock', async ({ page }) => {
    await page.goto('/?debug=1&seed=1');
    await page.waitForFunction(() => window.__tlc?.ready() === true);
    const panel = page.getByTestId('debug-panel');
    await expect(panel).toBeHidden();
    await page.keyboard.press('Backquote');
    await expect(panel).toBeVisible();

    await page.getByTestId('dbg-pause').click();
    expect(await page.evaluate(() => window.__tlc!.time().paused)).toBe(true);
    await page.getByTestId('dbg-day').fill('5');
    await page.getByTestId('dbg-hour').fill('22');
    await page.getByTestId('dbg-jump').click();
    expect(await page.evaluate(() => window.__tlc!.time())).toMatchObject({ day: 5, hour: 22 });
    await expect(page.getByTestId('dbg-time')).toContainText('Day 5 22:00');
  });

  test('debug API is absent in a normal production run', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#game canvas').first()).toBeVisible();
    expect(await page.evaluate(() => typeof window.__tlc)).toBe('undefined');
    await page.keyboard.press('Backquote');
    await expect(page.getByTestId('debug-panel')).toHaveCount(0);
    await page.screenshot({ path: 'test-results/s0-production-scene.png' });
  });
});

test.describe('combat gym', () => {
  test('boots and exposes the QA hooks; a roll through a lunge on an i-frame tick is blocked', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/?debug=1&scene=combat_gym&seed=5');
    await page.waitForFunction(() => window.__tlc?.ready() === true && !!window.__tlc?.gym);
    const res = await page.evaluate(() => {
      const g = window.__tlc!.gym! as unknown as Record<string, (...a: unknown[]) => unknown>;
      g.pause!();
      g.reset!(5);
      g.placeAdam!(300, 200);
      const id = g.spawnWalker!(330, 200) as number;
      g.step!(1, { pressed: ['Space'], held: ['KeyD'] });
      g.step!(3, { held: ['KeyD'] }); // roll tick 3 has run → i-frames
      const blocked = g.forceContact!(id);
      return { blocked, snap: g.snapshot!() as { adam: { phase: string } } };
    });
    expect(res.blocked).toBe('iframeBlock');
    expect(res.snap.adam.phase).toBe('roll');
    expect(errors).toEqual([]);
  });
});

test.describe('survival gym', () => {
  test('inventory blocks world shortcuts and keeps its buttons (M05-05, M05-06)', async ({ page }) => {
    await page.goto('/?debug=1&scene=survival_gym&seed=2026');
    await page.waitForFunction(() => window.__tlc?.ready() === true && !!window.__tlc?.gym);
    const g = () => window.__tlc!.gym! as unknown as Record<string, (...a: unknown[]) => unknown>;
    await page.evaluate(() => {
      const gym = window.__tlc!.gym! as unknown as Record<string, (...a: unknown[]) => unknown>;
      gym.giveItem!('water', 2);
      gym.openInventory!();
    });
    void g;
    const before = await page.evaluate(
      () => (window.__tlc!.gym! as unknown as { snapshot: () => { walkers: unknown[] } }).snapshot().walkers.length,
    );
    await page.keyboard.press('Digit5');
    await page.keyboard.press('KeyR');
    for (const k of ['Digit6', 'Digit7', 'Digit8']) await page.keyboard.press(k);
    expect(
      await page.evaluate(
        () => (window.__tlc!.gym! as unknown as { survival: () => { needsScale: number } }).survival().needsScale,
      ),
    ).toBe(1);
    const after = await page.evaluate(
      () => (window.__tlc!.gym! as unknown as { snapshot: () => { walkers: unknown[] } }).snapshot().walkers.length,
    );
    expect(after).toBe(before);
    await expect(page.getByTestId('inventory-panel')).toBeVisible();
    const btn = page.locator('#inventory-panel button[data-slot="0"]');
    await btn.focus();
    const handle = await btn.elementHandle();
    await page.waitForTimeout(300);
    expect(await handle!.evaluate((el) => el.isConnected && document.activeElement === el)).toBe(true);
  });
});
