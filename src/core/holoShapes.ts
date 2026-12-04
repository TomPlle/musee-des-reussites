import {
  arc,
  boxEdges,
  ellipsePoints,
  helixPoints,
  line,
  normalizeShape,
  part,
  place,
  polyline,
  revolve,
  ring,
  sphereWire,
  torusWire,
  type P3,
  type Segments
} from './holoPrimitives';
import { createRng, hashString, range } from './rng';

/** Mini-hologrammes procéduraux : les modèles .glb de la base n'existant pas, tout est généré. */
export type HoloKind =
  | 'smartphone'
  | 'blockchain'
  | 'crispr'
  | 'rocket'
  | 'blackHole'
  | 'mrna'
  | 'neuralChat'
  | 'laserFusion'
  | 'organ'
  | 'gridStorage'
  | 'desalinator'
  | 'quantum'
  | 'tokamak'
  | 'bloodCell'
  | 'carbonRock'
  | 'memory'
  | 'portal'
  | 'crystal';

/** Mots-clés de l'identifiant de la base → forme. L'ordre compte : le premier trouvé gagne. */
const KEYWORDS: readonly (readonly [string, HoloKind])[] = [
  ['iphone', 'smartphone'],
  ['bitcoin', 'blockchain'],
  ['crispr', 'crispr'],
  ['fusee', 'rocket'],
  ['trou_noir', 'blackHole'],
  ['arnm', 'mrna'],
  ['chatgpt', 'neuralChat'],
  ['fusion_ignition', 'laserFusion'],
  ['organe', 'organ'],
  ['stockage', 'gridStorage'],
  ['dessalinisateur', 'desalinator'],
  ['quantique', 'quantum'],
  ['fusion_reseau', 'tokamak'],
  ['sang', 'bloodCell'],
  ['carbone', 'carbonRock'],
  ['memoire', 'memory'],
  ['portail', 'portal']
];

export function holoKindFor(id: string): HoloKind {
  return KEYWORDS.find(([key]) => id.includes(key))?.[1] ?? 'crystal';
}

const TAU = Math.PI * 2;

function roundedRect(out: Segments, w: number, h: number, r: number, z: number): void {
  const pts: P3[] = [];
  const corners: [number, number, number][] = [
    [w / 2 - r, h / 2 - r, 0],
    [-w / 2 + r, h / 2 - r, Math.PI / 2],
    [-w / 2 + r, -h / 2 + r, Math.PI],
    [w / 2 - r, -h / 2 + r, (3 * Math.PI) / 2]
  ];
  for (const [cx, cy, a0] of corners) pts.push(...ellipsePoints([cx, cy, z], r, r, 4, 'z', a0, a0 + Math.PI / 2));
  polyline(out, pts, true);
}

function smartphone(out: Segments): void {
  for (const z of [-0.04, 0.04]) roundedRect(out, 0.56, 1.12, 0.08, z);
  for (const [x, y] of [[0.28, 0.56], [-0.28, 0.56], [-0.28, -0.56], [0.28, -0.56]]) line(out, [x * 0.86, y * 0.93, -0.04], [x * 0.86, y * 0.93, 0.04]);
  roundedRect(out, 0.46, 0.8, 0.02, 0.045);
  ring(out, [0, -0.47, 0.045], 0.04, 12);
  line(out, [-0.06, 0.48, 0.045], [0.06, 0.48, 0.045]);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) boxEdges(out, [-0.16 + i * 0.105, 0.3 - j * 0.13, 0.05], 0.06, 0.06, 0);
}

function bitcoinGlyph(out: Segments, z: number): void {
  line(out, [-0.12, -0.24, z], [-0.12, 0.24, z]);
  arc(out, [-0.02, 0.12, z], 0.12, -Math.PI / 2, Math.PI / 2, 10);
  arc(out, [0, -0.12, z], 0.13, -Math.PI / 2, Math.PI / 2, 10);
  for (const x of [-0.06, 0.02]) for (const s of [-1, 1]) line(out, [x, s * 0.24, z], [x, s * 0.32, z]);
  for (const y of [0.24, 0, -0.25]) line(out, [-0.18, y, z], [y === 0 ? -0.02 : 0, y, z]);
}

