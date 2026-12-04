import * as THREE from 'three';
import type { CarSpec, WheelSpec } from '../core/carSpec';
import { BEAM_INDICES, brakeDiscHoles, polarPoints, spokeBeamVertices, tireProfile, ySpokeLayout } from '../core/wheelSpec';
import { holoPart, occluderFor } from './geometry';
import { PALETTE, type MaterialKit } from './materials';

/** Tourne une géométrie construite autour de y pour que son axe devienne x (axe des roues). */
function alongAxle(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.rotateZ(-Math.PI / 2);
  return geo;
}

function ring(radius: number, tube: number, x: number, segments = 64): THREE.BufferGeometry {
  const geo = new THREE.TorusGeometry(radius, tube, 6, segments);
  geo.rotateY(Math.PI / 2);
  geo.translate(x, 0, 0);
  return geo;
}

function buildTire(w: WheelSpec, rimR: number, kit: MaterialKit): THREE.Group {
  const profile = tireProfile(w.radius, w.width, rimR).map((p) => new THREE.Vector2(p.x, p.y));
  const geo = alongAxle(new THREE.LatheGeometry(profile, 72));
  const group = holoPart(geo, kit, {
    shell: kit.paint({ color: PALETTE.rubber, reflect: 0.3, opacity: 0.8 }),
    occlude: true
  });
  const groove = kit.line({ color: PALETTE.cyan, opacity: 0.3 });
  const half = w.width * 0.5;
  for (const x of [-0.5, -0.17, 0.17, 0.5]) {
    group.add(new THREE.LineLoop(circlePoints(w.radius + 0.001, x * half * 1.1), groove));
  }
  const sidewall = kit.line({ color: PALETTE.cyan, opacity: 0.22 });
  for (const sign of [-1, 1]) {
    group.add(new THREE.LineLoop(circlePoints(w.radius - 0.035, sign * half * 0.99), sidewall));
    group.add(new THREE.LineLoop(circlePoints(rimR + 0.02, sign * half * 0.9), sidewall));
  }
  return group;
}

function circlePoints(radius: number, x: number, segments = 96): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push(new THREE.Vector3(x, Math.cos(a) * radius, Math.sin(a) * radius));
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

function buildRim(w: WheelSpec, rimR: number, kit: MaterialKit): THREE.Group {
  const group = new THREE.Group();
  const face = w.width * 0.5;
  const metal = kit.paint({ color: PALETTE.deepBlue, reflect: 1.1, opacity: 0.55 });
  const edges = kit.line({ color: PALETTE.ice, opacity: 0.32 });

  const barrel = alongAxle(new THREE.CylinderGeometry(rimR, rimR, w.width * 0.9, 48, 1, true));
  group.add(holoPart(barrel, kit, { shell: kit.paint({ color: PALETTE.deepBlue, opacity: 0.3 }), edges }));
  group.add(new THREE.Mesh(ring(rimR, 0.009, face * 0.86), kit.emissive({ color: PALETTE.gold, intensity: 0.55 })));
  group.add(new THREE.Mesh(ring(rimR * 0.93, 0.004, face * 0.8), metal));

  const beam = { hubRadius: rimR * 0.27, rimRadius: rimR * 0.94, hubX: face * 0.42, rimX: face * 0.8, hubWidth: 0.05, rimWidth: 0.032, depth: 0.03 };
  for (const arm of ySpokeLayout(5, 0.1, 0.2)) {
    const verts = spokeBeamVertices(arm, beam);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts.flatMap((v) => [v.x, v.y, v.z]), 3));
    geo.setIndex([...BEAM_INDICES]);
    geo.computeVertexNormals();
    group.add(holoPart(geo, kit, { shell: metal, edges, edgeAngle: 30 }));
  }

  const hub = alongAxle(new THREE.CylinderGeometry(rimR * 0.3, rimR * 0.3, 0.05, 32));
  hub.translate(face * 0.4, 0, 0);
  group.add(holoPart(hub, kit, { shell: metal, edges: kit.line({ color: PALETTE.ruby, opacity: 0.9, accent: true }), edgeAngle: 30 }));
  for (const p of polarPoints(5, rimR * 0.19, Math.PI / 10)) {
    const nut = alongAxle(new THREE.CylinderGeometry(0.011, 0.011, 0.02, 6));
    nut.translate(face * 0.47, p.x, p.y);
    group.add(new THREE.Mesh(nut, kit.emissive({ color: PALETTE.ice, intensity: 0.45 })));
  }
  const cap = new THREE.CircleGeometry(rimR * 0.1, 24);
  cap.rotateY(Math.PI / 2);
  cap.translate(face * 0.49, 0, 0);
  group.add(new THREE.Mesh(cap, kit.emissive({ color: PALETTE.ruby, intensity: 0.9, accent: true })));
  return group;
}

