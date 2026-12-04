import type { BodySurface, Side } from './bodySurface';
import { SECTION_LAST_T } from './bodySurface';
import { lerp, type Vec3 } from './math';

/** Données brutes d'un maillage (prêtes pour un BufferGeometry, sans dépendre de Three.js). */
export interface MeshData {
  readonly positions: Float32Array;
  readonly indices: Uint32Array;
}

export interface BodyMeshData extends MeshData {
  /** (z, t, côté) par sommet : utilisé par le shader pour découper les vitrages. */
  readonly params: Float32Array;
  readonly ringCount: number;
  readonly ringSize: number;
  readonly halfT: readonly number[];
}

export interface BodyMeshOptions {
  readonly rings?: number;
  /** Nombre d'échantillons par segment de la demi-section (10 segments). */
  readonly segmentSamples?: readonly number[];
}

export const DEFAULT_SEGMENT_SAMPLES: readonly number[] = [3, 3, 3, 4, 4, 3, 4, 6, 5, 4];

/** Valeurs de t (croissantes de 0 à 10) d'une demi-section échantillonnée. */
export function halfSectionTs(segmentSamples: readonly number[] = DEFAULT_SEGMENT_SAMPLES): number[] {
  if (segmentSamples.length !== SECTION_LAST_T) {
    throw new Error(`Il faut ${SECTION_LAST_T} densités de segment.`);
  }
  const ts: number[] = [];
  segmentSamples.forEach((samples, seg) => {
    for (let k = 0; k < samples; k++) ts.push(seg + k / samples);
  });
  ts.push(SECTION_LAST_T);
  return ts;
}

/** Stations longitudinales de l'avant vers l'arrière, resserrées aux extrémités arrondies. */
export function ringStations(count: number, frontZ: number, rearZ: number): number[] {
  const zs: number[] = [];
  for (let i = 0; i < count; i++) {
    const u = i / (count - 1);
    const eased = 0.5 - 0.5 * Math.cos(Math.PI * u);
    zs.push(lerp(frontZ, rearZ, 0.45 * u + 0.55 * eased));
  }
  return zs;
}

/** Parcours d'une section complète : droite du dessous vers le toit, puis gauche du toit vers le dessous. */
export function ringLayout(halfT: readonly number[]): { t: number; side: Side }[] {
  const right = halfT.map((t) => ({ t, side: 1 as Side }));
  const left: { t: number; side: Side }[] = [];
  for (let j = halfT.length - 2; j >= 1; j--) left.push({ t: halfT[j], side: -1 });
  return [...right, ...left];
}

/**
 * Maillage fermé de la carrosserie : sections lissées + faces avant et arrière bombées.
 * Le sens des triangles est cohérent (normales vers l'extérieur) pour un ombrage sans couture.
 */
export function buildBodyMesh(surface: BodySurface, options: BodyMeshOptions = {}): BodyMeshData {
  const ringCount = options.rings ?? 150;
  const halfT = halfSectionTs(options.segmentSamples);
  const layout = ringLayout(halfT);
  const ringSize = layout.length;
  const zs = ringStations(ringCount, surface.spec.frontZ, surface.spec.rearZ);

  const vertexCount = ringCount * ringSize + 2;
  const positions = new Float32Array(vertexCount * 3);
  const params = new Float32Array(vertexCount * 3);

  let v = 0;
  const pushVertex = (p: Vec3, z: number, t: number, side: number): void => {
    positions.set([p.x, p.y, p.z], v * 3);
    params.set([z, t, side], v * 3);
    v++;
  };

  for (const z of zs) {
    for (const { t, side } of layout) pushVertex(surface.point(z, t, side), z, t, side);
  }
  const frontCenter = v;
  pushVertex(surface.fasciaCenter(1), surface.spec.frontZ, -1, 1);
  const rearCenter = v;
  pushVertex(surface.fasciaCenter(-1), surface.spec.rearZ, -1, 1);

  const indices = buildBodyIndices(ringCount, ringSize, frontCenter, rearCenter);
  return { positions, params, indices, ringCount, ringSize, halfT };
}

