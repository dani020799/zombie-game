import type { Rect, Vec } from './types';

/** Distance along a unit ray to the first intersection with a circle, or null. Origin inside → 0. */
export function rayCircle(o: Vec, d: Vec, c: Vec, r: number): number | null {
  const fx = o.x - c.x;
  const fy = o.y - c.y;
  const b = fx * d.x + fy * d.y;
  const cc = fx * fx + fy * fy - r * r;
  if (cc <= 0) return 0;
  const disc = b * b - cc;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t >= 0 ? t : null;
}

/** Distance along a unit ray to entering an axis-aligned rect (slab method), or null. Origin inside → 0. */
export function rayRect(o: Vec, d: Vec, r: Rect): number | null {
  let tmin = -Infinity;
  let tmax = Infinity;
  for (const [oa, da, lo, hi] of [
    [o.x, d.x, r.x, r.x + r.w],
    [o.y, d.y, r.y, r.y + r.h],
  ] as const) {
    if (Math.abs(da) < 1e-12) {
      if (oa < lo || oa > hi) return null;
    } else {
      const t1 = (lo - oa) / da;
      const t2 = (hi - oa) / da;
      tmin = Math.max(tmin, Math.min(t1, t2));
      tmax = Math.min(tmax, Math.max(t1, t2));
    }
  }
  if (tmax < Math.max(tmin, 0)) return null;
  return Math.max(tmin, 0);
}

/** Distance along a unit ray from inside a rect to its boundary. */
export function rayRectExit(o: Vec, d: Vec, r: Rect): number {
  let t = Infinity;
  if (d.x > 1e-12) t = Math.min(t, (r.x + r.w - o.x) / d.x);
  if (d.x < -1e-12) t = Math.min(t, (r.x - o.x) / d.x);
  if (d.y > 1e-12) t = Math.min(t, (r.y + r.h - o.y) / d.y);
  if (d.y < -1e-12) t = Math.min(t, (r.y - o.y) / d.y);
  return Math.max(0, t);
}
