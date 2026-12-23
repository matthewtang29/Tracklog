import { describe, expect, it } from "vitest";
import { drift, separate, TOUCH, type Body } from "../client/src/bump.ts";

const duck = (x: number, y: number, heading = 0, more: Partial<Body> = {}): Body =>
  ({ x, y, heading, speed: 20, sway: 0, held: false, fresh: false, vx: 0, vy: 0, turn: 0, turning: 0, ...more });

describe("ducks bumping", () => {
  it("two pairs swimming at each other bounce and go their own ways", () => {
    const a = duck(0, 0, 0), b = duck(300, 5, Math.PI);
    let closest = Infinity;
    for (let i = 0; i < 60 * 12; i++) {
      for (const d of [a, b]) { d.x += Math.cos(d.heading) * d.speed / 60; d.y += Math.sin(d.heading) * d.speed / 60; drift(d, 1 / 60); }
      separate([a, b], 100);
      closest = Math.min(closest, Math.hypot(a.x - b.x, a.y - b.y));
    }
    expect(closest).toBeGreaterThan(100 * (TOUCH - 0.25));
    expect(Math.cos(a.heading)).toBeLessThan(0);
    expect(Math.cos(b.heading)).toBeGreaterThan(0);
  });

  it("a pair someone is pointing at stays put", () => {
    const a = duck(0, 0, 0, { held: true }), b = duck(60, 0, Math.PI);
    separate([a, b], 100);
    expect([a.x, a.y]).toEqual([0, 0]);
    expect(b.x).toBeGreaterThan(60);
  });

  it("untangles a pile, even two in the same spot", () => {
    const pile = [duck(0, 0), duck(0, 0), duck(20, 10), duck(-15, 30), duck(5, -25)];
    separate(pile, 50, 200, false);
    for (const [i, a] of pile.entries()) for (const b of pile.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(50 * TOUCH - 1);
  });
});