function buildBodyIndices(ringCount: number, ringSize: number, frontCenter: number, rearCenter: number): Uint32Array {
  const idx: number[] = [];
  for (let i = 0; i < ringCount - 1; i++) {
    for (let j = 0; j < ringSize; j++) {
      const jn = (j + 1) % ringSize;
      const a = i * ringSize + j;
      const b = i * ringSize + jn;
      const c = (i + 1) * ringSize + j;
      const d = (i + 1) * ringSize + jn;
      idx.push(a, c, b, b, c, d);
    }
  }
  const lastRing = (ringCount - 1) * ringSize;
  for (let j = 0; j < ringSize; j++) {
    const jn = (j + 1) % ringSize;
    idx.push(frontCenter, j, jn);
    idx.push(rearCenter, lastRing + jn, lastRing + j);
  }
  return Uint32Array.from(idx);
}

/**
 * Maillage « quad » holographique : une section sur `ringStep` et une génératrice sur `sampleStep`.
 * Le soubassement (t < 2) est omis pour garder une silhouette lisible.
 */
export function buildBodyWireframe(mesh: BodyMeshData, ringStep: number, sampleStep: number): Float32Array {
  const { positions, params, ringCount, ringSize } = mesh;
  const out: number[] = [];
  const visible = (vi: number): boolean => params[vi * 3 + 1] >= 2;
  const pushSeg = (a: number, b: number): void => {
    out.push(positions[a * 3], positions[a * 3 + 1], positions[a * 3 + 2]);
    out.push(positions[b * 3], positions[b * 3 + 1], positions[b * 3 + 2]);
  };

  for (let i = 0; i < ringCount; i++) {
    for (let j = 0; j < ringSize; j++) {
      const a = i * ringSize + j;
      const jn = i * ringSize + ((j + 1) % ringSize);
      if (i % ringStep === 0 && visible(a) && visible(jn)) pushSeg(a, jn);
      const below = a + ringSize;
      if (i < ringCount - 1 && j % sampleStep === 0 && visible(a)) pushSeg(a, below);
    }
  }
  return Float32Array.from(out);
}

/** Point de la surface décalé le long de la normale (pour poser lignes, feux et décors sans z-fighting). */
export function offsetPoint(surface: BodySurface, z: number, t: number, side: Side, offset: number): Vec3 {
  const p = surface.point(z, t, side);
  const n = surface.normal(z, t, side);
  return { x: p.x + n.x * offset, y: p.y + n.y * offset, z: p.z + n.z * offset };
}

export type ParamPoint = readonly [z: number, t: number];

/**
 * Projette une polyligne de l'espace (z, t) sur la carrosserie.
 * Chaque segment est subdivisé pour épouser les courbures.
 */
export function projectParamPath(
  surface: BodySurface,
  path: readonly ParamPoint[],
  side: Side,
  offset = 0.004,
  subdivisions = 8
): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [z0, t0] = path[i];
    const [z1, t1] = path[i + 1];
    for (let k = 0; k < subdivisions; k++) {
      const u = k / subdivisions;
      out.push(offsetPoint(surface, lerp(z0, z1, u), lerp(t0, t1, u), side, offset));
    }
  }
  const [zl, tl] = path[path.length - 1];
  out.push(offsetPoint(surface, zl, tl, side, offset));
  return out;
}

export interface PatchData extends MeshData {
  readonly uvs: Float32Array;
}

/**
 * Pièce conforme à la carrosserie (décor, optique, ouïe) définie par 4 coins (z, t) :
 * c00 → c10 suit u, c00 → c01 suit v. Interpolation bilinéaire dans l'espace paramétrique.
 */
export function buildSurfacePatch(
  surface: BodySurface,
  corners: readonly [ParamPoint, ParamPoint, ParamPoint, ParamPoint],
  side: Side,
  segments: readonly [number, number],
  offset: number
): PatchData {
  const [c00, c10, c01, c11] = corners;
  const [nu, nv] = segments;
  const positions: number[] = [];
  const uvs: number[] = [];
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const z = lerp(lerp(c00[0], c10[0], u), lerp(c01[0], c11[0], u), v);
      const t = lerp(lerp(c00[1], c10[1], u), lerp(c01[1], c11[1], u), v);
      const p = offsetPoint(surface, z, t, side, offset);
      positions.push(p.x, p.y, p.z);
      uvs.push(u, v);
    }
  }
  const indices: number[] = [];
  const row = nu + 1;
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * row + i;
      indices.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
    }
  }
  return {
    positions: Float32Array.from(positions),
    uvs: Float32Array.from(uvs),
    indices: Uint32Array.from(indices)
  };
}
