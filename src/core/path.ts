import { add, distance, lerp3, normalize, scale, sub, vec3, type Vec3 } from './vec';

/** Obstacle au sol (rectangle dans le plan XZ). */
export interface Rect {
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
}

/** Test d'intersection segment / rectangle (Liang-Barsky, plan XZ). */
export function segmentHitsRect(a: Vec3, b: Vec3, r: Rect): boolean {
  const d = { x: b.x - a.x, z: b.z - a.z };
  const checks: [number, number][] = [
    [-d.x, a.x - r.x0],
    [d.x, r.x1 - a.x],
    [-d.z, a.z - r.z0],
    [d.z, r.z1 - a.z]
  ];
  let t0 = 0;
  let t1 = 1;
  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t0 > t1) return false;
  }
  return true;
}

const between = (v: number, a: number, b: number): boolean => v > Math.min(a, b) && v < Math.max(a, b);

/** Contourne un obstacle par le côté où se trouvent déjà les deux extrémités. */
export function detour(a: Vec3, b: Vec3, r: Rect, margin: number): Vec3[] {
  if (!segmentHitsRect(a, b, r)) return [];
  const side = Math.sign(a.x + b.x) || 1;
  const x = side > 0 ? r.x1 + margin : r.x0 - margin;
  const zs = [r.z1 + margin, r.z0 - margin].filter((z) => between(z, a.z, b.z));
  zs.sort((p, q) => Math.abs(p - a.z) - Math.abs(q - a.z));
  return zs.map((z) => vec3(x, a.y + ((b.y - a.y) * (z - a.z)) / (b.z - a.z || 1), z));
}

/** Points de passage à travers les embrasures (franchies en leur centre, perpendiculairement). */
export function doorwayWaypoints(a: Vec3, b: Vec3, doorwayZs: readonly number[], y: number, approach = 1.1): Vec3[] {
  const dir = Math.sign(b.z - a.z);
  return doorwayZs
    .filter((z) => between(z, a.z, b.z))
    .sort((p, q) => (q - p) * -dir)
    .flatMap((z) => [vec3(0, y, z - dir * approach), vec3(0, y, z + dir * approach)]);
}

/** Itinéraire complet : embrasures puis contournement des obstacles, segment par segment. */
export function planPath(a: Vec3, b: Vec3, doorwayZs: readonly number[], obstacles: readonly Rect[], margin = 0.8): Vec3[] {
  const coarse = [a, ...doorwayWaypoints(a, b, doorwayZs, a.y), b];
  const fine: Vec3[] = [coarse[0]];
  for (let i = 1; i < coarse.length; i++) {
    const p = fine[fine.length - 1];
    const q = coarse[i];
    for (const r of obstacles) fine.push(...detour(p, q, r, margin));
    fine.push(q);
  }
  return fine;
}

export function pathLength(pts: readonly Vec3[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += distance(pts[i - 1], pts[i]);
  return total;
}

export interface PathSample {
  readonly point: Vec3;
  readonly tangent: Vec3;
}

/** Position et direction à l'abscisse curviligne normalisée u ∈ [0, 1]. */
export function samplePath(pts: readonly Vec3[], u: number): PathSample {
  if (pts.length < 2) return { point: pts[0] ?? vec3(0, 0, 0), tangent: vec3(0, 0, -1) };
  let remaining = Math.min(Math.max(u, 0), 1) * pathLength(pts);
  for (let i = 1; i < pts.length; i++) {
    const seg = distance(pts[i - 1], pts[i]);
    if (remaining <= seg || i === pts.length - 1) {
      const t = seg > 0 ? Math.min(remaining / seg, 1) : 1;
      return { point: lerp3(pts[i - 1], pts[i], t), tangent: normalize(sub(pts[i], pts[i - 1])) };
    }
    remaining -= seg;
  }
  /* c8 ignore next */
  return { point: pts[pts.length - 1], tangent: vec3(0, 0, -1) };
}

/** Point regardé pendant la marche : on quitte l'œuvre, on regarde devant soi, puis la suivante. */
export function walkLook(previousLook: Vec3, nextLook: Vec3, sample: PathSample, t: number, smooth: (a: number, b: number, x: number) => number): Vec3 {
  const ahead = add(sample.point, scale(vec3(sample.tangent.x, 0, sample.tangent.z), 5));
  const leaving = lerp3(previousLook, ahead, smooth(0, 0.3, t));
  return lerp3(leaving, nextLook, smooth(0.55, 1, t));
}
