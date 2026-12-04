import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DOORWAY, FACADE } from '../../core/layout';
import { entasis, flutedRadius, STREET } from '../../core/streetLayout';
import { wallWithDoorway } from '../surfaces';
import { engravingMaps } from './engraving';
import { corniceProfile, enableShadows, instanced, matrixAt, metricBox, moulding } from './kit';
import type { ExteriorMaterials } from './materials';

/** Cotes verticales de l'ordre monumental (sol du musée = 0). */
const ORDER = Object.freeze({
  baseTop: 0.42,
  shaftTop: 6.12,
  capitalTop: 6.62,
  architraveTop: 7.2,
  friezeTop: 8.2,
  dentilTop: 8.36,
  corniceTop: 8.9,
  pedimentRise: 2.1
});
const PORTICO_HALF = STREET.stylobateHalfWidth + 0.5;
const FRONT = 2.35;
export const INSCRIPTION = "MUSÉE DES RÉUSSITES DE L'HUMANITÉ • 2006 – 2046";

/** Fût cannelé (24 cannelures, galbe) : une géométrie partagée par les 6 colonnes. */
function flutedShaft(): THREE.BufferGeometry {
  const height = ORDER.shaftTop - ORDER.baseTop;
  const g = new THREE.CylinderGeometry(1, 1, height, 192, 24, true);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const theta = Math.atan2(pos.getX(i), pos.getZ(i));
    const t = pos.getY(i) / height + 0.5;
    const r = flutedRadius(theta, 24, entasis(t, 0.42, 0.36), 0.032);
    pos.setXYZ(i, Math.sin(theta) * r, pos.getY(i), Math.cos(theta) * r);
  }
  g.translate(0, height / 2 + ORDER.baseTop, 0);
  g.computeVertexNormals();
  return g;
}

function torus(radius: number, tube: number, y: number): THREE.BufferGeometry {
  const g = new THREE.TorusGeometry(radius, tube, 12, 64);
  g.rotateX(Math.PI / 2);
  g.translate(0, y, 0);
  return g;
}

/** Base attique : plinthe + deux tores. */
function columnBase(): THREE.BufferGeometry {
  const plinth = new THREE.BoxGeometry(1.06, 0.14, 1.06).translate(0, 0.07, 0);
  return mergeGeometries([plinth, torus(0.46, 0.08, 0.22), torus(0.43, 0.05, 0.36)]);
}

/** Chapiteau : astragale, échine galbée, abaque. */
function columnCapital(): THREE.BufferGeometry {
  const echinus: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    echinus.push(new THREE.Vector2(0.37 + 0.17 * Math.sin((t * Math.PI) / 2) ** 1.6, ORDER.shaftTop + 0.06 + t * 0.26));
  }
  const lathe = new THREE.LatheGeometry(echinus, 64);
  const abacus = new THREE.BoxGeometry(1.14, 0.18, 1.14).translate(0, ORDER.capitalTop - 0.09, 0);
  return mergeGeometries([torus(0.375, 0.035, ORDER.shaftTop + 0.03), lathe, abacus]);
}

function colonnade(m: ExteriorMaterials): THREE.Group {
  const g = new THREE.Group();
  const spots = FACADE.columnXs.map((x) => matrixAt(x, 0, FACADE.columnZ));
  g.add(instanced(flutedShaft(), m.plaster, spots), instanced(columnBase(), m.plaster, spots), instanced(columnCapital(), m.plaster, spots));
  return g;
}

