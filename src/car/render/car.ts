import * as THREE from 'three';
import type { BodySurface } from '../core/bodySurface';
import { buildFrontAero, buildRearWing } from './aero';
import { buildBodyShell } from './body';
import { buildFascias } from './fascia';
import { buildInterior } from './interior';
import type { MaterialKit } from './materials';
import { createFrontBackProjector } from './projector';
import { buildSideTrim } from './trim';
import { buildWheels } from './wheels';

export interface CarRig {
  readonly root: THREE.Group;
  readonly spinningWheels: readonly THREE.Object3D[];
  /** Pré-passes de profondeur (désactivées en mode rayons X). */
  readonly occluders: readonly THREE.Object3D[];
}

/** Assemble la Toyota AE2500 GTV complète, entièrement générée par le code. */
export function buildCar(surface: BodySurface, kit: MaterialKit): THREE.Group {
  const car = new THREE.Group();
  car.name = 'toyota-ae2500-gtv';
  const body = buildBodyShell(surface, kit);
  const projector = createFrontBackProjector(body.paint);
  car.add(
    body.group,
    buildFascias(surface, projector, kit),
    buildSideTrim(surface, kit),
    buildFrontAero(surface, kit),
    buildRearWing(kit),
    buildInterior(kit),
    buildWheels(surface.spec, kit)
  );
  return car;
}

/** Repère les éléments animés d'une instance (original ou copie miroir). */
export function rigFor(root: THREE.Group): CarRig {
  const spinningWheels: THREE.Object3D[] = [];
  const occluders: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (o.userData.spin) spinningWheels.push(o);
    if (o.userData.occluder) occluders.push(o);
  });
  return { root, spinningWheels, occluders };
}

/** Copie miroir sous le plancher du socle : reflet partageant géométries et matériaux. */
export function buildReflection(car: THREE.Group): THREE.Group {
  const mirror = car.clone(true);
  mirror.name = 'reflection';
  mirror.scale.y = -1;
  return mirror;
}
