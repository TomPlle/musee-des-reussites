import * as THREE from 'three';
import type { MeshData } from '../core/bodyMesh';
import type { Vec3 } from '../core/math';
import type { MaterialKit } from './materials';

/** Convertit des données de maillage pures en BufferGeometry Three.js. */
export function toGeometry(data: MeshData, extra: Record<string, { array: Float32Array; size: number }> = {}): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
  for (const [name, attr] of Object.entries(extra)) {
    geo.setAttribute(name, new THREE.BufferAttribute(attr.array, attr.size));
  }
  geo.setIndex(new THREE.BufferAttribute(data.indices, 1));
  geo.computeVertexNormals();
  return geo;
}

export function toVector3(p: Vec3): THREE.Vector3 {
  return new THREE.Vector3(p.x, p.y, p.z);
}

/** Polyligne continue. */
export function polyline(points: readonly Vec3[], material: THREE.Material, closed = false): THREE.Line {
  const geo = new THREE.BufferGeometry().setFromPoints(points.map(toVector3));
  return closed ? new THREE.LineLoop(geo, material) : new THREE.Line(geo, material);
}

/** Tube lumineux lissé passant par des points. */
export function glowTube(points: readonly Vec3[], radius: number, material: THREE.Material, closed = false): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points.map(toVector3), closed, 'centripetal');
  const segments = Math.max(16, points.length * 4);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, segments, radius, 6, closed), material);
}

/**
 * Ajoute une pièce holographique : coque translucide + arêtes vives + (option) pré-passe de profondeur.
 * La pré-passe rend la pièce « solide » quand le mode rayons X est désactivé.
 */
export function holoPart(
  geometry: THREE.BufferGeometry,
  kit: MaterialKit,
  opts: { shell?: THREE.Material | null; edges?: THREE.Material | null; edgeAngle?: number; occlude?: boolean } = {}
): THREE.Group {
  const group = new THREE.Group();
  if (opts.shell) group.add(new THREE.Mesh(geometry, opts.shell));
  if (opts.edges) {
    group.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry, opts.edgeAngle ?? 20), opts.edges));
  }
  if (opts.occlude) group.add(occluderFor(geometry, kit, false));
  return group;
}

export function occluderFor(geometry: THREE.BufferGeometry, kit: MaterialKit, withGlass: boolean): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, kit.occluder(withGlass));
  mesh.userData.occluder = true;
  mesh.renderOrder = -1;
  return mesh;
}

/** Miroir gauche/droite d'un objet construit pour le côté droit. */
export function mirrored<T extends THREE.Object3D>(build: (side: 1 | -1) => T): THREE.Group {
  const group = new THREE.Group();
  group.add(build(1), build(-1));
  return group;
}
