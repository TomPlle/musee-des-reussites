/**
 * Primitives filaires : chaque forme est une liste plate de segments [x1,y1,z1,x2,y2,z2,…],
 * directement exploitable par un THREE.LineSegments ou projetable sur une toile 2D.
 */
export type Segments = number[];
export type P3 = readonly [number, number, number];
export type Axis = 'x' | 'y' | 'z';

const TAU = Math.PI * 2;

export function line(out: Segments, a: P3, b: P3): void {
  out.push(a[0], a[1], a[2], b[0], b[1], b[2]);
}

export function polyline(out: Segments, pts: readonly P3[], closed = false): void {
  for (let i = 0; i < pts.length - 1; i++) line(out, pts[i], pts[i + 1]);
  if (closed && pts.length > 2) line(out, pts[pts.length - 1], pts[0]);
}

/** Place (u, v) dans le plan perpendiculaire à l'axe donné, autour du centre c. */
function planePoint(c: P3, u: number, v: number, axis: Axis): P3 {
  if (axis === 'y') return [c[0] + u, c[1], c[2] + v];
  if (axis === 'x') return [c[0], c[1] + v, c[2] + u];
  return [c[0] + u, c[1] + v, c[2]];
}

/** Points d'un arc d'ellipse ; un tour complet ne répète pas le premier point. */
export function ellipsePoints(c: P3, rx: number, ry: number, n: number, axis: Axis = 'z', a0 = 0, a1 = TAU): P3[] {
  const full = Math.abs(a1 - a0 - TAU) < 1e-9;
  const count = full ? n : n + 1;
  const pts: P3[] = [];
  for (let i = 0; i < count; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push(planePoint(c, Math.cos(a) * rx, Math.sin(a) * ry, axis));
  }
  return pts;
}

export function ring(out: Segments, c: P3, r: number, n = 32, axis: Axis = 'z'): void {
  polyline(out, ellipsePoints(c, r, r, n, axis), true);
}

export function arc(out: Segments, c: P3, r: number, a0: number, a1: number, n = 16, axis: Axis = 'z'): void {
  polyline(out, ellipsePoints(c, r, r, n, axis, a0, a1));
}

/** Les 12 arêtes d'un pavé centré en c. */
export function boxEdges(out: Segments, c: P3, sx: number, sy: number, sz: number): void {
  const [hx, hy, hz] = [sx / 2, sy / 2, sz / 2];
  const p = (i: number, j: number, k: number): P3 => [c[0] + i * hx, c[1] + j * hy, c[2] + k * hz];
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      line(out, p(-1, s, t), p(1, s, t));
      line(out, p(s, -1, t), p(s, 1, t));
      line(out, p(s, t, -1), p(s, t, 1));
    }
  }
}

/** Surface de révolution autour de l'axe Y : parallèles + méridiens. */
export function revolve(out: Segments, profile: readonly (readonly [number, number])[], meridians: number, c: P3 = [0, 0, 0]): void {
  for (const [r, y] of profile) if (r > 1e-6) ring(out, [c[0], c[1] + y, c[2]], r, 28, 'y');
  for (let m = 0; m < meridians; m++) {
    const a = (TAU * m) / meridians;
    polyline(out, profile.map(([r, y]): P3 => [c[0] + Math.cos(a) * r, c[1] + y, c[2] + Math.sin(a) * r]));
  }
}

export function sphereWire(out: Segments, c: P3, r: number, lat = 6, lon = 8): void {
  const profile: [number, number][] = [];
  for (let i = 0; i <= lat; i++) {
    const phi = (Math.PI * i) / lat;
    profile.push([Math.sin(phi) * r, -Math.cos(phi) * r]);
  }
  revolve(out, profile, lon, c);
}

/** Tore d'axe Y : cercles méridiens + parallèles. */
export function torusWire(out: Segments, c: P3, major: number, minor: number, majorSteps = 12, minorSteps = 4): void {
  for (let i = 0; i < majorSteps; i++) {
    const a = (TAU * i) / majorSteps;
    const pts: P3[] = [];
    for (let j = 0; j < 16; j++) {
      const b = (TAU * j) / 16;
      const rr = major + Math.cos(b) * minor;
      pts.push([c[0] + Math.cos(a) * rr, c[1] + Math.sin(b) * minor, c[2] + Math.sin(a) * rr]);
    }
    polyline(out, pts, true);
  }
  for (let j = 0; j < minorSteps; j++) {
    const b = (TAU * j) / minorSteps;
    ring(out, [c[0], c[1] + Math.sin(b) * minor, c[2]], major + Math.cos(b) * minor, 40, 'y');
  }
}

/** Hélice d'axe Y centrée verticalement. */
export function helixPoints(radius: number, height: number, turns: number, phase: number, n: number): P3[] {
  const pts: P3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = phase + t * turns * TAU;
    pts.push([Math.cos(a) * radius, (t - 0.5) * height, Math.sin(a) * radius]);
  }
  return pts;
}

export interface Placement {
  readonly position?: P3;
  readonly rotation?: P3;
  readonly scale?: number;
}

function rotatePoint(p: P3, [rx, ry, rz]: P3): P3 {
  let [x, y, z] = p;
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  return [x, y, z];
}

/** Ajoute une sous-forme mise à l'échelle, tournée (X puis Y puis Z) puis translatée. */
export function place(out: Segments, part: readonly number[], placement: Placement): void {
  const { position = [0, 0, 0], rotation = [0, 0, 0], scale = 1 } = placement;
  for (let i = 0; i < part.length; i += 3) {
    const r = rotatePoint([part[i] * scale, part[i + 1] * scale, part[i + 2] * scale], rotation);
    out.push(r[0] + position[0], r[1] + position[1], r[2] + position[2]);
  }
}

/** Construit une sous-forme isolée (pour la dupliquer avec place). */
export function part(build: (out: Segments) => void): Segments {
  const out: Segments = [];
  build(out);
  return out;
}

export interface Bounds {
  readonly min: P3;
  readonly max: P3;
}

export function bounds(seg: readonly number[]): Bounds {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < seg.length; i++) {
    const k = i % 3;
    min[k] = Math.min(min[k], seg[i]);
    max[k] = Math.max(max[k], seg[i]);
  }
  return { min: [min[0], min[1], min[2]], max: [max[0], max[1], max[2]] };
}

/** Recentre la forme sur l'origine et la ramène à une taille maximale donnée. */
export function normalizeShape(seg: readonly number[], size: number): Segments {
  if (seg.length === 0) return [];
  const { min, max } = bounds(seg);
  const center: P3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  const extent = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) || 1;
  const k = size / extent;
  return seg.map((v, i) => (v - center[i % 3]) * k);
}

/** Projection orthographique après rotation (lacet, tangage) : segments 2D [x1,y1,x2,y2,…]. */
export function projectSegments(seg: readonly number[], yaw: number, pitch: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < seg.length; i += 3) {
    const p = rotatePoint([seg[i], seg[i + 1], seg[i + 2]], [pitch, yaw, 0]);
    out.push(p[0], p[1]);
  }
  return out;
}
