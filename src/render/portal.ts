import * as THREE from 'three';
import { PORTAL_GANTRY, type ExitPortalSlot } from '../core/layout';
import { arcVisible, lightningPath, ringPoint, vortexParticle } from '../core/portalMath';
import { createRng } from '../core/rng';
import { vec3, type Vec3 } from '../core/vec';

/** Portail de sortie : un vortex dans un portique électrique, qui ramène au début de l'expérience. */
export interface PortalView {
  readonly group: THREE.Group;
  /** surge ∈ [0,1] : intensification pendant la traversée. */
  update(dt: number, time: number, surge: number): void;
}

const RING_Y = 2.45;
const ARC_POINTS = 33;
const PARTICLES = 700;
const VORTEX_DEPTH = 3.2;

const additiveLine = (color: THREE.ColorRepresentation, opacity: number) =>
  new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });

/** Pylône en treillis (4 montants + croisillons), électrode sphérique au sommet. */
function pylon(x: number, metal: THREE.Material, glow: THREE.Color): THREE.Group {
  const g = new THREE.Group();
  const h = PORTAL_GANTRY.height;
  const half = 0.28;
  const post = new THREE.BoxGeometry(0.07, h, 0.07);
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const m = new THREE.Mesh(post, metal);
    m.position.set(x + dx * half, h / 2, dz * half);
    g.add(m);
  }
  const brace: number[] = [];
  for (let y = 0; y < h - 0.3; y += 0.55) {
    for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) {
      brace.push(x + a[0] * half, y, a[1] * half, x + b[0] * half, y + 0.55, b[1] * half);
    }
  }
  const lattice = new THREE.BufferGeometry();
  lattice.setAttribute('position', new THREE.Float32BufferAttribute(brace, 3));
  g.add(new THREE.LineSegments(lattice, additiveLine(glow, 0.5)));
  for (let i = 0; i < 5; i++) {
    const insulator = new THREE.Mesh(new THREE.TorusGeometry(0.2 - i * 0.012, 0.035, 8, 24), new THREE.MeshStandardMaterial({ color: 0xdfe8f2, roughness: 0.2, metalness: 0.3 }));
    insulator.rotation.x = Math.PI / 2;
    insulator.position.set(x, h + 0.1 + i * 0.11, 0);
    g.add(insulator);
  }
  const electrode = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 16), new THREE.MeshBasicMaterial({ color: glow.clone().multiplyScalar(1.1), toneMapped: false }));
  electrode.position.set(x, h + 0.82, 0);
  g.add(electrode);
  return g;
}

function crossbeam(): THREE.Mesh {
  const geometry = new THREE.BoxGeometry(PORTAL_GANTRY.width + 0.7, 0.32, 0.5);
  const beam = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x2b323c, metalness: 0.6, roughness: 0.6 }));
  beam.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), additiveLine(0x7fd6ff, 0.6)));
  beam.position.y = PORTAL_GANTRY.height - 0.1;
  return beam;
}

/** Anneau d'accélération bobiné, relié aux pylônes. */
function ring(glow: THREE.Color, metal: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const r = PORTAL_GANTRY.ringRadius;
  const core = new THREE.Mesh(new THREE.TorusGeometry(r, 0.1, 16, 96), new THREE.MeshBasicMaterial({ color: glow.clone().multiplyScalar(1.15), toneMapped: false }));
  const housing = new THREE.Mesh(new THREE.TorusGeometry(r + 0.05, 0.16, 12, 64), new THREE.MeshStandardMaterial({ color: 0x1a2230, metalness: 0.9, roughness: 0.3, transparent: true, opacity: 0.6 }));
  g.add(core, housing);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 16), metal);
    coil.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    // L'axe de la spire suit la tangente de l'anneau : elle s'enroule autour du tube.
    coil.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-Math.sin(a), Math.cos(a), 0));
    g.add(coil);
  }
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(PORTAL_GANTRY.width / 2 - r - 0.15, 0.14, 0.14), metal);
    arm.position.set(s * (r + (PORTAL_GANTRY.width / 2 - r) / 2), 0, 0);
    g.add(arm);
  }
  g.position.y = RING_Y;
  return g;
}

const VORTEX_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

const VORTEX_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSurge;
  uniform vec3 uColor;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float a = atan(p.y, p.x);
    float swirl = a * 5.0 + log(r + 0.02) * 6.0 - uTime * (2.4 + uSurge * 6.0);
    float arms = pow(0.5 + 0.5 * sin(swirl), 3.0);
    float fine = 0.5 + 0.5 * sin(swirl * 3.0 + r * 20.0);
    float core = exp(-r * r * 9.0);
    float rim = smoothstep(0.75, 1.0, r) * (1.0 - smoothstep(0.97, 1.0, r));
    vec3 deep = vec3(0.12, 0.05, 0.45);
    vec3 col = mix(mix(deep, uColor, arms), vec3(1.0), core * 0.7);
    float alpha = (arms * 0.5 + fine * 0.08) * (1.0 - r * 0.35) + core * (0.55 + uSurge) + rim * 0.5;
    gl_FragColor = vec4(col * (0.85 + uSurge * 1.5), clamp(alpha, 0.0, 1.0) * 0.8);
  }