function blockchain(out: Segments): void {
  for (const z of [-0.05, 0.05]) ring(out, [0, 0, z], 0.42, 40);
  for (let i = 0; i < 24; i++) {
    const a = (TAU * i) / 24;
    line(out, [Math.cos(a) * 0.42, Math.sin(a) * 0.42, -0.05], [Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.05]);
  }
  bitcoinGlyph(out, 0.06);
  const blocks: P3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (TAU * i) / 6 + 0.3;
    const p: P3 = [Math.cos(a) * 0.7, Math.sin(a) * 0.7, Math.sin(a * 2) * 0.15];
    boxEdges(out, p, 0.14, 0.14, 0.14);
    blocks.push(p);
  }
  polyline(out, blocks, true);
}

function crispr(out: Segments): void {
  const a = helixPoints(0.22, 1.2, 2.2, 0, 80);
  const b = helixPoints(0.22, 1.2, 2.2, Math.PI, 80);
  polyline(out, a);
  polyline(out, b);
  for (let i = 0; i <= 80; i += 4) if (i < 36 || i > 44) line(out, a[i], b[i]);
  sphereWire(out, [0.08, 0, 0], 0.2, 5, 7);
  line(out, [0.3, 0.06, 0.1], [0.5, -0.1, 0.1]);
  line(out, [0.3, -0.06, 0.1], [0.5, 0.1, 0.1]);
}

function rocket(out: Segments): void {
  const profile: [number, number][] = [[0, 0.62], [0.05, 0.52], [0.1, 0.36], [0.12, 0.2], [0.12, -0.5], [0.1, -0.56]];
  revolve(out, profile, 8);
  for (let i = 0; i < 4; i++) {
    const a = (TAU * i) / 4 + Math.PI / 4;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    polyline(out, [[c * 0.12, -0.3, s * 0.12], [c * 0.36, -0.68, s * 0.36], [c * 0.12, -0.48, s * 0.12]]);
    line(out, [c * 0.12, 0.3, s * 0.12], [c * 0.2, 0.32, s * 0.2]);
  }
  for (let i = 0; i < 6; i++) {
    const a = (TAU * i) / 6;
    line(out, [Math.cos(a) * 0.05, -0.56, Math.sin(a) * 0.05], [Math.cos(a) * 0.09, -0.72, Math.sin(a) * 0.09]);
  }
}

function blackHole(out: Segments): void {
  sphereWire(out, [0, 0, 0], 0.16, 5, 8);
  const disk = part((d) => {
    for (const r of [0.26, 0.34, 0.43, 0.53, 0.64]) ring(d, [0, 0, 0], r, 48, 'y');
    for (let i = 0; i < 16; i++) {
      const a = (TAU * i) / 16;
      line(d, [Math.cos(a) * 0.26, 0, Math.sin(a) * 0.26], [Math.cos(a + 0.5) * 0.64, 0, Math.sin(a + 0.5) * 0.64]);
    }
  });
  place(out, disk, { rotation: [0.32, 0, 0] });
  for (const r of [0.22, 0.25]) ring(out, [0, 0, 0], r, 40);
}

function mrna(out: Segments): void {
  sphereWire(out, [0, 0, 0], 0.4, 6, 10);
  const strand = helixPoints(0.14, 0.6, 3, 0, 60).map((p, i): P3 => [p[0], p[1], p[2] + Math.sin(i * 0.5) * 0.03]);
  polyline(out, strand);
  for (let i = 0; i < 14; i++) {
    const a = (TAU * i) / 14;
    const phi = Math.acos(1 - (2 * (i + 0.5)) / 14);
    const dir: P3 = [Math.sin(phi) * Math.cos(a * 3.3), Math.cos(phi), Math.sin(phi) * Math.sin(a * 3.3)];
    const base: P3 = [dir[0] * 0.4, dir[1] * 0.4, dir[2] * 0.4];
    const tip: P3 = [dir[0] * 0.55, dir[1] * 0.55, dir[2] * 0.55];
    line(out, base, tip);
    ring(out, tip, 0.035, 6);
  }
}

