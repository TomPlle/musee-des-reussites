import * as THREE from 'three';
import type { Vec2, Vec3 } from '../core/math';
import { buildZRayGrid, type Culling, type ZRayGrid } from '../core/rayGrid';

export interface SurfaceHit {
  readonly point: Vec3;
  readonly normal: Vec3;
}

/**
 * Projette des tracés 2D (vue de face ou de dos) sur la carrosserie par lancer de rayon.
 * Permet de dessiner calandre, optiques et feux comme sur une planche de style, puis de les « plaquer ».
 */
/** Triangles de la carrosserie en coordonnées monde (9 nombres par triangle). */
function worldTriangles(target: THREE.Mesh): Float32Array {
  const geometry = target.geometry.index ? target.geometry.toNonIndexed() : target.geometry;
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  const out = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(target.matrixWorld);
    out.set([v.x, v.y, v.z], i * 3);
  }
  return out;
}

function cullingOf(material: THREE.Material | THREE.Material[]): Culling {
  const side = Array.isArray(material) ? material[0].side : material.side;
  if (side === THREE.FrontSide) return 1;
  return side === THREE.BackSide ? -1 : 0;
}

export function createFrontBackProjector(target: THREE.Mesh) {
  target.updateMatrixWorld(true);
  // Grille d'accélération : des milliers de rayons ne testent chacun que quelques triangles.
  const grid: ZRayGrid = buildZRayGrid(worldTriangles(target), cullingOf(target.material));

  /** end = 1 : face avant (rayon vers -z), end = -1 : face arrière (rayon vers +z). */
  function hit(p: Vec2, end: 1 | -1): SurfaceHit | null {
    const first = grid.cast(p.x, p.y, end);
    if (!first) return null;
    const n = new THREE.Vector3(first.normal.x, first.normal.y, first.normal.z);
    if (n.z * end < 0) n.negate();
    return { point: new THREE.Vector3(first.point.x, first.point.y, first.point.z), normal: n };
  }

  function project(p: Vec2, end: 1 | -1, offset: number): THREE.Vector3 | null {
    const h = hit(p, end);
    if (!h) return null;
    return new THREE.Vector3(h.point.x + h.normal.x * offset, h.point.y + h.normal.y * offset, h.point.z + h.normal.z * offset);
  }

  /** Projette un tracé en le subdivisant (ignore les points hors silhouette). */
  function projectPath(path: readonly Vec2[], end: 1 | -1, offset: number, subdivisions = 6): THREE.Vector3[] {
    const out: THREE.Vector3[] = [];
    for (let i = 0; i < path.length; i++) {
      const a = path[i];
      const b = path[i + 1];
      const steps = b ? subdivisions : 1;
      for (let k = 0; k < steps; k++) {
        const u = k / steps;
        const q = b ? { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u } : a;
        const v = project(q, end, offset);
        if (v) out.push(v);
      }
    }
    return out;
  }

  /** Surface pleine (triangulée en 2D puis subdivisée) épousant la carrosserie. */
  function projectFill(outline: readonly Vec2[], end: 1 | -1, offset: number, levels = 3): THREE.BufferGeometry {
    const contour = outline.map((p) => new THREE.Vector2(p.x, p.y));
    let triangles: Vec2[][] = THREE.ShapeUtils.triangulateShape(contour, []).map((tri) => tri.map((i) => outline[i]));
    for (let l = 0; l < levels; l++) triangles = triangles.flatMap(splitTriangle);
    const positions: number[] = [];
    for (const tri of triangles) {
      for (const p of tri) {
        const v = project(p, end, offset) ?? new THREE.Vector3(p.x, p.y, 0);
        positions.push(v.x, v.y, v.z);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    return geo;
  }

  return { hit, project, projectPath, projectFill };
}

export type FrontBackProjector = ReturnType<typeof createFrontBackProjector>;

function splitTriangle([a, b, c]: Vec2[]): Vec2[][] {
  const mid = (p: Vec2, q: Vec2): Vec2 => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const ab = mid(a, b);
  const bc = mid(b, c);
  const ca = mid(c, a);
  return [
    [a, ab, ca],
    [ab, b, bc],
    [ca, bc, c],
    [ab, bc, ca]
  ];
}
