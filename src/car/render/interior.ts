import * as THREE from 'three';
import { holoPart } from './geometry';
import { PALETTE, type MaterialKit } from './materials';

/** Volant côté gauche (conduite à gauche, x > 0 = gauche du conducteur). */
export const DRIVER_X = 0.37;

/** Profil latéral (z, y) d'un baquet, extrudé sur sa largeur. */
function bucketSeat(kit: MaterialKit, x: number): THREE.Group {
  const s = new THREE.Shape();
  s.moveTo(0.18, 0.3);
  s.quadraticCurveTo(0.2, 0.37, 0.12, 0.38);
  s.lineTo(-0.3, 0.36);
  s.quadraticCurveTo(-0.38, 0.36, -0.4, 0.44);
  s.lineTo(-0.52, 0.96);
  s.quadraticCurveTo(-0.53, 1.03, -0.46, 1.03);
  s.lineTo(-0.42, 1.02);
  s.quadraticCurveTo(-0.36, 1.0, -0.37, 0.92);
  s.lineTo(-0.28, 0.46);
  s.lineTo(0.1, 0.33);
  s.lineTo(0.12, 0.27);
  s.closePath();
  const width = 0.44;
  const geo = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 8 });
  geo.rotateY(-Math.PI / 2);
  geo.translate(x + width / 2, 0, -0.1);
  const seat = holoPart(geo, kit, {
    shell: kit.paint({ color: PALETTE.deepBlue, opacity: 0.45 }),
    edges: kit.line({ color: PALETTE.cyan, opacity: 0.38 }),
    edgeAngle: 30
  });
  // Ouverture de harnais dans le dossier.
  const slot = new THREE.Shape();
  slot.absellipse(0, 0, 0.05, 0.025, 0, Math.PI * 2, false, 0);
  const slotGeo = new THREE.ShapeGeometry(slot, 16);
  slotGeo.rotateX(-0.23);
  slotGeo.translate(x, 0.9, -0.455);
  seat.add(new THREE.Mesh(slotGeo, kit.emissive({ color: PALETTE.cyan, intensity: 0.6, accent: true })));
  return seat;
}

function dashboard(kit: MaterialKit): THREE.Group {
  const s = new THREE.Shape();
  s.moveTo(0.86, 0.78);
  s.quadraticCurveTo(0.7, 0.83, 0.5, 0.82);
  s.lineTo(0.42, 0.79);
  s.quadraticCurveTo(0.4, 0.68, 0.48, 0.6);
  s.lineTo(0.72, 0.56);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 1.44, bevelEnabled: false, curveSegments: 6 });
  geo.rotateY(-Math.PI / 2);
  geo.translate(0.72, 0, 0);
  const group = holoPart(geo, kit, {
    shell: kit.paint({ color: PALETTE.deepBlue, opacity: 0.4 }),
    edges: kit.line({ color: PALETTE.cyan, opacity: 0.4 }),
    edgeAngle: 25
  });
  // Écrans : combiné d'instruments et écran central.
  const screen = kit.emissive({ color: PALETTE.cyan, intensity: 0.7 });
  for (const [x, w] of [[DRIVER_X, 0.3], [0, 0.26]] as const) {
    const plane = new THREE.PlaneGeometry(w, 0.09);
    plane.rotateX(-0.45);
    plane.translate(x, 0.815, 0.49);
    group.add(new THREE.Mesh(plane, screen));
  }
  return group;
}

function steeringWheel(kit: MaterialKit): THREE.Group {
  const wheel = new THREE.Group();
  const rim = kit.emissive({ color: PALETTE.cyan, intensity: 0.55 });
  const torus = new THREE.TorusGeometry(0.17, 0.014, 8, 40, Math.PI * 1.75);
  torus.rotateZ(-Math.PI * 0.375);
  wheel.add(new THREE.Mesh(torus, rim));
  const flat = new THREE.BoxGeometry(0.14, 0.022, 0.026);
  flat.translate(0, -0.158, 0);
  wheel.add(new THREE.Mesh(flat, rim));
  for (const a of [0, Math.PI, -Math.PI / 2]) {
    const spoke = new THREE.BoxGeometry(0.15, 0.022, 0.012);
    spoke.translate(0.075, 0, 0);
    spoke.rotateZ(a);
    wheel.add(new THREE.Mesh(spoke, rim));
  }
  const hub = new THREE.CircleGeometry(0.035, 20);
  wheel.add(new THREE.Mesh(hub, kit.emissive({ color: PALETTE.ruby, intensity: 1, accent: true })));
  wheel.position.set(DRIVER_X, 0.8, 0.3);
  wheel.rotation.x = -0.42;
  return wheel;
}

function centerConsole(kit: MaterialKit): THREE.Group {
  const geo = new THREE.BoxGeometry(0.2, 0.2, 0.86, 1, 1, 3);
  geo.translate(0, 0.36, 0.05);
  const group = holoPart(geo, kit, { shell: kit.paint({ color: PALETTE.deepBlue, opacity: 0.35 }), edges: kit.line({ color: PALETTE.cyan, opacity: 0.35 }) });
  const lever = new THREE.CylinderGeometry(0.01, 0.012, 0.12, 8);
  lever.translate(0, 0.52, 0.12);
  group.add(new THREE.Mesh(lever, kit.emissive({ color: PALETTE.ice, intensity: 0.6 })));
  const knob = new THREE.SphereGeometry(0.025, 12, 10);
  knob.translate(0, 0.585, 0.12);
  group.add(new THREE.Mesh(knob, kit.emissive({ color: PALETTE.ruby, intensity: 1, accent: true })));
  return group;
}

/** Habitacle (visible à travers les vitres) : baquets, planche de bord, volant, console. */
export function buildInterior(kit: MaterialKit): THREE.Group {
  const group = new THREE.Group();
  group.name = 'interior';
  group.add(bucketSeat(kit, DRIVER_X), bucketSeat(kit, -DRIVER_X), dashboard(kit), steeringWheel(kit), centerConsole(kit));
  return group;
}