function neuralChat(out: Segments): void {
  const layers = [4, 5, 4].map((n, li) =>
    Array.from({ length: n }, (_, k): P3 => [-0.45 + li * 0.45, (k - (n - 1) / 2) * 0.2 - 0.18, 0])
  );
  for (const layer of layers) for (const p of layer) ring(out, p, 0.04, 8);
  for (let li = 0; li < 2; li++) for (const a of layers[li]) for (const b of layers[li + 1]) line(out, a, b);
  const bubble = part((b) => roundedRect(b, 0.7, 0.32, 0.08, 0));
  place(out, bubble, { position: [0.1, 0.52, 0] });
  polyline(out, [[-0.12, 0.36, 0], [-0.2, 0.28, 0], [-0.04, 0.36, 0]]);
  for (const x of [-0.08, 0.1, 0.28]) ring(out, [x, 0.52, 0], 0.025, 6);
}

function laserFusion(out: Segments): void {
  sphereWire(out, [0, 0, 0], 0.62, 4, 8);
  revolve(out, [[0.12, 0.18], [0.14, 0.14], [0.14, -0.14], [0.12, -0.18]], 6);
  sphereWire(out, [0, 0, 0], 0.05, 3, 4);
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    for (const s of [-1, 1]) line(out, [Math.cos(a) * 0.55, s * 0.3, Math.sin(a) * 0.55], [Math.cos(a) * 0.06, s * 0.18, Math.sin(a) * 0.06]);
  }
}

function heartPoints(scale: number, z: number): P3[] {
  return Array.from({ length: 33 }, (_, i): P3 => {
    const t = (TAU * i) / 32;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    return [x * 0.024 * scale, y * 0.024 * scale - 0.1, z];
  });
}

function organ(out: Segments): void {
  const slices = [-0.15, -0.08, 0, 0.08, 0.15].map((z) => heartPoints(Math.cos(z * 6) * 1 + 0.02, z));
  for (const s of slices) polyline(out, s);
  for (let i = 0; i < 32; i += 4) polyline(out, slices.map((s) => s[i]));
  line(out, [-0.45, 0.62, 0], [0.45, 0.62, 0]);
  revolve(out, [[0, 0.32], [0.04, 0.4], [0.06, 0.52], [0.06, 0.62]], 4, [0, 0, 0]);
  for (let i = 0; i < 6; i++) line(out, [0, 0.32, 0], [Math.cos(i) * 0.03, 0.26 - i * 0.02, Math.sin(i) * 0.03]);
}

function lightningBoltOutline(out: Segments, c: P3, s: number): void {
  const pts: P3[] = [[0.05, 0.3], [-0.12, 0], [0, 0], [-0.06, -0.3], [0.14, 0.06], [0.02, 0.06]].map(([x, y]): P3 => [c[0] + x * s, c[1] + y * s, c[2]]);
  polyline(out, pts, true);
}

function gridStorage(out: Segments): void {
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 2; j++) {
      const c: P3 = [-0.4 + i * 0.4, -0.35, -0.15 + j * 0.3];
      boxEdges(out, c, 0.34, 0.3, 0.24);
      for (let k = 1; k < 4; k++) line(out, [c[0] - 0.17 + k * 0.085, c[1] - 0.15, c[2] + 0.12], [c[0] - 0.17 + k * 0.085, c[1] + 0.15, c[2] + 0.12]);
    }
  }
  lightningBoltOutline(out, [0, 0.25, 0], 1.3);
  polyline(out, [[-0.6, -0.2, 0], [-0.6, 0.55, 0], [0.6, 0.55, 0], [0.6, -0.2, 0]]);
}

