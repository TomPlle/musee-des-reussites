import * as THREE from 'three';
import { buildBodyMesh, buildBodyWireframe } from '../core/bodyMesh';
import type { BodySurface } from '../core/bodySurface';
import { occluderFor, toGeometry } from './geometry';
import { PALETTE, type MaterialKit } from './materials';

/** Coque de carrosserie : peinture + vitrages découpés au shader + maillage quad + pré-passe. */
export function buildBodyShell(surface: BodySurface, kit: MaterialKit): { group: THREE.Group; paint: THREE.Mesh } {
  const data = buildBodyMesh(surface, { rings: 160 });
  const geometry = toGeometry(data, { aParam: { array: data.params, size: 3 } });

  const group = new THREE.Group();
  group.name = 'body';
  const paint = new THREE.Mesh(geometry, kit.paint({ color: PALETTE.deepBlue, withGlass: true }));
  group.add(paint);
  group.add(occluderFor(geometry, kit, true));

  const wire = new THREE.BufferGeometry();
  wire.setAttribute('position', new THREE.BufferAttribute(buildBodyWireframe(data, 4, 2), 3));
  group.add(new THREE.LineSegments(wire, kit.line({ color: PALETTE.cyan, opacity: 0.2, wire: true })));
  return { group, paint };
}