`;

function vortexDisc(color: THREE.Color): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uSurge: { value: 0 }, uColor: { value: color } },
    vertexShader: VORTEX_VERTEX,
    fragmentShader: VORTEX_FRAGMENT
  });
  const r = PORTAL_GANTRY.ringRadius - 0.06;
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(2 * r, 2 * r), material);
  disc.position.y = RING_Y;
  return disc;
}

/** Tunnel conique derrière l'anneau : donne la profondeur du vortex. */
function tunnel(disc: THREE.Mesh): THREE.Mesh {
  const geometry = new THREE.CylinderGeometry(PORTAL_GANTRY.ringRadius - 0.1, 0.12, VORTEX_DEPTH, 48, 1, true);
  geometry.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, disc.material);
  mesh.position.set(0, RING_Y, -VORTEX_DEPTH / 2);
  return mesh;
}

function particles(color: THREE.Color): THREE.Points {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(PARTICLES * 3), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(PARTICLES * 3), 3));
  const points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.05, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  points.position.y = RING_Y;
  points.userData.tint = color;
  return points;
}

interface Arc {
  readonly line: THREE.Line;
  readonly from: () => Vec3;
  readonly to: () => Vec3;
}

function makeArc(from: () => Vec3, to: () => Vec3, color: THREE.Color): Arc {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(ARC_POINTS * 3), 3));
  return { line: new THREE.Line(g, additiveLine(color, 0.95)), from, to };
}

/** Arcs : électrode ↔ électrode, électrodes → anneau, anneau → sol. */
function arcs(color: THREE.Color): Arc[] {
  const top = PORTAL_GANTRY.height + 0.82;
  const ex = PORTAL_GANTRY.width / 2;
  const center = vec3(0, RING_Y, 0);
  const r = PORTAL_GANTRY.ringRadius;
  const list: Arc[] = [makeArc(() => vec3(-ex, top, 0), () => vec3(ex, top, 0), color)];
  for (const s of [-1, 1]) {
    list.push(makeArc(() => vec3(s * ex, top, 0), () => ringPoint(center, r, s > 0 ? 0.6 : Math.PI - 0.6), color));
    list.push(makeArc(() => ringPoint(center, r, s > 0 ? -0.9 : Math.PI + 0.9), () => vec3(s * (ex - 0.4), 0.02, 0.6), color));
  }
  list.push(makeArc(() => ringPoint(center, r, Math.PI / 2), () => vec3(0, PORTAL_GANTRY.height - 0.25, 0), color));
  return list;
}

function refreshArc(arc: Arc, rng: () => number): void {
  const pts = lightningPath(arc.from(), arc.to(), rng, 5, 0.22);
  const attr = arc.line.geometry.getAttribute('position') as THREE.BufferAttribute;
  pts.forEach((p, i) => attr.setXYZ(i, p.x, p.y, p.z));
  attr.needsUpdate = true;
}

function updateParticles(points: THREE.Points, time: number): void {
  const pos = points.geometry.getAttribute('position') as THREE.BufferAttribute;
  const col = points.geometry.getAttribute('color') as THREE.BufferAttribute;
  const tint = points.userData.tint as THREE.Color;
  for (let i = 0; i < PARTICLES; i++) {
    const p = vortexParticle(i, PARTICLES, time, PORTAL_GANTRY.ringRadius - 0.1, VORTEX_DEPTH);
    pos.setXYZ(i, p.position.x, p.position.y, p.position.z);
    const white = 1 - p.alpha * 0.5;
    col.setXYZ(i, (tint.r + white * 0.4) * p.alpha, (tint.g + white * 0.4) * p.alpha, (tint.b + white * 0.4) * p.alpha);
  }
  pos.needsUpdate = true;
  col.needsUpdate = true;
}

/** Plateforme d'embarquement au sol, cerclée de lumière. */
function platform(color: THREE.Color): THREE.Group {
  const g = new THREE.Group();
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, 0.12, 64), new THREE.MeshStandardMaterial({ color: 0x0c121b, metalness: 0.8, roughness: 0.25 }));
  pad.position.y = 0.06;
  const halo = new THREE.Mesh(new THREE.RingGeometry(2.25, 2.38, 96), new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(1.1), toneMapped: false, side: THREE.DoubleSide }));
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.125;
  g.add(pad, halo);
  return g;
}

export function buildExitPortal(slot: ExitPortalSlot, holoColor: number): PortalView {
  const group = new THREE.Group();
  group.name = 'portail-de-retour';
  group.position.set(slot.center.x, slot.center.y, slot.center.z);
  const color = new THREE.Color(holoColor);
  const arcColor = new THREE.Color(0xcfe9ff);
  const metal = new THREE.MeshStandardMaterial({ color: 0x8e99a6, metalness: 0.9, roughness: 0.45 });
  const disc = vortexDisc(color);
  const dust = particles(color);
  const sparks = arcs(arcColor);
  group.add(platform(color), pylon(-PORTAL_GANTRY.width / 2, metal, color), pylon(PORTAL_GANTRY.width / 2, metal, color), crossbeam(), ring(color, metal), disc, tunnel(disc), dust);
  for (const a of sparks) group.add(a.line);
  const light = new THREE.PointLight(holoColor, 6, 14, 1.4);
  light.position.set(0, RING_Y, 1);
  group.add(light);
  const rng = createRng(2046);
  let nextRefresh = 0;
  return {
    group,
    update(_dt, time, surge) {
      const uniforms = (disc.material as THREE.ShaderMaterial).uniforms;
      uniforms.uTime.value = time;
      uniforms.uSurge.value = surge;
      updateParticles(dust, time * (1 + surge * 2.5));
      if (time >= nextRefresh) {
        sparks.forEach((a, k) => {
          a.line.visible = surge > 0.3 || arcVisible(time, k);
          if (a.line.visible) refreshArc(a, rng);
        });
        nextRefresh = time + 0.07;
      }
      light.intensity = 5 + Math.sin(time * 37) * 1.5 + surge * 30;
    }
  };
}