function desalinator(out: Segments): void {
  const drop: [number, number][] = [[0, 0.32], [0.06, 0.2], [0.14, 0.04], [0.18, -0.08], [0.16, -0.2], [0.08, -0.27], [0, -0.29]];
  revolve(out, drop, 8, [0.12, 0, 0]);
  ring(out, [-0.38, 0.38, 0], 0.12, 20);
  for (let i = 0; i < 10; i++) {
    const a = (TAU * i) / 10;
    line(out, [-0.38 + Math.cos(a) * 0.16, 0.38 + Math.sin(a) * 0.16, 0], [-0.38 + Math.cos(a) * 0.24, 0.38 + Math.sin(a) * 0.24, 0]);
  }
  for (let w = 0; w < 3; w++) {
    polyline(out, Array.from({ length: 25 }, (_, i): P3 => [-0.6 + i * 0.05, -0.45 - w * 0.08 + Math.sin(i * 0.8 + w) * 0.025, 0]));
  }
  const panel = part((p) => boxEdges(p, [0, 0, 0], 0.42, 0.26, 0));
  place(out, panel, { position: [-0.38, -0.05, 0], rotation: [0.9, 0.3, 0] });
}

function quantum(out: Segments): void {
  const radii = [0.42, 0.34, 0.26, 0.18];
  radii.forEach((r, i) => ring(out, [0, 0.45 - i * 0.28, 0], r, 36, 'y'));
  for (let k = 0; k < 6; k++) {
    const a = (TAU * k) / 6;
    polyline(out, radii.map((r, i): P3 => [Math.cos(a) * r, 0.45 - i * 0.28, Math.sin(a) * r]));
  }
  polyline(out, helixPoints(0.1, 0.84, 3, 0, 48).map((p): P3 => [p[0], p[1] + 0.03, p[2]]));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) boxEdges(out, [-0.12 + i * 0.08, -0.5, -0.12 + j * 0.08], 0.05, 0.02, 0.05);
}

function tokamak(out: Segments): void {
  torusWire(out, [0, 0, 0], 0.36, 0.14, 14, 4);
  line(out, [0, -0.3, 0], [0, 0.3, 0]);
  revolve(out, [[0.06, 0.3], [0.06, -0.3]], 6);
  const tower: P3[] = [[0.62, -0.5, 0], [0.7, 0.45, 0], [0.78, -0.5, 0]];
  polyline(out, tower);
  for (let i = 0; i < 4; i++) line(out, [0.64 + i * 0.005, -0.3 + i * 0.22, 0], [0.76 - i * 0.005, -0.3 + i * 0.22, 0]);
  polyline(out, Array.from({ length: 12 }, (_, i): P3 => [0.7 - i * 0.03, 0.4 - Math.sin((i / 11) * Math.PI) * 0.1, 0]));
}

function biconcaveProfile(): [number, number][] {
  return Array.from({ length: 9 }, (_, i) => {
    const r = (i / 8) * 0.22;
    const u = r / 0.22;
    const h = 0.5 * Math.sqrt(Math.max(0, 1 - u * u)) * (0.2 + 2 * u * u - 1.12 * u ** 4) * 0.22;
    return [r, h] as [number, number];
  });
}

function bloodCell(out: Segments): void {
  const top = biconcaveProfile();
  const cell = part((c) => {
    revolve(c, top, 10);
    revolve(c, top.map(([r, h]) => [r, -h] as [number, number]), 10);
  });
  place(out, cell, { position: [0, 0.18, 0], rotation: [1.1, 0, 0.2] });
  place(out, cell, { position: [-0.35, -0.25, 0.1], rotation: [0.4, 0.6, 0], scale: 0.8 });
  place(out, cell, { position: [0.38, -0.2, -0.1], rotation: [0.2, -0.4, 1.2], scale: 0.7 });
  for (const p of [[0.3, 0.42, 0], [-0.38, 0.32, 0.1], [0.05, -0.5, 0]] as P3[]) sphereWire(out, p, 0.05, 3, 4);
}

function hexPrism(out: Segments, c: P3, r: number, h: number): void {
  const bottom = ellipsePoints(c, r, r, 6, 'y');
  const top = bottom.map((p): P3 => [p[0], p[1] + h, p[2]]);
  polyline(out, bottom, true);
  polyline(out, top, true);
  bottom.forEach((p, i) => line(out, p, top[i]));
}