/** Stylobate et emmarchement depuis le trottoir, nez de marche soulignés de LED. */
function podium(m: ExteriorMaterials): THREE.Group {
  const g = new THREE.Group();
  const rise = -STREET.level / STREET.stepCount;
  const stylobate = new THREE.Mesh(metricBox(PORTICO_HALF * 2, -STREET.level, STREET.stylobateDepth), m.stone);
  stylobate.position.set(0, STREET.level / 2, STREET.stylobateDepth / 2);
  g.add(stylobate);
  for (let k = 1; k < STREET.stepCount; k++) {
    const h = -STREET.level - rise * k;
    const z0 = STREET.stylobateDepth + (k - 1) * STREET.stepDepth;
    const step = new THREE.Mesh(metricBox(PORTICO_HALF * 2 + k * 0.6, h, STREET.stepDepth), m.stone);
    step.position.set(0, STREET.level + h / 2, z0 + STREET.stepDepth / 2);
    g.add(step);
  }
  for (let k = 0; k < STREET.stepCount; k++) {
    const led = new THREE.Mesh(new THREE.BoxGeometry(PORTICO_HALF * 2 + k * 0.6, 0.018, 0.02), m.ledTeal);
    led.position.set(0, -rise * k - 0.05, STREET.stylobateDepth + k * STREET.stepDepth + 0.012);
    g.add(led);
  }
  return g;
}

/** Architrave à fasces, frise gravée, denticules, corniche moulurée. */
function entablature(m: ExteriorMaterials): THREE.Group {
  const g = new THREE.Group();
  const width = PORTICO_HALF * 2;
  const architrave = new THREE.Mesh(metricBox(width, ORDER.architraveTop - ORDER.capitalTop, 2.1), m.plaster);
  architrave.position.set(0, (ORDER.capitalTop + ORDER.architraveTop) / 2, FRONT - 1.05);
  const fascia = new THREE.Mesh(metricBox(width + 0.08, 0.16, 0.08), m.plaster);
  fascia.position.set(0, ORDER.architraveTop - 0.08, FRONT + 0.02);
  const frieze = new THREE.Mesh(metricBox(width, ORDER.friezeTop - ORDER.architraveTop, 2.0), m.plaster);
  frieze.position.set(0, (ORDER.architraveTop + ORDER.friezeTop) / 2, FRONT - 1.05);
  const led = new THREE.Mesh(new THREE.BoxGeometry(width, 0.02, 0.02), m.ledTeal);
  led.position.set(0, ORDER.architraveTop + 0.015, FRONT + 0.06);
  g.add(architrave, fascia, frieze, led, inscription(), dentils(m, width));
  const slab = new THREE.Mesh(metricBox(width + 0.6, ORDER.corniceTop - ORDER.dentilTop, 2.2), m.plaster);
  slab.position.set(0, (ORDER.dentilTop + ORDER.corniceTop) / 2, FRONT - 1.1);
  const cornice = new THREE.Mesh(moulding(corniceProfile(ORDER.corniceTop - ORDER.dentilTop, 0.55), width + 0.8), m.plaster);
  cornice.position.set(0, ORDER.dentilTop, FRONT);
  g.add(slab, cornice);
  return g;
}

/** Inscription gravée dans la frise (cartes de normales + dorure à la feuille au fond des lettres). */
function inscription(): THREE.Mesh {
  const maps = engravingMaps(INSCRIPTION);
  const material = new THREE.MeshStandardMaterial({
    map: maps.albedo,
    normalMap: maps.normal,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: maps.roughMetal,
    metalnessMap: maps.roughMetal,
    roughness: 1,
    metalness: 1
  });
  const height = ORDER.friezeTop - ORDER.architraveTop;
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(height * 16, height), material);
  plate.position.set(0, (ORDER.architraveTop + ORDER.friezeTop) / 2, FRONT + 0.004);
  plate.receiveShadow = true;
  return plate;
}

function dentils(m: ExteriorMaterials, width: number): THREE.InstancedMesh {
  const matrices: THREE.Matrix4[] = [];
  for (let x = -width / 2 + 0.15; x <= width / 2 - 0.1; x += 0.27) matrices.push(matrixAt(x, (ORDER.friezeTop + ORDER.dentilTop) / 2, FRONT + 0.06));
  return instanced(new THREE.BoxGeometry(0.15, ORDER.dentilTop - ORDER.friezeTop, 0.14), m.plaster, matrices);
}

