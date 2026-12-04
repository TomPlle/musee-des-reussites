import * as THREE from 'three';
import {
  closePath,
  DIFFUSER_FINS_X,
  DRL_PATH,
  EXHAUSTS,
  FRONT_INTAKE_OUTLINE,
  GRILLE_OUTLINE,
  HEADLIGHT_OUTLINE,
  HEADLIGHT_PROJECTORS,
  mirrorPath,
  TAILLIGHT_BAR,
  TAILLIGHT_HOOK,
  TAILLIGHT_LENS
} from '../core/bodyDesign';
import type { BodySurface } from '../core/bodySurface';
import type { Vec2 } from '../core/math';
import { glowTube, holoPart, polyline } from './geometry';
import { PALETTE, type MaterialKit } from './materials';
import type { FrontBackProjector } from './projector';

const sides = [1, -1] as const;

function forSide(path: readonly Vec2[], side: 1 | -1): Vec2[] {
  return side === 1 ? [...path] : mirrorPath(path);
}

/** Optiques avant : verre fumé, projecteurs LED, feu de jour (accent) et contour. */
function buildHeadlights(proj: FrontBackProjector, kit: MaterialKit): THREE.Group {
  const group = new THREE.Group();
  const lens = kit.paint({ color: PALETTE.deepBlue, opacity: 0.9, reflect: 1.6 });
  const trim = kit.line({ color: PALETTE.ice, opacity: 0.85 });
  const led = kit.emissive({ color: PALETTE.ice, intensity: 1.6 });
  for (const side of sides) {
    const outline = forSide(HEADLIGHT_OUTLINE, side);
    group.add(new THREE.Mesh(proj.projectFill(outline, 1, 0.004), lens));
    group.add(polyline(proj.projectPath(closePath(outline), 1, 0.006), trim));
    group.add(glowTube(proj.projectPath(forSide(DRL_PATH, side), 1, 0.008), 0.0055, kit.emissive({ color: PALETTE.ice, intensity: 1.4, accent: true })));
    for (const c of forSide(HEADLIGHT_PROJECTORS, side)) {
      const hit = proj.hit(c, 1);
      if (!hit) continue;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 8), led);
      dot.position.set(hit.point.x + hit.normal.x * 0.006, hit.point.y + hit.normal.y * 0.006, hit.point.z + hit.normal.z * 0.006);
      dot.scale.set(1, 0.7, 0.5);
      group.add(dot);
    }
  }
  return group;
}

/** Calandre hexagonale (liseré rubis), maillage nid d'abeille et entrées d'air latérales. */
function buildGrille(proj: FrontBackProjector, kit: MaterialKit): THREE.Group {
  const group = new THREE.Group();
  const accent = kit.emissive({ color: PALETTE.cyan, intensity: 1.2, accent: true });
  group.add(glowTube(proj.projectPath(closePath(GRILLE_OUTLINE), 1, 0.006, 4), 0.007, accent, false));
  group.add(new THREE.Mesh(proj.projectFill(GRILLE_OUTLINE, 1, 0.003), kit.paint({ color: PALETTE.rubber, opacity: 0.8, reflect: 0.4 })));

  const mesh = kit.line({ color: PALETTE.cyan, opacity: 0.45 });
  for (let row = 1; row < 6; row++) {
    const y = 0.19 + row * 0.03;
    const w = 0.4 + 0.07 * Math.sin((row / 6) * Math.PI);
    group.add(polyline(proj.projectPath([{ x: -w, y }, { x: w, y }], 1, 0.006, 12), mesh));
  }
  for (let col = -7; col <= 7; col++) {
    const x = col * 0.05;
    group.add(polyline(proj.projectPath([{ x: x * 0.98, y: 0.2 }, { x: x * 0.85, y: 0.36 }], 1, 0.006, 2), mesh));
  }

  const intakeEdge = kit.line({ color: PALETTE.ice, opacity: 0.7 });
  for (const side of sides) {
    const outline = forSide(FRONT_INTAKE_OUTLINE, side);
    group.add(polyline(proj.projectPath(closePath(outline), 1, 0.005), intakeEdge));
    for (const f of [0.25, 0.5, 0.75]) {
      const a = { x: side * (0.52 + 0.11 * f), y: 0.35 + 0.025 * f };
      const b = { x: side * (0.55 + 0.12 * f), y: 0.215 + 0.035 * f };
      group.add(polyline(proj.projectPath([a, b], 1, 0.005, 3), mesh));
    }
  }
  return group;
}