function buildBrakeDisc(rimR: number, kit: MaterialKit): THREE.Group {
  const group = new THREE.Group();
  const discGeo = new THREE.RingGeometry(rimR * 0.36, rimR * 0.86, 64);
  discGeo.rotateY(Math.PI / 2);
  group.add(new THREE.Mesh(discGeo, kit.paint({ color: PALETTE.deepBlue, opacity: 0.45, reflect: 1 })));
  const holes = brakeDiscHoles(3, 18, rimR * 0.56, rimR * 0.78);
  const dotGeo = new THREE.BufferGeometry().setFromPoints(holes.map((h) => new THREE.Vector3(0.006, h.x, h.y)));
  group.add(new THREE.Points(dotGeo, new THREE.PointsMaterial({ color: PALETTE.cyan, size: 0.012, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })));
  return group;
}

function buildCaliper(rimR: number, rearFacing: boolean, kit: MaterialKit): THREE.Mesh {
  const shape = new THREE.Shape();
  const a0 = Math.PI * 0.18;
  const a1 = Math.PI * 0.62;
  shape.absarc(0, 0, rimR * 0.92, a0, a1, false);
  shape.absarc(0, 0, rimR * 0.62, a1, a0, true);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 });
  geo.rotateY(Math.PI / 2);
  geo.translate(-0.035, 0, 0);
  if (rearFacing) geo.scale(1, 1, -1);
  return new THREE.Mesh(geo, kit.emissive({ color: PALETTE.cyan, intensity: 0.5, accent: true }));
}

/** Roue complète : la partie tournante est marquée `userData.spin` pour l'animation. */
function buildWheel(w: WheelSpec, side: 1 | -1, isRear: boolean, kit: MaterialKit): THREE.Group {
  const rimR = w.radius * 0.72;
  const assembly = new THREE.Group();
  const spin = new THREE.Group();
  spin.userData.spin = true;
  spin.add(buildTire(w, rimR, kit), buildRim(w, rimR, kit), buildBrakeDisc(rimR, kit));
  spin.scale.x = side;
  assembly.add(spin);
  const caliper = buildCaliper(rimR, isRear, kit);
  caliper.scale.x = side;
  assembly.add(caliper);
  // Flasque intérieur : masque l'autre côté de la voiture à travers les branches.
  const backplate = new THREE.CircleGeometry(rimR, 32);
  backplate.rotateY(Math.PI / 2);
  backplate.translate(-w.width * 0.3, 0, 0);
  const plate = occluderFor(backplate, kit, false);
  plate.scale.x = side;
  assembly.add(plate);
  assembly.position.set(side * w.trackX, w.radius, w.axleZ);
  return assembly;
}

export function buildWheels(spec: CarSpec, kit: MaterialKit): THREE.Group {
  const group = new THREE.Group();
  group.name = 'wheels';
  for (const side of [1, -1] as const) {
    group.add(buildWheel(spec.frontWheel, side, false, kit));
    group.add(buildWheel(spec.rearWheel, side, true, kit));
  }
  return group;
}