function carbonRock(out: Segments, seed: number): void {
  const rng = createRng(seed);
  for (let i = -2; i <= 2; i++) {
    for (let j = -1; j <= 1; j++) {
      const x = i * 0.2 + (j % 2) * 0.1;
      hexPrism(out, [x, -0.55, j * 0.18], 0.1, range(rng, 0.25, 0.6));
    }
  }
  for (let k = 0; k < 4; k++) {
    const c: P3 = [-0.4 + k * 0.27, 0.25 + Math.sin(k) * 0.15, 0];
    ring(out, c, 0.04, 8);
    ring(out, [c[0] - 0.12, c[1], 0], 0.05, 8);
    ring(out, [c[0] + 0.12, c[1], 0], 0.05, 8);
    line(out, [c[0] - 0.07, c[1], 0], [c[0] - 0.04, c[1], 0]);
    line(out, [c[0] + 0.04, c[1], 0], [c[0] + 0.07, c[1], 0]);
  }
}

function memory(out: Segments, seed: number): void {
  const rng = createRng(seed);
  for (const s of [-1, 1]) {
    const lobe = part((l) => sphereWire(l, [0, 0, 0], 0.3, 6, 8));
    place(out, lobe, { position: [s * 0.16, 0.05, 0], rotation: [0, 0, 0], scale: 1 });
  }
  for (let g = 0; g < 7; g++) {
    const y = -0.15 + g * 0.06;
    polyline(out, Array.from({ length: 20 }, (_, i): P3 => {
      const a = -Math.PI / 2 + (i / 19) * Math.PI;
      return [Math.sin(a) * 0.46, y + Math.sin(i * 1.3 + g) * 0.03, Math.cos(a) * 0.34];
    }));
  }
  boxEdges(out, [0, 0.42, 0], 0.16, 0.04, 0.12);
  for (let k = 0; k < 8; k++) {
    const a = range(rng, 0, TAU);
    line(out, [0, 0.4, 0], [Math.cos(a) * range(rng, 0.2, 0.45), 0.2 + range(rng, -0.2, 0.15), Math.sin(a) * 0.3]);
  }
}

function portal(out: Segments): void {
  for (const r of [0.6, 0.52, 0.44]) ring(out, [0, 0, 0], r, 48);
  for (let arm = 0; arm < 5; arm++) {
    const a0 = (TAU * arm) / 5;
    polyline(out, Array.from({ length: 30 }, (_, i): P3 => {
      const t = i / 29;
      const r = 0.42 * (1 - t) + 0.02;
      return [Math.cos(a0 + t * 4) * r, Math.sin(a0 + t * 4) * r, -t * 0.25];
    }));
  }
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8;
    line(out, [Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0], [Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0]);
  }
}

function crystal(out: Segments): void {
  const pts: P3[] = [[0, 0.5, 0], [0.3, 0, 0], [0, 0, 0.3], [-0.3, 0, 0], [0, 0, -0.3], [0, -0.5, 0]];
  for (let i = 1; i <= 4; i++) {
    line(out, pts[0], pts[i]);
    line(out, pts[5], pts[i]);
    line(out, pts[i], pts[(i % 4) + 1]);
  }
}

const BUILDERS: Record<HoloKind, (out: Segments, seed: number) => void> = {
  smartphone,
  blockchain,
  crispr,
  rocket,
  blackHole,
  mrna,
  neuralChat,
  laserFusion,
  organ,
  gridStorage,
  desalinator,
  quantum,
  tokamak,
  bloodCell,
  carbonRock,
  memory,
  portal,
  crystal
};

export const HOLO_KINDS = Object.keys(BUILDERS) as HoloKind[];

/** Forme filaire normalisée (taille maximale `size`, centrée) d'une invention. */
export function buildHoloShape(id: string, size = 1.2): Segments {
  const out: Segments = [];
  BUILDERS[holoKindFor(id)](out, hashString(id));
  return normalizeShape(out, size);
}

export function buildHoloShapeOfKind(kind: HoloKind, size = 1.2): Segments {
  const out: Segments = [];
  BUILDERS[kind](out, hashString(kind));
  return normalizeShape(out, size);
}
