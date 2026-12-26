"use client";

import { useEffect, useRef } from "react";
import { FLAVOURS } from "@/data/flavours";

const LINKS = 18;
const DROPS = 14;
/** With pages slower than this (milliseconds) the drop would trail behind the hand. */
const SLOW = 55;

interface Drop { x: number; y: number; vx: number; vy: number; r: number; life: number }

const [CLASSIC, , , APPLE] = FLAVOURS;
/** What the pointer is made of in each chapter: the drink, the red line around the island, or a cricket ball. */
const LOOKS = [
  CLASSIC, ...FLAVOURS, APPLE,
  { liquid: "#d3122a", liquidLight: "#ff8d7e" },
  { liquid: "#a80d18", liquidLight: "#ff7a6b" },
  CLASSIC,
].map(({ liquid, liquidLight }) => ({ liquid, light: liquidLight }));
const CRICKET = 7;

/**
 * Visitors with a mouse move a drop of RIDE instead of the arrow. It pulls a ribbon of the
 * drink behind it, splashes on a click, and becomes the rim of a can around everything that
 * can be clicked. In the cricket chapter it is the ball.
 * Touch screens, high contrast and slow computers keep what they have.
 */
export default function Pointer({ stage }: { stage: number }) {
  const holder = useRef<HTMLDivElement>(null);
  const chapter = useRef(stage);
  const change = useRef<(() => void) | null>(null);

  useEffect(() => {
    chapter.current = stage;
    change.current?.();
  }, [stage]);

  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches || matchMedia("(forced-colors: active)").matches) return;
    const root = document.documentElement;
    const box = holder.current!;
    const canvas = box.querySelector("canvas")!;
    const hand = box.querySelector<HTMLElement>(".hand")!;
    const drop = box.querySelector<HTMLElement>(".drop")!;
    const g = canvas.getContext("2d");
    if (!g) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const chain = Array.from({ length: LINKS }, () => ({ x: 0, y: 0 }));
    const drops: Drop[] = [];
    let look = LOOKS[0];
    let x = 0, y = 0, turn = 0, frame = 0, last = 0, slow = 0, scale = 1;
    /** the part of the canvas that has something on it: left, top, right, bottom */
    let used = [0, 0, 0, 0];

    const dress = (under: Element | null) => {
      const own = under?.closest<HTMLElement>("[data-drink]")?.dataset.drink;
      const i = own ? Number(own) + 1 : chapter.current;
      look = LOOKS[i] ?? LOOKS[0];
      box.toggleAttribute("data-ball", i === CRICKET && !own);
      box.style.setProperty("--liquid", look.liquid);
      box.style.setProperty("--light", look.light);
    };
    change.current = () => dress(document.elementFromPoint(x, y));

    const resize = () => {
      scale = Math.min(1.5, devicePixelRatio);
      canvas.width = Math.round(innerWidth * scale);
      canvas.height = Math.round(innerHeight * scale);
    };

    const wipe = () => g.clearRect(used[0] * scale, used[1] * scale, (used[2] - used[0]) * scale, (used[3] - used[1]) * scale);
    const draw = (time: number) => {
      const dt = Math.min(0.05, (time - last) / 1000 || 0.016);
      last = time;
      wipe();
      used = [Infinity, Infinity, -Infinity, -Infinity];
      const mark = (px: number, py: number, r: number) => {
        used = [Math.min(used[0], px - r), Math.min(used[1], py - r), Math.max(used[2], px + r), Math.max(used[3], py + r)];
      };

      // Every link follows the one before it, like honey on a spoon.
      const pull = 1 - Math.exp(-dt * 34);
      chain[0].x = x; chain[0].y = y;
      let length = 0;
      for (let i = 1; i < LINKS; i++) {
        chain[i].x += (chain[i - 1].x - chain[i].x) * pull;
        chain[i].y += (chain[i - 1].y - chain[i].y) * pull;
        length += Math.hypot(chain[i].x - chain[i - 1].x, chain[i].y - chain[i - 1].y);
      }
      // The faster the hand, the longer the drop.
      drop.style.setProperty("--pull", Math.min(0.35, length / 420).toFixed(2));
      g.setTransform(scale, 0, 0, scale, 0, 0);
      if (length > 6) {
        const wide = 8.5 * Math.min(1, length / 90);
        const left: [number, number][] = [], right: [number, number][] = [], shine: [number, number][] = [];
        chain.forEach((p, i) => {
          const a = chain[Math.max(0, i - 1)], b = chain[Math.min(LINKS - 1, i + 1)];
          const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy) || 1;
          const s = i / (LINKS - 1);
          const w = wide * Math.pow(1 - s, 0.8) * (1 + 0.22 * Math.sin(s * 9 - time * 0.012));
          left.push([p.x - (dy / d) * w, p.y + (dx / d) * w]);
          right.push([p.x + (dy / d) * w, p.y - (dx / d) * w]);
          if (i > 1 && i < LINKS - 4) shine.push([p.x + (dy / d) * w * 0.45, p.y - (dx / d) * w * 0.45]);
          mark(p.x, p.y, w + 3);
        });
        const end = chain[LINKS - 1];
        const fill = g.createLinearGradient(x, y, end.x, end.y);
        fill.addColorStop(0, look.liquid);
        fill.addColorStop(1, look.light);
        const line = (points: [number, number][], start: boolean) => points.forEach(([px, py], i) => {
          if (!i) return start ? g.moveTo(px, py) : g.lineTo(px, py);
          const [qx, qy] = points[i - 1];
          g.quadraticCurveTo(qx, qy, (px + qx) / 2, (py + qy) / 2);
        });
        g.beginPath();
        line(left, true);
        line(right.reverse(), false);
        g.closePath();
        g.fillStyle = fill;
        g.fill();
        g.lineWidth = 1.2;
        g.strokeStyle = look.light;
        g.stroke();
        g.beginPath();
        line(shine, true);
        g.lineWidth = wide * 0.26;
        g.lineCap = "round";
        g.strokeStyle = "rgb(255 255 255 / .75)";
        g.stroke();
      }
      for (let i = drops.length - 1; i >= 0; i--) {
        const p = drops[i];
        p.life -= dt;
        if (p.life <= 0) { drops.splice(i, 1); continue; }
        p.vy += 1500 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        const speed = Math.hypot(p.vx, p.vy), long = 1 + Math.min(0.9, speed / 900), r = p.r * Math.min(1, p.life * 6);
        g.save();
        g.translate(p.x, p.y);
        g.rotate(Math.atan2(p.vy, p.vx));
        g.beginPath();
        g.ellipse(0, 0, r * long, r / long, 0, 0, Math.PI * 2);
        g.fillStyle = look.light;
        g.fill();
        g.strokeStyle = look.liquid;
        g.lineWidth = 1.2;
        g.stroke();
        g.beginPath();
        g.arc(r * 0.25, -r * 0.25, r * 0.24, 0, Math.PI * 2);
        g.fillStyle = "#fff";
        g.fill();
        g.restore();
        mark(p.x, p.y, r * 2 + 2);
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (used[0] === Infinity) used = [0, 0, 0, 0];
      frame = length > 1 || drops.length ? requestAnimationFrame(draw) : 0;
    };
    const wake = () => {
      if (frame || calm.matches) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };

    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return leave();
      // The browser moves its arrow itself, the drop has to wait for the page.
      slow += (Math.min(400, performance.now() - e.timeStamp) - slow) * 0.06;
      if (slow > SLOW) return stop();
      const under = e.target instanceof Element ? e.target : null;
      const dx = e.clientX - x, dy = e.clientY - y;
      x = e.clientX; y = e.clientY;
      hand.style.transform = `translate(${x}px, ${y}px)`;
      box.toggleAttribute("data-over", Boolean(under?.closest("a, button, summary")));
      box.toggleAttribute("data-grab", !under?.closest("a, button, summary, .solid"));
      dress(under);
      if (!root.hasAttribute("data-pointer")) {
        root.setAttribute("data-pointer", "");
        for (const p of chain) { p.x = x; p.y = y; }
        return;
      }
      if (calm.matches) return;
      if (box.hasAttribute("data-ball")) turn += dx / 13;
      else if (Math.hypot(dx, dy) > 1) turn = Math.atan2(dy, dx);
      drop.style.rotate = `${turn}rad`;
      wake();
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !root.hasAttribute("data-pointer")) return;
      box.setAttribute("data-down", "");
      if (calm.matches || box.hasAttribute("data-ball")) return;
      for (let i = 0; i < DROPS; i++) {
        const a = Math.random() * Math.PI * 2, v = 130 + Math.random() * 260;
        drops.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 150, r: 2.4 + Math.random() * 4, life: 0.4 + Math.random() * 0.45 });
      }
      drops.splice(0, drops.length - 60);
      wake();
    };
    const up = () => box.removeAttribute("data-down");
    const leave = () => root.removeAttribute("data-pointer");
    const out = (e: PointerEvent) => !e.relatedTarget && leave();

    const all = new AbortController();
    const options = { passive: true, signal: all.signal };
    const stop = () => {
      all.abort();
      cancelAnimationFrame(frame);
      wipe();
      change.current = null;
      leave();
    };
    resize();
    addEventListener("resize", resize, options);
    addEventListener("pointermove", move, options);
    addEventListener("pointerdown", down, options);
    addEventListener("pointerup", up, options);
    addEventListener("pointercancel", up, options);
    addEventListener("pointerout", out, options);
    addEventListener("blur", up, options);
    return stop;
  }, []);

  return (
    <div className="pointer" ref={holder} aria-hidden="true">
      <canvas />
      <div className="hand">
        <span className="rim" />
        <span className="sides" />
        <span className="drop">
          <svg viewBox="0 0 40 40">
            <circle cx="20" cy="20" r="19" fill="#b3101c" />
            <path d="M15 1.7Q24 20 15 38.3M25 1.7Q34 20 25 38.3" fill="none" stroke="#f6eee2" strokeWidth="1.5" strokeDasharray="2.5 1.8" />
            <path d="M20 1Q29 20 20 39" fill="none" stroke="#7c0711" strokeWidth="1.8" />
          </svg>
        </span>
      </div>
    </div>
  );
}
