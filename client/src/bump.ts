/** Duck pairs as round bodies that bump and drift apart. */
export interface Body {
  x: number; y: number; heading: number; speed: number; sway: number; held: boolean; fresh: boolean;
  /** Drift left over from the last bump. */
  vx: number; vy: number;
  /** Where to turn after a bump, and for how many more seconds. */
  turn: number; turning: number;
}

const TAU = Math.PI * 2;
export const turnTo = (from: number, to: number, most: number) => {
  const d = ((((to - from) % TAU) + TAU * 1.5) % TAU) - Math.PI;
  return from + Math.max(-most, Math.min(most, d));
};

/** The art reaches further forward (heads) than back, so its middle is a little ahead of the turning point. */
const LEAD = 0.1;
/** How close two middles may get, as a share of the pair's radius. Around this size, only feet and tails can touch. */
export const TOUCH = 1.42;

/** Moves overlapping pairs apart, a few passes at a time so a push travels through a crowd. Pairs being looked at, and one just setting out, stay put. */
export function separate(list: Body[], r: number, passes = 4, bounce = true) {
  const reach = r * TOUCH;
  for (let pass = 0; pass < passes; pass++) {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i]!, b = list[j]!;
      let nx = b.x + Math.cos(b.heading) * r * LEAD - a.x - Math.cos(a.heading) * r * LEAD;
      let ny = b.y + Math.sin(b.heading) * r * LEAD - a.y - Math.sin(a.heading) * r * LEAD;
      let gap = Math.hypot(nx, ny);
      if (gap >= reach) continue;
      if (gap < 0.01) { nx = 1; ny = 0; gap = 1; }
      nx /= gap; ny /= gap;
      const firmA = a.held || a.fresh, firmB = b.held || b.fresh;
      const shareA = firmA === firmB ? 0.5 : firmA ? 0 : 1;
      // While swimming, ease apart over a few frames instead of snapping.
      const apart = bounce ? Math.min(reach - gap, r * 0.025) : reach - gap;
      a.x -= nx * apart * shareA; a.y -= ny * apart * shareA;
      b.x += nx * apart * (1 - shareA); b.y += ny * apart * (1 - shareA);
      if (!bounce || pass) continue;
      const av = velocity(a), bv = velocity(b);
      const closing = (av.x - bv.x) * nx + (av.y - bv.y) * ny;
      if (closing <= 2) continue;
      // Equal weights: each takes on the other's speed along the line between them, plus a little shove.
      const kick = closing + 14;
      if (!firmA) knock(a, -nx * kick * (firmB ? 1.4 : 1), -ny * kick * (firmB ? 1.4 : 1), av);
      if (!firmB) knock(b, nx * kick * (firmA ? 1.4 : 1), ny * kick * (firmA ? 1.4 : 1), bv);
    }
  }
}
const velocity = (b: Body) => (b.held ? { x: 0, y: 0 } : { x: Math.cos(b.heading) * b.speed + b.vx, y: Math.sin(b.heading) * b.speed + b.vy });
function knock(b: Body, x: number, y: number, v: { x: number; y: number }) {
  b.vx += x; b.vy += y;
  const size = Math.hypot(b.vx, b.vy);
  if (size > 90) { b.vx *= 90 / size; b.vy *= 90 / size; }
  b.turn = Math.atan2(v.y + y, v.x + x);
  b.turning = 1.1;
}
/** Carries a pair along its drift and turns it the way it was knocked. */
export function drift(b: Body, dt: number) {
  b.x += b.vx * dt; b.y += b.vy * dt;
  const fade = Math.exp(-2.2 * dt);
  b.vx *= fade; b.vy *= fade;
  if (b.turning > 0) { b.turning -= dt; b.heading = turnTo(b.heading, b.turn, 1.5 * dt); }
}
