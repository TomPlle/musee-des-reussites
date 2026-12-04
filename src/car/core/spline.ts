import type { Vec2 } from './math';

/** Couple (abscisse, valeur) servant de point de contrôle à une courbe 1D. */
export type Key = readonly [number, number];

/**
 * Interpolation cubique monotone (Fritsch–Carlson) : courbe lisse qui
 * ne dépasse jamais ses points de contrôle (pas d'ondulation parasite sur la carrosserie).
 * Hors de l'intervalle, la valeur est maintenue constante.
 */
export function createMonotoneSpline(keys: readonly Key[]): (x: number) => number {
  if (keys.length < 2) throw new Error('Une spline nécessite au moins deux points.');
  const sorted = [...keys].sort((a, b) => a[0] - b[0]);
  const xs = sorted.map((k) => k[0]);
  const ys = sorted.map((k) => k[1]);
  const n = xs.length;

  const slopes: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    slopes.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  }

  const tangents = computeMonotoneTangents(slopes);

  return (x: number): number => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    const i = findSegment(xs, x);
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i] +
      (t3 - 2 * t2 + t) * h * tangents[i] +
      (-2 * t3 + 3 * t2) * ys[i + 1] +
      (t3 - t2) * h * tangents[i + 1]
    );
  };
}

function computeMonotoneTangents(slopes: readonly number[]): number[] {
  const n = slopes.length + 1;
  const tangents: number[] = new Array<number>(n);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];
  for (let i = 1; i < n - 1; i++) {
    const s0 = slopes[i - 1];
    const s1 = slopes[i];
    tangents[i] = s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1);
  }
  return tangents;
}

function findSegment(xs: readonly number[], x: number): number {
  let lo = 0;
  let hi = xs.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= x) lo = mid;
    else hi = mid;
  }
  return lo;
}

function knot(prev: number, a: Vec2, b: Vec2): number {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  return prev + Math.max(Math.sqrt(d), 1e-6);
}

function blend(a: Vec2, b: Vec2, ta: number, tb: number, t: number): Vec2 {
  const wa = (tb - t) / (tb - ta);
  const wb = (t - ta) / (tb - ta);
  return { x: a.x * wa + b.x * wb, y: a.y * wa + b.y * wb };
}

/**
 * Point d'un segment de Catmull-Rom centripète (α = 0,5) entre p1 et p2.
 * La paramétrisation centripète évite boucles et pointes sur les plis de carrosserie.
 */
export function catmullRomCentripetal(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, u: number): Vec2 {
  const t0 = 0;
  const t1 = knot(t0, p0, p1);
  const t2 = knot(t1, p1, p2);
  const t3 = knot(t2, p2, p3);
  const t = t1 + (t2 - t1) * u;

  const a1 = blend(p0, p1, t0, t1, t);
  const a2 = blend(p1, p2, t1, t2, t);
  const a3 = blend(p2, p3, t2, t3, t);
  const b1 = blend(a1, a2, t0, t2, t);
  const b2 = blend(a2, a3, t1, t3, t);
  return blend(b1, b2, t1, t2, t);
}

/**
 * Évalue une demi-section symétrique de carrosserie au paramètre t ∈ [0, n-1].
 * Les points fantômes aux extrémités sont les symétriques (x → -x) des voisins :
 * la section complète est ainsi parfaitement lisse au passage de l'axe de symétrie.
 */
export function evalSymmetricSection(points: readonly Vec2[], t: number): Vec2 {
  const last = points.length - 1;
  const clamped = Math.min(Math.max(t, 0), last);
  const i = Math.min(Math.floor(clamped), last - 1);
  const u = clamped - i;

  const p0 = i === 0 ? mirrorX(points[1]) : points[i - 1];
  const p3 = i + 1 === last ? mirrorX(points[last - 1]) : points[i + 2];
  return catmullRomCentripetal(p0, points[i], points[i + 1], p3, u);
}

function mirrorX(p: Vec2): Vec2 {
  return { x: -p.x, y: p.y };
}