/** Emblème ovale stylisé sur le nez. */
function buildEmblem(proj: FrontBackProjector, kit: MaterialKit, end: 1 | -1, at: Vec2): THREE.Group {
  const emblem = new THREE.Group();
  const mat = kit.emissive({ color: PALETTE.ice, intensity: 1.3, accent: true });
  const ellipse = (rx: number, ry: number, cy: number): THREE.Mesh => {
    const geo = new THREE.TorusGeometry(1, 0.06, 6, 40);
    geo.scale(rx, ry, rx);
    geo.translate(0, cy, 0);
    return new THREE.Mesh(geo, mat);
  };
  emblem.add(ellipse(0.075, 0.05, 0), ellipse(0.058, 0.02, 0.022), ellipse(0.022, 0.044, -0.004));
  const hit = proj.hit(at, end);
  if (hit) {
    emblem.position.set(hit.point.x, hit.point.y, hit.point.z);
    emblem.lookAt(hit.point.x + hit.normal.x, hit.point.y + hit.normal.y, hit.point.z + hit.normal.z);
    emblem.translateZ(0.006);
  }
  return emblem;
}

/** Feux arrière : bandeau traversant, crochets en C et verre rouge. */
function buildTaillights(proj: FrontBackProjector, kit: MaterialKit): THREE.Group {
  const group = new THREE.Group();
  const red = kit.emissive({ color: PALETTE.taillight, intensity: 1.6 });
  const lensMat = kit.paint({ color: 0x3a0610, opacity: 1.4, reflect: 1.2 });
  const bar = [...mirrorPath(TAILLIGHT_BAR).reverse(), ...TAILLIGHT_BAR.slice(1)];
  group.add(glowTube(proj.projectPath(bar, -1, 0.008, 5), 0.008, red));
  for (const side of sides) {
    group.add(glowTube(proj.projectPath(forSide(TAILLIGHT_HOOK, side), -1, 0.008, 4), 0.0075, red));
    group.add(new THREE.Mesh(proj.projectFill(forSide(TAILLIGHT_LENS, side), -1, 0.004), lensMat));
  }
  return group;
}

/** Diffuseur à ailettes et doubles sorties d'échappement. */
function buildDiffuserAndExhausts(surface: BodySurface, kit: MaterialKit): THREE.Group {
  const group = new THREE.Group();
  const shell = kit.paint({ color: PALETTE.deepBlue, opacity: 0.7 });
  const edges = kit.line({ color: PALETTE.cyan, opacity: 0.75 });
  // Ailettes de diffuseur : leur arête supérieure épouse le fond plat qui remonte vers l'arrière.
  const finProfile: THREE.Vector2[] = [];
  for (let z = -1.85; z >= surface.spec.rearZ - 0.001; z -= 0.05) finProfile.push(new THREE.Vector2(z, surface.point(z, 0, 1).y));
  finProfile.push(new THREE.Vector2(surface.spec.rearZ, 0.15), new THREE.Vector2(-1.85, 0.15));
  for (const x of DIFFUSER_FINS_X) {
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(finProfile), { depth: 0.012, bevelEnabled: false });
    geo.rotateY(-Math.PI / 2);
    geo.translate(x + 0.006, 0, 0);
    group.add(holoPart(geo, kit, { shell, edges, edgeAngle: 30 }));
  }
  const tipEdges = kit.line({ color: PALETTE.ruby, opacity: 0.9, accent: true });
  for (const e of EXHAUSTS) {
    const tip = new THREE.CylinderGeometry(0.058, 0.062, 0.2, 28, 1, true);
    tip.rotateX(Math.PI / 2);
    tip.translate(e.x, e.y, -2.26);
    group.add(holoPart(tip, kit, { shell, edges: tipEdges, edgeAngle: 10 }));
    const inner = new THREE.TorusGeometry(0.05, 0.004, 6, 32);
    inner.translate(e.x, e.y, -2.36);
    group.add(new THREE.Mesh(inner, kit.emissive({ color: PALETTE.gold, intensity: 0.8 })));
  }
  return group;
}

export function buildFascias(surface: BodySurface, proj: FrontBackProjector, kit: MaterialKit): THREE.Group {
  const group = new THREE.Group();
  group.name = 'fascias';
  group.add(
    buildHeadlights(proj, kit),
    buildGrille(proj, kit),
    buildEmblem(proj, kit, 1, { x: 0, y: 0.42 }),
    buildTaillights(proj, kit),
    buildEmblem(proj, kit, -1, { x: 0, y: 0.68 }),
    buildDiffuserAndExhausts(surface, kit)
  );
  return group;
}
