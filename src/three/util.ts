export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** smoothstep between a and b */
export const ss = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** ease out with a small overshoot, for landings */
export const back = (t: number) => {
  const c = 1.4;
  const u = clamp(t) - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
};
export type Keys = [number, number][];
/** keyframed value: smooth between stops, flat outside them */
export const track = (t: number, k: Keys) => {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++)
    if (t <= k[i][0]) return lerp(k[i - 1][1], k[i][1], ss(k[i - 1][0], k[i][0], t));
  return k[k.length - 1][1];
};
/** small seeded random, so every visitor sees the same composition */
export const rng = (s: number) => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