/** Fronton : tympan en retrait, corniches rampantes, relief sculpté et acrotères. */
function pediment(m: ExteriorMaterials): THREE.Group {
  const g = new THREE.Group();
  const half = PORTICO_HALF + 0.4;
  const base = ORDER.corniceTop;
  const tympanum = new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, ORDER.pedimentRise)]);
  const back = new THREE.Mesh(new THREE.ExtrudeGeometry(tympanum, { depth: 2.0, bevelEnabled: false }), m.plaster);
  back.position.set(0, base, FRONT - 2.2);
  g.add(back);
  const slope = Math.atan2(ORDER.pedimentRise, half);
  const length = Math.hypot(half, ORDER.pedimentRise) + 0.35;
  for (const s of [-1, 1]) {
    const rake = new THREE.Mesh(moulding(corniceProfile(0.42, 0.5), length), m.plaster);
    rake.rotation.z = -s * slope;
    rake.position.set((s * half) / 2, base + ORDER.pedimentRise / 2 - 0.12, FRONT - 0.18);
    g.add(rake);
  }
  g.add(relief(m, base), acroteria(m, half, base));
  return g;
}

/** Relief du tympan : médaillon-globe ceint d'une orbite, entre deux branches de laurier. */
function relief(m: ExteriorMaterials, base: number): THREE.Group {
  const g = new THREE.Group();
  const z = FRONT - 0.2;
  const cy = base + 0.86;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.7, 0.12, 64).rotateX(Math.PI / 2), m.plaster);
  disc.position.set(0, cy, z + 0.06);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.48, 48, 24, 0, Math.PI * 2, 0, Math.PI), m.gold);
  globe.scale.z = 0.35;
  globe.position.set(0, cy, z + 0.12);
  const meridians = [0, Math.PI / 3, -Math.PI / 3].map((a) => matrixAt(0, cy, z + 0.12, a, { x: 1, y: 1, z: 0.35 }));
  const meridian = instanced(new THREE.TorusGeometry(0.485, 0.012, 6, 64), m.gold, meridians);
  const orbit = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.022, 8, 96), m.gold);
  orbit.position.set(0, cy, z + 0.2);
  orbit.rotation.set(1.15, 0.2, 0.35);
  g.add(disc, globe, meridian, orbit, laurels(m, cy - 0.38, z));
  return g;
}

function laurels(m: ExteriorMaterials, y0: number, z: number): THREE.InstancedMesh {
  const matrices: THREE.Matrix4[] = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 22; i++) {
      const t = i / 21;
      const x = s * (0.75 + t * 6.2);
      const y = y0 + 0.08 + Math.sin(t * Math.PI) * 0.22 - t * 0.12;
      for (const side of [-1, 1]) {
        const angle = s * (0.35 + side * 0.55) + (s > 0 ? 0 : Math.PI);
        matrices.push(matrixAt(x, y + side * 0.07, z + 0.05, 0, { x: 0.2 * (1 - t * 0.35), y: 0.065, z: 0.04 }, 0, angle));
      }
    }
  }
  return instanced(new THREE.SphereGeometry(1, 12, 6), m.gold, matrices, false);
}

/** Palmettes (anthémions) au sommet et aux angles du fronton. */
function acroteria(m: ExteriorMaterials, half: number, base: number): THREE.InstancedMesh {
  const shape = new THREE.Shape();
  shape.moveTo(-0.08, 0);
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * (0.12 + (i / 8) * 0.76);
    const r = i % 2 === 0 ? 0.62 : 0.5;
    shape.lineTo(Math.cos(a) * r * 0.8, 0.12 + Math.sin(a) * r);
  }
  shape.lineTo(0.08, 0);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 });
  const spots = [matrixAt(0, base + ORDER.pedimentRise + 0.1, FRONT - 0.2), matrixAt(-half + 0.2, base + 0.32, FRONT - 0.2, 0, { x: 0.75, y: 0.75, z: 1 }), matrixAt(half - 0.2, base + 0.32, FRONT - 0.2, 0, { x: 0.75, y: 0.75, z: 1 })];
  return instanced(geometry, m.gold, spots);
}

