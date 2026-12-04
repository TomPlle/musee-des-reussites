import * as THREE from 'three';
import { createRng, range } from '../../core/rng';
import {
  benchPlacements,
  bollardPlacements,
  crossingStripes,
  lampPlacements,
  laneDashes,
  STREET,
  treePlacements,
  type Placement
} from '../../core/streetLayout';
import { metricPlane } from '../surfaces';
import { textTexture } from '../textures';
import { instanced, matrixAt, metricBox, placed } from './kit';
import type { ExteriorMaterials } from './materials';

/** Emplacement du totem (doit correspondre à son obstacle dans core/collision). */
const TOTEM = Object.freeze({ x: 8.9, z: STREET.curbNear - 1.1 });
const ROAD_WIDTH = STREET.curbFar - STREET.curbNear;
const LENGTH = STREET.halfLength * 2;

function ground(material: THREE.Material, x0: number, x1: number, z0: number, z1: number, y: number): THREE.Mesh {
  const mesh = new THREE.Mesh(metricPlane(x1 - x0, z1 - z0), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  mesh.receiveShadow = true;
  return mesh;
}

/** Sols : parvis dallé, trottoirs, bordures et chaussée en enrobé (PBR). */
function surfaces(m: ExteriorMaterials): THREE.Group {
  const g = new THREE.Group();
  const L = STREET.halfLength;
  g.add(
    ground(m.sidewalk, -L, L, -4, STREET.curbNear, STREET.level),
    ground(m.plaza, -STREET.hullHalfWidth, STREET.hullHalfWidth, 0, STREET.curbNear - 0.6, STREET.level + 0.001),
    ground(m.asphalt, -L, L, STREET.curbNear, STREET.curbFar, STREET.roadLevel),
    ground(m.sidewalk, -L, L, STREET.curbFar, STREET.farFrontZ + 0.2, STREET.level)
  );
  const curbHeight = STREET.level - STREET.roadLevel;
  for (const z of [STREET.curbNear - 0.13, STREET.curbFar + 0.13]) {
    const curb = new THREE.Mesh(metricBox(LENGTH, curbHeight + 0.02, 0.26), m.paint);
    curb.position.set(0, STREET.roadLevel + curbHeight / 2, z);
    curb.receiveShadow = true;
    g.add(curb);
  }
  return g;
}

/** Marquages au sol instanciés : passage piéton face aux marches, axe discontinu. */
function markings(m: ExteriorMaterials): THREE.Group {
  const g = new THREE.Group();
  const flat = (w: number, d: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
  const y = STREET.roadLevel + 0.004;
  const stripes = crossingStripes().map((x) => matrixAt(x, y, (STREET.curbNear + STREET.curbFar) / 2));
  const dashes = laneDashes().map((x) => matrixAt(x, y, (STREET.curbNear + STREET.curbFar) / 2));
  g.add(instanced(flat(0.4, ROAD_WIDTH - 0.8), m.paint, stripes, false), instanced(flat(3, 0.12), m.paint, dashes, false));
  return g;
}

/** Lampadaires LED contemporains : mât, crosse, tête plate, diffuseur lumineux (4 maillages instanciés). */
function lamps(m: ExteriorMaterials, places: readonly Placement[]): THREE.Group {
  const g = new THREE.Group();
  const y = STREET.level;
  const pole = new THREE.CylinderGeometry(0.06, 0.1, 6.2, 14).translate(0, 3.1, 0);
  const arm = new THREE.BoxGeometry(0.08, 0.07, 1.5);
  const head = new THREE.BoxGeometry(0.34, 0.09, 0.95);
  const diffuser = new THREE.BoxGeometry(0.26, 0.012, 0.82);
  g.add(
    instanced(pole, m.darkMetal, placed(places, y)),
    instanced(arm, m.darkMetal, placed(places, y, new THREE.Vector3(0, 6.12, 0.72))),
    instanced(head, m.darkMetal, placed(places, y, new THREE.Vector3(0, 6.1, 1.45))),
    instanced(diffuser, m.ledWarm, placed(places, y, new THREE.Vector3(0, 6.05, 1.45)), false)
  );
  return g;
}

/** Arbres d'alignement : jardinières en béton, troncs et houppiers instanciés. */
function trees(m: ExteriorMaterials, places: readonly Placement[]): THREE.Group {
  const g = new THREE.Group();
  const rng = createRng(7);
  const planters = places.filter((p) => p.z < STREET.curbNear);
  const canopy: THREE.Matrix4[] = [];
  for (const p of places) {
    const base = STREET.level + (p.z < STREET.curbNear ? 0.5 : 0);
    for (let i = 0; i < 4; i++) {
      const s = range(rng, 1.1, 1.6);
      canopy.push(matrixAt(p.x + range(rng, -0.7, 0.7), base + 3.4 + range(rng, 0, 1.3), p.z + range(rng, -0.7, 0.7), range(rng, 0, 6), { x: s, y: s * 0.85, z: s }));
    }
  }
  const trunks = places.map((p) => matrixAt(p.x, STREET.level + (p.z < STREET.curbNear ? 0.5 : 0), p.z));
  g.add(
    instanced(metricBox(2.4, 0.5, 2.4), m.sidewalk, planters.map((p) => matrixAt(p.x, STREET.level + 0.25, p.z))),
    instanced(new THREE.CylinderGeometry(0.1, 0.16, 3.6, 10).translate(0, 1.8, 0), m.bark, trunks),
    instanced(new THREE.IcosahedronGeometry(1, 2), m.foliage, canopy)
  );
  return g;
}

/** Bancs (piètement béton, assise en bois) et potelets à anneau LED. */
function furniture(m: ExteriorMaterials): THREE.Group {
  const g = new THREE.Group();
  const benches = benchPlacements();
  const y = STREET.level;
  const legs = [-0.75, 0.75].flatMap((dx) => placed(benches, y, new THREE.Vector3(dx, 0.2, 0)));
  const bollards = bollardPlacements();
  g.add(
    instanced(metricBox(0.3, 0.4, 0.5), m.sidewalk, legs),
    instanced(metricBox(1.9, 0.07, 0.56), m.wood, placed(benches, y, new THREE.Vector3(0, 0.435, 0))),
    instanced(new THREE.CylinderGeometry(0.08, 0.09, 0.9, 12).translate(0, 0.45, 0), m.darkMetal, placed(bollards, y)),
    instanced(new THREE.CylinderGeometry(0.083, 0.083, 0.04, 12), m.ledTeal, placed(bollards, y, new THREE.Vector3(0, 0.8, 0)), false)
  );
  return g;
}

/** Totem d'information numérique (2026) à l'entrée du parvis. */
function totem(m: ExteriorMaterials): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(metricBox(0.7, 2.3, 0.16), m.darkMetal);
  body.position.set(0, 1.15, 0);
  const screen = textTexture(
    [
      { text: 'MUSÉE', font: '700 64px "Segoe UI", sans-serif', color: '#38e8e1', y: 0.18 },
      { text: 'des Réussites', font: '600 40px "Segoe UI", sans-serif', color: '#e8f6ff', y: 0.3 },
      { text: '2006 – 2046', font: '36px "Fira Code", Consolas, monospace', color: '#9fdcff', y: 0.42 },
      { text: 'Ouvert ce soir', font: '30px "Segoe UI", sans-serif', color: '#c8ffd9', y: 0.62 },
      { text: '→ Entrée', font: '600 36px "Segoe UI", sans-serif', color: '#ffffff', y: 0.82 }
    ],
    256,
    720,
    '#071820'
  );
  const display = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 1.9), new THREE.MeshBasicMaterial({ map: screen, toneMapped: false, color: 0xbfcfd8 }));
  display.position.set(0, 1.2, 0.081);
  g.add(body, display);
  g.position.set(TOTEM.x, STREET.level, TOTEM.z);
  g.rotation.y = -0.55;
  return g;
}

/** Rue urbaine de 2026, limitée à ce que cadre la caméra extérieure. */
export function buildStreet(m: ExteriorMaterials): THREE.Group {
  const g = new THREE.Group();
  g.name = 'rue-2026';
  g.add(surfaces(m), markings(m), lamps(m, lampPlacements()), trees(m, treePlacements()), furniture(m), totem(m));
  return g;
}

/** Projecteurs réels sous les deux lampadaires qui encadrent le passage piéton. */
export function streetLights(): THREE.Group {
  const g = new THREE.Group();
  for (const p of lampPlacements().filter((l) => Math.abs(l.x) < 7)) {
    const spot = new THREE.SpotLight(0xffe6c2, 40, 16, 1.0, 0.85, 1.6);
    spot.position.set(p.x, STREET.level + 6.0, p.z + 1.45);
    spot.target.position.set(p.x, STREET.level, p.z + 1.6);
    g.add(spot, spot.target);
  }
  return g;
}
