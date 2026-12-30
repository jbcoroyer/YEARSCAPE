export const TAU = Math.PI * 2;

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

export const easeInOut = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Amortissement indépendant de la fréquence d'images. */
export const damp = (current: number, goal: number, lambda: number, dt: number): number =>
  lerp(goal, current, Math.exp(-lambda * dt));

export const angleDelta = (from: number, to: number): number => {
  const d = (to - from) % TAU;
  return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d;
};

export const dampAngle = (current: number, goal: number, lambda: number, dt: number): number =>
  current + angleDelta(current, goal) * (1 - Math.exp(-lambda * dt));

/** Générateur pseudo-aléatoire déterministe (mulberry32) : le paysage est identique à chaque visite. */
export function createRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (x: number, y: number): number => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

/** Bruit de valeur lissé, dans [-1, 1]. `period` le rend raccordable. */
export function noise2(x: number, y: number, period = 0): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const wrap = (v: number) => (period > 0 ? ((v % period) + period) % period : v);
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(wrap(ix), wrap(iy));
  const b = hash(wrap(ix + 1), wrap(iy));
  const c = hash(wrap(ix), wrap(iy + 1));
  const d = hash(wrap(ix + 1), wrap(iy + 1));
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}

export const fbm2 = (x: number, y: number): number =>
  noise2(x, y) * 0.6 + noise2(x * 2.1 + 13.7, y * 2.1 - 4.1) * 0.28 + noise2(x * 4.3 - 7.9, y * 4.3 + 21.3) * 0.12;
