import * as THREE from 'three';
import { DOORWAY } from '../core/layout';
import { STREET } from '../core/streetLayout';
import { doorAngle } from '../core/tour';
import { buildCity, buildHull, buildSky } from './exterior/city';
import { buildFacade } from './exterior/facade';
import { instanced, matrixAt } from './exterior/kit';
import type { ExteriorMaterials } from './exterior/materials';
import { buildStreet, streetLights } from './exterior/street';

/**
 * Entrée du musée : portes monumentales (toujours présentes, vues aussi de l'intérieur) et
 * décor extérieur (rue, façade, ville, ciel) masqué dès que les portes sont refermées.
 */
export interface EntranceView {
  readonly doors: THREE.Group;
  readonly exterior: THREE.Group;
  readonly lights: THREE.Group;
  /** Ouverture des vantaux, de 0 (fermés) à 1 (grands ouverts). */
  setOpenness(k: number): void;
  /** Masque le décor extérieur (rendu et ombres) sans recompiler les shaders : les lumières sont seulement éteintes. */
  setExteriorVisible(visible: boolean): void;
  update(time: number): void;
}

const LEAF = Object.freeze({ width: DOORWAY.width / 2 - 0.02, height: DOORWAY.height - 0.02, depth: 0.12 });

/** Caissons en relief et clous de bronze, sur les deux faces du vantail (instanciés). */
function leafOrnaments(m: ExteriorMaterials, cx: number): THREE.Group {
  const g = new THREE.Group();
  const panels: THREE.Matrix4[] = [];
  const studs: THREE.Matrix4[] = [];
  for (const face of [-1, 1]) {
    const z = face * (LEAF.depth / 2 + 0.02);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 2; col++) panels.push(matrixAt(cx + (col - 0.5) * 0.72, 0.62 + row * 0.86, z));
    }
    for (const y of [0.18, 1.05, 1.91, 2.77, 3.62]) {
      for (let i = 0; i < 6; i++) studs.push(matrixAt(cx - 0.65 + i * 0.26, y, z + face * 0.01));
    }
  }
  g.add(instanced(new THREE.BoxGeometry(0.56, 0.66, 0.04), m.bronze, panels), instanced(new THREE.SphereGeometry(0.022, 8, 6), m.gold, studs, false));
  return g;
}

/** Un vantail de bronze pivotant sur ses gonds (x = ±largeur/2). */
function doorLeaf(side: -1 | 1, m: ExteriorMaterials): THREE.Group {
  const hinge = new THREE.Group();
  hinge.position.set(side * (DOORWAY.width / 2), 0, 0.02);
  const cx = -side * (LEAF.width / 2);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(LEAF.width, LEAF.height, LEAF.depth), m.bronze);
  leaf.position.set(cx, LEAF.height / 2, 0);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 10, 32), m.gold);
  ring.position.set(-side * (LEAF.width - 0.22), 1.4, LEAF.depth / 2 + 0.05);
  hinge.add(leaf, ring, leafOrnaments(m, cx));
  hinge.traverse((o) => (o.castShadow = o.receiveShadow = true));
  return hinge;
}

/** Éclairage nocturne : lune (ombres douces), projecteurs rasants sur la façade, halo de l'entrée. */
function exteriorLights(): THREE.Group {
  const g = new THREE.Group();
  const moon = new THREE.DirectionalLight(0xaebcff, 0.45);
  moon.position.set(-18, 30, 34);
  moon.target.position.set(0, 0, 4);
  moon.castShadow = true;
  Object.assign(moon.shadow.camera, { left: -24, right: 24, top: 20, bottom: -14, near: 5, far: 90 });
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.radius = 5;
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.03;
  g.add(moon, moon.target);
  for (const s of [-1, 1]) {
    const spot = new THREE.SpotLight(0xffe2b8, 50, 32, 0.7, 0.8, 1.3);
    spot.position.set(s * 7.4, STREET.level + 0.3, 8.2);
    spot.target.position.set(s * 5.2, 4.2, 0.5);
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.radius = 4;
    spot.shadow.bias = -0.0006;
    spot.shadow.normalBias = 0.02;
    g.add(spot, spot.target);
  }
  const glow = new THREE.PointLight(0xffd9a8, 1.5, 10, 1.6);
  glow.position.set(0, 2.2, 3.2);
  g.add(glow, streetLights());
  return g;
}

export function buildEntrance(m: ExteriorMaterials, env: THREE.Texture): EntranceView {
  const left = doorLeaf(-1, m);
  const right = doorLeaf(1, m);
  const doors = new THREE.Group();
  doors.name = 'portes-monumentales';
  doors.add(left, right);

  const exterior = new THREE.Group();
  exterior.name = 'exterieur';
  exterior.add(buildFacade(m), buildStreet(m), buildCity(env), buildHull(m), buildSky());
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(DOORWAY.width, DOORWAY.height),
    new THREE.MeshBasicMaterial({ color: 0xffe9c4, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  glow.position.set(0, DOORWAY.height / 2, -0.25);
  exterior.add(glow);

  const lights = exteriorLights();
  const baseIntensity = new Map<THREE.Light, number>();
  lights.traverse((o) => o instanceof THREE.Light && baseIntensity.set(o, o.intensity));
  let opening = 0;
  return {
    doors,
    exterior,
    lights,
    setOpenness(k) {
      const angle = doorAngle(k);
      left.rotation.y = angle;
      right.rotation.y = -angle;
      opening = k;
    },
    setExteriorVisible(visible) {
      exterior.visible = visible;
      for (const [light, intensity] of baseIntensity) light.intensity = visible ? intensity : 0;
    },
    update(time) {
      (glow.material as THREE.MeshBasicMaterial).opacity = Math.min(opening * 1.5, 1) * (0.11 + 0.02 * Math.sin(time * 3));
    }
  };
}
