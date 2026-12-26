import * as THREE from "three";
import { rng } from "./util";

/** Height field to tangent-space normal map */
function toNormal(h: Float32Array, n: number, k: number) {
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const l = h[y * n + ((x + n - 1) % n)], r = h[y * n + ((x + 1) % n)];
      const u = h[((y + n - 1) % n) * n + x], b = h[((y + 1) % n) * n + x];
      let nx = (l - r) * k, ny = (u - b) * k, nz = 1;
      const m = 1 / Math.hypot(nx, ny, nz);
      nx *= m; ny *= m; nz *= m;
      const i = (y * n + x) * 4;
      d[i] = (nx * 0.5 + 0.5) * 255; d[i + 1] = (ny * 0.5 + 0.5) * 255; d[i + 2] = (nz * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** Condensation: packed water beads of many sizes, tiling in both directions */
export function dropletNormals(n = 1024) {
  const h = new Float32Array(n * n);
  const r = rng(11);
  const bead = (cx: number, cy: number, R: number, sq: number, wob: number) => {
    const e = Math.ceil(R * 1.35);
    const ph = r() * 6.28;
    for (let y = -e; y <= e; y++)
      for (let x = -e; x <= e; x++) {
        const a = Math.atan2(y, x);
        const q = Math.hypot(x, y * sq) / (R * (1 + wob * Math.sin(a * 2 + ph) + wob * 0.6 * Math.sin(a * 3 + ph)));
        if (q >= 1) continue;
        const i = (((cy + y) % n + n) % n) * n + (((cx + x) % n + n) % n);
        h[i] = Math.max(h[i], Math.sqrt(1 - q * q) * R * 0.62);
      }
  };
  for (let i = 0; i < 2600; i++) bead((r() * n) | 0, (r() * n) | 0, 2.5 + r() * 3.5, 1, 0.05);
  for (let i = 0; i < 520; i++) bead((r() * n) | 0, (r() * n) | 0, 7 + r() * 9, 0.95, 0.1);
  for (let i = 0; i < 80; i++) bead((r() * n) | 0, (r() * n) | 0, 18 + r() * 16, 0.86, 0.12);
  return toNormal(h, n, 0.7);
}

/** Fine irregular bumps, used for ice, leather and rock */
export function grainNormals(n = 256, cells = 22, k = 2.2, seed = 3) {
  const r = rng(seed);
  const oct = (c: number) => {
    const g = Float32Array.from({ length: c * c }, () => r());
    return (x: number, y: number) => {
      const fx = (x / n) * c, fy = (y / n) * c, ix = Math.floor(fx), iy = Math.floor(fy);
      let u = fx - ix, v = fy - iy;
      u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      const q = (a: number, b: number) => g[(b % c) * c + (a % c)];
      return (q(ix, iy) * (1 - u) + q(ix + 1, iy) * u) * (1 - v) + (q(ix, iy + 1) * (1 - u) + q(ix + 1, iy + 1) * u) * v;
    };
  };
  const a = oct(cells), b = oct(cells * 2), c = oct(cells * 4);
  const h = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = a(x, y) + b(x, y) * 0.5 + c(x, y) * 0.25;
  return toNormal(h, n, k);
}

/** Apple skin: green ground, sun-lit streaks and pale pores */
export function appleSkin(n = 1024) {
  const c = document.createElement("canvas");
  c.width = n; c.height = n / 2;
  const g = c.getContext("2d")!;
  const r = rng(5);
  const base = g.createLinearGradient(0, 0, 0, n / 2);
  base.addColorStop(0, "#a8d62c"); base.addColorStop(0.45, "#74bd16"); base.addColorStop(1, "#8ecb2a");
  g.fillStyle = base; g.fillRect(0, 0, n, n / 2);
  for (let i = 0; i < 900; i++) {
    const x = r() * n, y = r() * n * 0.5, l = 20 + r() * 90;
    g.strokeStyle = r() > 0.5 ? `rgba(196,236,84,${0.05 + r() * 0.1})` : `rgba(58,132,10,${0.04 + r() * 0.09})`;
    g.lineWidth = 1 + r() * 5;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 8, y + l); g.stroke();
  }
  for (let i = 0; i < 1500; i++) {
    g.fillStyle = `rgba(240,255,190,${0.25 + r() * 0.45})`;
    g.beginPath(); g.arc(r() * n, r() * n * 0.5, 0.6 + r() * 1.5, 0, 7); g.fill();
  }
  const top = g.createLinearGradient(0, 0, 0, n * 0.075);
  top.addColorStop(0, "rgba(96,84,20,.95)"); top.addColorStop(1, "rgba(120,150,20,0)");
  g.fillStyle = top; g.fillRect(0, 0, n, n * 0.075);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
