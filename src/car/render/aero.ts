import * as THREE from 'three';
import { nacaAirfoil } from '../core/airfoil';
import type { BodySurface } from '../core/bodySurface';
import { glowTube, holoPart } from './geometry';
import { PALETTE, type MaterialKit } from './materials';

export const WING = Object.freeze({
  chord: 0.34,
  span: 1.72,
  leadingEdgeZ: -1.84,
  height: 1.13,
  angleOfAttack: 0.13,
  pylonX: 0.38
});

/** Aileron arrière à profil NACA 6412 inversé (appui), montants col de cygne et dérives. */
export function buildRearWing(kit: MaterialKit): THREE.Group {
  const wing = new THREE.Group();
  wing.name = 'wing';
  const shell = kit.paint({ color: PALETTE.deepBlue, opacity: 0.8, reflect: 1 });
  const edges = kit.line({ color: PALETTE.cyan, opacity: 0.8 });

  const profile = nacaAirfoil(0.06, 0.4, 0.12, 28).map((p) => new THREE.Vector2(p.x * WING.chord, -p.y * WING.chord));
  const blade = new THREE.ExtrudeGeometry(new THREE.Shape(profile), { depth: WING.span, bevelEnabled: false, curveSegments: 1 });
  blade.rotateY(Math.PI / 2);
  blade.translate(-WING.span / 2, 0, 0);
  blade.rotateX(WING.angleOfAttack);
  blade.translate(0, WING.height, WING.leadingEdgeZ);
  wing.add(holoPart(blade, kit, { shell, edges, edgeAngle: 25, occlude: true }));

  // Gurney flap lumineux sur le bord de fuite.
  const teZ = WING.leadingEdgeZ - WING.chord * Math.cos(WING.angleOfAttack);
  const teY = WING.height + WING.chord * Math.sin(WING.angleOfAttack);
  const half = WING.span / 2;
  wing.add(glowTube([{ x: -half, y: teY + 0.012, z: teZ }, { x: half, y: teY + 0.012, z: teZ }], 0.005, kit.emissive({ color: PALETTE.cyan, intensity: 1.2, accent: true })));

  for (const side of [1, -1] as const) {
    wing.add(buildEndplate(kit, side, shell));
    wing.add(buildSwanNeck(kit, side, shell, edges));
  }
  return wing;
}

function buildEndplate(kit: MaterialKit, side: 1 | -1, shell: THREE.Material): THREE.Group {
  const s = new THREE.Shape();
  s.moveTo(0.06, -0.07);
  s.lineTo(-0.36, -0.045);
  s.quadraticCurveTo(-0.42, 0.0, -0.4, 0.07);
  s.lineTo(-0.02, 0.07);
  s.quadraticCurveTo(0.07, 0.03, 0.06, -0.07);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: false });
  geo.rotateY(-Math.PI / 2);
  geo.translate(side * (WING.span / 2 + 0.007) + 0.007, WING.height + 0.03, WING.leadingEdgeZ + 0.02);
  return holoPart(geo, kit, { shell, edges: kit.line({ color: PALETTE.ruby, opacity: 0.95, accent: true }), edgeAngle: 30 });
}

/** Montant « col de cygne » : fixé sous le coffre, il vient tenir l'aile par le dessus. */
function buildSwanNeck(kit: MaterialKit, side: 1 | -1, shell: THREE.Material, edges: THREE.Material): THREE.Group {
  const s = new THREE.Shape();
  // Coordonnées (z, y) dans le plan longitudinal, z vers l'avant.
  const top = WING.height + 0.048;
  const hook = WING.height + 0.024;
  s.moveTo(-1.98, 0.95);
  s.lineTo(-1.86, 0.95);
  s.bezierCurveTo(-1.86, 1.08, -1.89, top - 0.006, -2.0, top);
  s.lineTo(-2.07, top - 0.002);
  s.lineTo(-2.07, hook);
  s.bezierCurveTo(-1.96, hook - 0.014, -1.93, 1.07, -1.98, 0.95);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.016, bevelEnabled: false, curveSegments: 10 });
  // Le plan (x, y) de la forme devient (z, y) : rotation de -90° autour de y.
  geo.rotateY(-Math.PI / 2);
  geo.translate(side * WING.pylonX + 0.008, 0, 0);
  return holoPart(geo, kit, { shell, edges, edgeAngle: 30, occlude: true });
}

/** Lame de bouclier avant, canards et bas de caisse. */
export function buildFrontAero(surface: BodySurface, kit: MaterialKit): THREE.Group {
  const group = new THREE.Group();
  const shell = kit.paint({ color: PALETTE.deepBlue, opacity: 0.9 });
  const edges = kit.line({ color: PALETTE.cyan, opacity: 0.85 });

  const outline: THREE.Vector2[] = [];
  const zs = [1.72, 1.9, 2.05, 2.18, 2.27, 2.31];
  for (const z of zs) outline.push(new THREE.Vector2(Math.abs(surface.point(z, 2.2, 1).x) + 0.02, z));
  outline.push(new THREE.Vector2(0.42, surface.spec.frontZ + 0.07), new THREE.Vector2(0, surface.spec.frontZ + 0.08));
  const mirrorBack = outline.slice(0, -1).reverse().map((p) => new THREE.Vector2(-p.x, p.y));
  const inner = outline[0].x - 0.12;
  const shape = new THREE.Shape([...outline, ...mirrorBack, new THREE.Vector2(-inner, outline[0].y), new THREE.Vector2(inner, outline[0].y)]);
  const splitter = new THREE.ExtrudeGeometry(shape, { depth: 0.016, bevelEnabled: false });
  splitter.rotateX(Math.PI / 2);
  splitter.translate(0, 0.115, 0);
  group.add(holoPart(splitter, kit, { shell, edges, edgeAngle: 30 }));

  for (const side of [1, -1] as const) {
    for (const [dy, len] of [[0.0, 0.16], [0.07, 0.12]] as const) {
      const c = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(len, 0.0), new THREE.Vector2(0.02, 0.045)]);
      const canard = new THREE.ExtrudeGeometry(c, { depth: 0.008, bevelEnabled: false });
      canard.rotateX(Math.PI / 2);
      canard.rotateY(side * 0.55 + (side === 1 ? 0 : Math.PI));
      canard.translate(side * 0.79, 0.26 + dy, 2.08 - dy * 0.6);
      group.add(holoPart(canard, kit, { shell, edges, edgeAngle: 30 }));
    }
  }
  return group;
}
