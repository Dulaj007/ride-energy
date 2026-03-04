import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import wordmark from "@/data/wordmark.json";
import glyphs from "@/data/glyphs.json";

type Cmd = (string | number)[];
const G = glyphs as unknown as { cap: number; glyphs: Record<string, { w: number; p: Cmd[] }> };
const WM = wordmark as unknown as Record<string, Cmd[]>;

const contoursOf = (cmds: Cmd[]) => {
  const out: Cmd[][] = [];
  for (const c of cmds) { if (c[0] === "M") out.push([]); out[out.length - 1].push(c); }
  return out;
};

function trace(target: THREE.Path, cmds: Cmd[], f: (x: number, y: number) => [number, number]) {
  for (const c of cmds) {
    const n = c.slice(1) as number[];
    const p: number[] = [];
    for (let i = 0; i < n.length; i += 2) p.push(...f(n[i], n[i + 1]));
    if (c[0] === "M") target.moveTo(p[0], p[1]);
    else if (c[0] === "L") target.lineTo(p[0], p[1]);
    else if (c[0] === "Q") target.quadraticCurveTo(p[0], p[1], p[2], p[3]);
    else if (c[0] === "C") target.bezierCurveTo(p[0], p[1], p[2], p[3], p[4], p[5]);
  }
}

const extrude = (s: THREE.Shape | THREE.Shape[], depth: number, bevel: number) =>
  new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 10 });

/** One letter of the RIDE wordmark, exactly as printed, standing upright. Cap height = 1. */
export function brandLetter(k: "R" | "I" | "D" | "E", depth = 0.3) {
  const f = (x: number, y: number): [number, number] => [(1360 - y) / 340, (553 - x) / 340];
  const [outer, ...holes] = contoursOf(WM[k]);
  const s = new THREE.Shape();
  trace(s, outer, f);
  for (const h of holes) { const p = new THREE.Path(); trace(p, h, f); s.holes.push(p); }
  return extrude(s, depth, 0.012);
}

/** Drop wobble smaller than `tol`: tiny kinks in a glyph break the bevel. */
function tidy(p: THREE.Vector2[], tol: number): THREE.Vector2[] {
  if (p.length > 2 && p[0].distanceTo(p[p.length - 1]) < 1e-5) p = p.slice(0, -1);
  const cut = (a: number, b: number): number[] => {
    let best = 0, at = -1;
    const A = p[a], B = p[b % p.length], dx = B.x - A.x, dy = B.y - A.y, l = Math.hypot(dx, dy) || 1e-9;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((p[i].x - A.x) * dy - (p[i].y - A.y) * dx) / l; if (d > best) { best = d; at = i; } }
    return best > tol ? [...cut(a, at), ...cut(at, b)] : [a];
  };
  // start from the two points furthest apart, so neither end is a smoothed-over curve
  let far = 0, m = 0;
  p.forEach((q, i) => { const d = q.distanceTo(p[0]); if (d > far) { far = d; m = i; } });
  return [...cut(0, m), ...cut(m, p.length)].map((i) => p[i]);
}

/** A word in the same heavy face as the small print on the can: capitals, digits, & and spaces. Cap height = 1. */
export function wordGeometry(word: string, depth = 0.22) {
  const k = 1 / G.cap;
  let x = 0;
  const parts: THREE.BufferGeometry[] = [];
  for (const ch of word) {
    if (ch === " ") { x += 500; continue; }
    const g = G.glyphs[ch];
    if (!g) throw new Error(`There is no 3D letter for "${ch}" in "${word}"`);
    const path = new THREE.ShapePath();
    for (const c of contoursOf(g.p)) { const p = new THREE.Path(); trace(p, c, (a, b) => [(a + x) * k, b * k]); path.subPaths.push(new THREE.Path(tidy(p.getPoints(12), 0.0045))); }
    parts.push(extrude(path.toShapes(), depth, 0.014));
    x += g.w + 46;
  }
  const m = mergeGeometries(parts, true)!;
  // merge the per-letter face/side groups back into two materials
  m.clearGroups();
  let o = 0;
  for (const p of parts) { for (const gr of p.groups) m.addGroup(o + gr.start, gr.count, gr.materialIndex); o += p.attributes.position.count; }
  m.computeBoundingBox();
  return { geometry: m, width: x * k };
}
