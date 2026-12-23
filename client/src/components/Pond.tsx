import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { Album, PondPair } from "../../../shared/types.ts";
import { PairArt, pairLabel } from "./DuckPair.tsx";

/** A pair on the water. `mine` ones never swim out of sight. */
export interface Swimmer extends Omit<PondPair, "album"> { album: Album | null; mine?: boolean }
interface Body { x: number; y: number; heading: number; speed: number; sway: number; held: boolean; fresh: boolean }

const TAU = Math.PI * 2;
const turnTo = (from: number, to: number, most: number) => {
  const d = ((((to - from) % TAU) + TAU * 1.5) % TAU) - Math.PI;
  return from + Math.max(-most, Math.min(most, d));
};
const sizeFor = (w: number) => (w < 600 ? 158 : w < 1000 ? 184 : 216);
const countFor = (w: number, h: number) => Math.max(6, Math.min(18, Math.round((w * h) / (w < 600 ? 42_000 : 66_000))));

/**
 * The living pond. A fixed number of pairs is on screen; when one swims off, the next pair in line
 * swims in, so everyone gets a turn. Ducks swim around `words`, the lettering on the first screen. `title` (0 to 1) says how far the wordmark has surfaced: ducks make room for it.
 */
export function Pond({ pairs, title, wordmark, words, onOpen, onNeedMore }: {
  pairs: Swimmer[]; title: RefObject<number>; wordmark: RefObject<HTMLElement | null>; words: RefObject<HTMLElement | null>; onOpen: (p: Swimmer) => void; onNeedMore: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const els = useRef(new Map<number, HTMLDivElement>());
  const bodies = useRef(new Map<number, Body>());
  const queue = useRef<Swimmer[]>([]);
  const next = useRef(0);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [shown, setShown] = useState<Swimmer[]>([]);
  const [ripples, setRipples] = useState<{ id: number; x: number; y: number }[]>([]);
  const bread = useRef<{ x: number; y: number; until: number } | null>(null);
  const still = useRef(matchMedia("(prefers-reduced-motion: reduce)").matches);

  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => setDims((d) => {
      const w = el.clientWidth, h = el.clientHeight;
      // Phones change height as the address bar hides. That shouldn't reshuffle the ducks.
      return d && d.w === w && Math.abs(d.h - h) < 130 ? d : { w, h };
    });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // Fill the empty places, keeping whoever is already swimming.
  useEffect(() => {
    if (!dims) return;
    queue.current = pairs;
    const room = countFor(dims.w, dims.h);
    const known = new Map(pairs.map((p) => [p.id, p]));
    setShown((now) => {
      const keep = now.filter((p) => known.has(p.id)).map((p) => known.get(p.id)!);
      const mine = pairs.filter((p) => p.mine && !keep.some((k) => k.id === p.id));
      const list = [...mine, ...keep].slice(0, Math.max(room, mine.length));
      for (const p of pairs) { if (list.length >= room) break; if (!list.some((k) => k.id === p.id)) { list.push(p); next.current = pairs.indexOf(p) + 1; } }
      return list;
    });
  }, [pairs, dims]);

  /** The next pair in line that isn't already on the water. */
  const replace = useCallback((gone: number) => setShown((now) => {
    const line = queue.current;
    if (next.current >= line.length - 8) onNeedMore();
    for (let i = 0; i < line.length; i++) {
      const p = line[(next.current + i) % line.length]!;
      if (p.id !== gone && now.some((k) => k.id === p.id)) continue;
      next.current = (next.current + i + 1) % line.length;
      return now.map((k) => (k.id === gone ? p : k));
    }
    return now;
  }), [onNeedMore]);

  // Give new arrivals a place: scattered at first, from the edge afterwards, and your own pair from the near shore.
  const settled = useRef(false);
  useLayoutEffect(() => {
    if (!dims || !shown.length) return;
    const { w, h } = dims;
    const r = sizeFor(w) / 2;
    const lettering = words.current?.getBoundingClientRect(), top = box.current!.getBoundingClientRect().top;
    const onWords = (x: number, y: number) => !!lettering && Math.abs(x - w / 2) < lettering.width / 2 + r * 0.7 && y > lettering.top - top - r * 0.7;
    for (const id of bodies.current.keys()) if (!shown.some((p) => p.id === id)) bodies.current.delete(id);
    for (const p of shown) {
      if (bodies.current.has(p.id)) continue;
      const b: Body = { x: 0, y: 0, heading: 0, speed: 15 + Math.random() * 13, sway: Math.random() * TAU, held: false, fresh: false };
      if (p.mine) Object.assign(b, { x: w < 600 ? w / 2 : w * 0.14, y: still.current ? h * 0.6 : h + r, heading: -Math.PI / 2, speed: 85, fresh: true });
      else if (!settled.current || still.current) {
        let best = -1;
        for (let i = 0; i < 40; i++) {
          const x = r * 0.4 + Math.random() * (w - r * 0.8), y = r * 0.55 + Math.random() * (h - r * 1.3);
          if (onWords(x, y)) continue;
          const gap = Math.min(1e4, ...[...bodies.current.values()].map((o) => Math.hypot(o.x - x, (o.y - y) * 1.15)));
          if (gap > best) { best = gap; b.x = x; b.y = y; }
        }
        b.heading = Math.random() * TAU;
      } else {
        const side = Math.floor(Math.random() * 4);
        b.x = side === 0 ? -r : side === 1 ? w + r : Math.random() * w;
        if (side === 3) b.x = (Math.random() < 0.5 ? 0.12 : 0.88) * w; // either side of the lettering
        b.y = side === 2 ? -r : side === 3 ? h + r : Math.random() * h * 0.75;
        b.heading = Math.atan2(h * (0.25 + Math.random() * 0.5) - b.y, w * (0.2 + Math.random() * 0.6) - b.x);
      }
      bodies.current.set(p.id, b);
    }
    // Your own pair can arrive before the pond has loaded; everyone else should still already be out there.
    settled.current ||= shown.some((p) => !p.mine);
    draw();
  }, [shown, dims]);

  const draw = () => {
    for (const [id, b] of bodies.current) {
      const el = els.current.get(id);
      if (!el) continue;
      el.style.transform = `translate3d(${b.x}px,${b.y}px,0)`;
      (el.firstElementChild as HTMLElement).style.transform = `rotate(${b.heading + Math.PI / 2}rad)`;
    }
  };

  useEffect(() => {
    if (!dims) return;
    const { w, h } = dims;
    const r = sizeFor(w) / 2;
    let last = performance.now(), frame = 0;
    const tick = (t: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (!box.current || !wordmark.current) return; // leaving the page
      const at = box.current.getBoundingClientRect();
      if (at.bottom < 0) return;
      const room = title.current;
      const list = [...bodies.current];
      const mark = wordmark.current.getBoundingClientRect();
      const hw = mark.width / 2, hh = mark.height / 2, cy = mark.top - at.top + hh;
      const text = words.current?.getBoundingClientRect();
      if (bread.current && t > bread.current.until) bread.current = null;
      for (const [id, b] of list) {
        const mine = shown.find((p) => p.id === id)?.mine;
        if (!b.held && !still.current) {
          b.sway += dt * 0.5;
          b.heading += Math.sin(b.sway) * 0.16 * dt;
          let pace = b.speed;
          const c = bread.current;
          if (c) {
            const far = Math.hypot(c.x - b.x, c.y - b.y);
            if (far < 420 && far > r) { b.heading = turnTo(b.heading, Math.atan2(c.y - b.y, c.x - b.x), 1.6 * dt); pace *= 2.2; }
          }
          if (mine) {
            if (b.fresh && b.y < h * 0.66) { b.fresh = false; b.speed = 18; }
            if (!b.fresh && (b.x < r || b.x > w - r || b.y < r || b.y > h - r * 1.2)) b.heading = turnTo(b.heading, Math.atan2(h / 2 - b.y, w / 2 - b.x), 0.8 * dt);
          }
          b.x += Math.cos(b.heading) * pace * dt;
          b.y += Math.sin(b.heading) * pace * dt;
        }
        // Make room for the wordmark: slide to the nearer shore.
        if (room > 0.02) {
          const inside = hh + r * 0.62 - Math.abs(b.y - cy);
          if (Math.abs(b.x - w / 2) < hw + r && inside > 0) {
            const dir = b.y < cy ? -1 : 1;
            b.y += dir * Math.min(inside, room * 330 * dt);
            b.heading = turnTo(b.heading, Math.cos(b.heading) > 0 ? dir * 0.25 : Math.PI - dir * 0.25, room * 2.4 * dt);
          }
        }
        // Swim around the lettering: up and over it, or past whichever end is nearer.
        if (text && room < 0.5 && !b.held && !b.fresh) {
          const side = b.x < w / 2 ? -1 : 1;
          const across = text.width / 2 + r * 0.7 - Math.abs(b.x - w / 2), down = b.y - (text.top - at.top - r * 0.7);
          if (across > 0 && down > 0) {
            const over = down < across || w < 760;
            const push = Math.min(over ? down : across, 70 * dt);
            if (over) b.y -= push; else b.x += side * push;
            b.heading = turnTo(b.heading, over ? (Math.cos(b.heading) > 0 ? -0.35 : Math.PI + 0.35) : side > 0 ? 0 : Math.PI, 1.5 * dt);
          }
        }
        for (const [other, o] of list) {
          if (other === id) continue;
          const dx = b.x - o.x, dy = b.y - o.y, gap = Math.hypot(dx, dy) || 1;
          if (gap < r * 1.55) { const push = (1 - gap / (r * 1.55)) * 46 * dt; b.x += (dx / gap) * push; b.y += (dy / gap) * push; }
        }
        if (!mine && (b.x < -r * 1.1 || b.x > w + r * 1.1 || b.y < -r * 1.1 || b.y > h + r * 1.1)) {
          if (room < 0.3) { bodies.current.delete(id); replace(id); if (queue.current.length <= list.length) comeBack(b, id, w, h); }
        }
      }
      draw();
    };
    // Everyone is already out, so the same pair turns round and swims back in.
    const comeBack = (b: Body, id: number, w: number, h: number) => {
      b.x = Math.max(-r, Math.min(w + r, b.x)); b.y = Math.max(-r, Math.min(h + r, b.y));
      b.heading = Math.atan2(h * (0.3 + Math.random() * 0.4) - b.y, w * (0.25 + Math.random() * 0.5) - b.x);
      bodies.current.set(id, b);
    };
    if (!still.current) frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [dims, shown, replace, title, wordmark, words]);

  const size = dims ? sizeFor(dims.w) : 0;
  const hold = (id: number, held: boolean) => { const b = bodies.current.get(id); if (b) b.held = held; };

  return (
    <div className="water" ref={box} onClick={(e) => {
      if ((e.target as Element).closest("button")) return;
      const at = box.current!.getBoundingClientRect();
      const spot = { x: e.clientX - at.left, y: e.clientY - at.top };
      bread.current = { ...spot, until: performance.now() + 4500 };
      setRipples((old) => [...old.slice(-5), { id: performance.now(), ...spot }]);
    }}>
      <Pads />
      {ripples.map((p) => <svg key={p.id} className="splash" style={{ left: p.x, top: p.y }} viewBox="-60 -60 120 120" aria-hidden="true" onAnimationEnd={() => setRipples((old) => old.filter((o) => o.id !== p.id))}><path d={SPIRAL} /></svg>)}
      {dims && shown.map((p) => (
        <div key={p.id} className="swimmer" ref={(el) => { if (el) els.current.set(p.id, el); else els.current.delete(p.id); }}>
          <div className="turn">
            <button style={{ width: size, height: size, left: -size / 2, top: -size / 2 }} aria-label={`${pairLabel(p.people, p.album)}. ${p.score}% match`}
              onClick={() => onOpen(p)} onPointerEnter={() => hold(p.id, true)} onPointerLeave={() => hold(p.id, false)} onFocus={() => hold(p.id, true)} onBlur={() => hold(p.id, false)}>
              <svg viewBox="-110 -110 220 220" aria-hidden="true">
                <path className="wake" d="M-66 58C-74 74-83 88-96 101M66 58C74 74 83 88 96 101M-30 74c-3 10-7 18-12 25M30 74c3 10 7 18 12 25M0 78c-1 9-1 15 0 23" />
                <PairArt people={p.people} album={p.album} small />
              </svg>
            </button>
          </div>
          <span className={p.mine ? "tag mine" : "tag"} style={{ top: size * 0.4 }}>{p.mine ? "You two" : `${p.people[0].name} & ${p.people[1].name}`}</span>
        </div>
      ))}
    </div>
  );
}

const SPIRAL = "M2 1C-3-6-12 0-9 8c4 10 20 8 23-4C18-13 2-24-13-18-32-10-33 14-18 26 0 39 28 32 36 11 45-15 26-43-2-45";

function Pad({ flower = false }: { flower?: boolean }) {
  return (
    <svg viewBox="-104 -104 208 208" aria-hidden="true">
      <path d="M4-2L34-92C70-80 97-44 95-1 93 52 49 95-4 94-57 92-97 51-95-4-93-56-52-95 2-96c5 0 10 0 14 1Z" fill="#17293f" opacity=".25" transform="translate(7 9)" />
      <path className="pad" d="M4-2L34-92C70-80 97-44 95-1 93 52 49 95-4 94-57 92-97 51-95-4-93-56-52-95 2-96c5 0 10 0 14 1Z" />
      <path className="pad-dark" d="M-95-4C-93-56-52-95 2-96c-40 16-66 47-67 91C-66 44-40 78-4 94-57 92-97 51-95-4Z" />
      <path className="pad-vein" d="M4-2C-24-18-50-34-72-50M4-2C-28-4-60-2-86 6M4-2C-18 20-40 42-56 66M4-2C6 28 6 56 2 84M4-2C26 20 46 40 62 58M4-2C34-6 62-8 86-10M4-2C-6-32-16-60-26-84" />
      {flower && <g transform="translate(-22 18)" stroke="#17293f" strokeOpacity=".5" strokeWidth="1.5">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M0-6C-13-18-10-34 0-42 10-34 13-18 0-6Z" fill="#f8d3dc" transform={`rotate(${a})`} />)}
        {[22, 82, 142, 202, 262, 322].map((a) => <path key={a} d="M0-4C-9-12-7-22 0-28 7-22 9-12 0-4Z" fill="#fff3f3" transform={`rotate(${a})`} />)}<circle r="8" fill="#f2b83e" /></g>}
    </svg>
  );
}
/** Lily pads, half off the edges, and the ink ripples between them. */
export function Pads() {
  return (
    <div className="pads" aria-hidden="true">
      <i className="p-a"><Pad flower /></i><i className="p-b"><Pad /></i><i className="p-c"><Pad /></i><i className="p-d"><Pad flower /></i><i className="p-e"><Pad /></i>
      {["r-a", "r-b", "r-c"].map((c) => <svg key={c} className={`ink ${c}`} viewBox="-60 -60 120 120"><path d={SPIRAL} /></svg>)}
    </div>
  );
}