/** Mur de façade en pierre de taille, couronnement mouluré, pilastres et niches lumineuses des ailes. */
function wall(m: ExteriorMaterials): THREE.Group {
  const g = new THREE.Group();
  const w = new THREE.Mesh(wallWithDoorway(FACADE.width, FACADE.height, DOORWAY), m.stone);
  w.position.z = 0.04;
  const crown = new THREE.Mesh(moulding(corniceProfile(0.5, 0.42), FACADE.width + 0.4), m.plaster);
  crown.position.set(0, FACADE.height - 0.5, 0.04);
  g.add(w, crown, wingPlinths(m), pilasters(m), niches(m));
  return g;
}

function wingPlinths(m: ExteriorMaterials): THREE.Group {
  const g = new THREE.Group();
  const width = FACADE.width / 2 - PORTICO_HALF;
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(metricBox(width, 0.9 - STREET.level, 0.18), m.stone);
    p.position.set(s * (PORTICO_HALF + width / 2), (0.9 + STREET.level) / 2, 0.13);
    g.add(p);
  }
  return g;
}

function pilasters(m: ExteriorMaterials): THREE.Group {
  const xs = [-12.6, -10.2, 10.2, 12.6];
  const shafts = xs.map((x) => matrixAt(x, (0.9 + FACADE.height - 0.5) / 2, 0.2));
  const caps = xs.map((x) => matrixAt(x, FACADE.height - 0.72, 0.24));
  const g = new THREE.Group();
  g.add(instanced(metricBox(0.62, FACADE.height - 1.4, 0.3), m.plaster, shafts), instanced(metricBox(0.82, 0.24, 0.4), m.plaster, caps));
  return g;
}

/** Niches vitrées des ailes : touche contemporaine (verre rétroéclairé, LED cyan). */
function niches(m: ExteriorMaterials): THREE.Group {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: 0x0a1a22, emissive: 0x1d8f97, emissiveIntensity: 0.22, roughness: 0.08, metalness: 0.2 });
  for (const s of [-1, 1]) {
    const frame = new THREE.Mesh(metricBox(1.5, 5.4, 0.22), m.plaster);
    frame.position.set(s * 11.4, 4.2, 0.15);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 5.0), glass);
    pane.position.set(s * 11.4, 4.2, 0.27);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.02, 5.0, 0.02), m.ledTeal);
    led.position.set(s * 11.4, 4.2, 0.28);
    g.add(frame, pane, led);
  }
  return g;
}

/** Encadrement monumental de la porte : chambranle mouluré, entablement et LED. */
function doorSurround(m: ExteriorMaterials): THREE.Group {
  const g = new THREE.Group();
  const t = 0.42;
  for (const s of [-1, 1]) {
    const jamb = new THREE.Mesh(metricBox(t, DOORWAY.height + t, 0.3), m.plaster);
    jamb.position.set(s * (DOORWAY.width / 2 + t / 2), (DOORWAY.height + t) / 2, 0.19);
    g.add(jamb);
  }
  const lintel = new THREE.Mesh(metricBox(DOORWAY.width + 2 * t, t, 0.3), m.plaster);
  lintel.position.set(0, DOORWAY.height + t / 2, 0.19);
  const cornice = new THREE.Mesh(moulding(corniceProfile(0.34, 0.32), DOORWAY.width + 2 * t + 0.4), m.plaster);
  cornice.position.set(0, DOORWAY.height + t, 0.34);
  const led = new THREE.Mesh(new THREE.BoxGeometry(DOORWAY.width, 0.02, 0.02), m.ledTeal);
  led.position.set(0, DOORWAY.height - 0.03, 0.36);
  g.add(lintel, cornice, led);
  return g;
}

/** Façade monumentale complète (classicisme + LED contemporaines). */
export function buildFacade(m: ExteriorMaterials): THREE.Group {
  const g = new THREE.Group();
  g.name = 'facade-monumentale';
  g.add(wall(m), podium(m), colonnade(m), entablature(m), pediment(m), doorSurround(m));
  enableShadows(g);
  return g;
}
