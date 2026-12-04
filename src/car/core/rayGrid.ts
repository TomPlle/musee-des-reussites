import type { Vec3 } from './math';

/**
 * Lancer de rayons parallèles à l'axe Z accéléré par une grille XY : chaque rayon ne teste que les
 * triangles de sa case au lieu de toute la carrosserie. Résultat identique au Raycaster de Three.js
 * (triangle le plus proche, élimination des faces arrière selon le côté du matériau).
 */
export interface ZHit {
  readonly point: Vec3;
  readonly normal: Vec3;
}

/** 1 : faces avant seulement, -1 : faces arrière seulement, 0 : double face. */
export type Culling = 1 | -1 | 0;

export interface ZRayGrid {
  /** end = 1 : rayon venant de +Z (z = 10) vers -Z ; end = -1 : l'inverse. */
  cast(x: number, y: number, end: 1 | -1): ZHit | null;
}

const ORIGIN = 10;

function bounds(tri: ArrayLike<number>): [number, number, number, number] {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < tri.length; i += 3) {
    x0 = Math.min(x0, tri[i]);
    x1 = Math.max(x1, tri[i]);
    y0 = Math.min(y0, tri[i + 1]);
    y1 = Math.max(y1, tri[i + 1]);
  }
  return [x0, y0, x1, y1];
}

function unitNormal(t: ArrayLike<number>, o: number): Vec3 {
  const [ux, uy, uz] = [t[o + 3] - t[o], t[o + 4] - t[o + 1], t[o + 5] - t[o + 2]];
  const [vx, vy, vz] = [t[o + 6] - t[o], t[o + 7] - t[o + 1], t[o + 8] - t[o + 2]];
  const n = { x: uy * vz - uz * vy, y: uz * vx - ux * vz, z: ux * vy - uy * vx };
  const len = Math.hypot(n.x, n.y, n.z) || 1;
  return { x: n.x / len, y: n.y / len, z: n.z / len };
}

/** Profondeur z du point (x, y) dans le triangle o, ou null s'il est hors du triangle / éliminé. */
export function triangleDepth(t: ArrayLike<number>, o: number, x: number, y: number, end: 1 | -1, cull: Culling): number | null {
  const [ax, ay, bx, by, cx, cy] = [t[o], t[o + 1], t[o + 3], t[o + 4], t[o + 6], t[o + 7]];
  const nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const facing = -end * nz;
  if (nz === 0 || (cull === 1 && facing >= 0) || (cull === -1 && facing <= 0)) return null;
  const l1 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / nz;
  const l2 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / nz;
  const l3 = 1 - l1 - l2;
  if (l1 < -1e-9 || l2 < -1e-9 || l3 < -1e-9) return null;
  return l1 * t[o + 2] + l2 * t[o + 5] + l3 * t[o + 8];
}

/** tri : 9 nombres par triangle (sommets a, b, c en coordonnées monde). */
export function buildZRayGrid(tri: ArrayLike<number>, cull: Culling, cells = 64): ZRayGrid {
  const [x0, y0, x1, y1] = bounds(tri);
  const sx = cells / Math.max(x1 - x0, 1e-9);
  const sy = cells / Math.max(y1 - y0, 1e-9);
  const cellOf = (v: number, min: number, s: number) => Math.min(cells - 1, Math.max(0, Math.floor((v - min) * s)));
  const grid: number[][] = Array.from({ length: cells * cells }, () => []);
  for (let o = 0; o < tri.length; o += 9) {
    const xs = [tri[o], tri[o + 3], tri[o + 6]];
    const ys = [tri[o + 1], tri[o + 4], tri[o + 7]];
    for (let gy = cellOf(Math.min(...ys), y0, sy); gy <= cellOf(Math.max(...ys), y0, sy); gy++) {
      for (let gx = cellOf(Math.min(...xs), x0, sx); gx <= cellOf(Math.max(...xs), x0, sx); gx++) grid[gy * cells + gx].push(o);
    }
  }
  return {
    cast(x, y, end) {
      if (x < x0 || x > x1 || y < y0 || y > y1) return null;
      let best = -1;
      let bestDistance = Infinity;
      let bestZ = 0;
      for (const o of grid[cellOf(y, y0, sy) * cells + cellOf(x, x0, sx)]) {
        const z = triangleDepth(tri, o, x, y, end, cull);
        const distance = z === null ? -1 : end * (ORIGIN * end - z);
        if (z !== null && distance > 0 && distance < bestDistance) [best, bestDistance, bestZ] = [o, distance, z];
      }
      return best < 0 ? null : { point: { x, y, z: bestZ }, normal: unitNormal(tri, best) };
    }
  };
}
