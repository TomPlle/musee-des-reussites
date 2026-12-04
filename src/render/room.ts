import * as THREE from 'three';
import { DOORWAY, type RoomLayout } from '../core/layout';
import type { RoomModel } from '../core/museumData';
import { createRng, range } from '../core/rng';
import type { RoomTheme } from '../core/themes';
import type { MuseumAssets } from './assets';
import { createRoomMaterials, metricPlane, wallWithDoorway, type RoomMaterials } from './surfaces';
import { textTexture } from './textures';

export interface RoomView {
  readonly group: THREE.Group;
  readonly materials: RoomMaterials;
  update(time: number): void;
}

const WAINSCOT = 1.05;

function lines(points: number[], color: number, opacity: number): THREE.LineSegments {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
}

/** Arêtes de la boîte + grille au sol : la signature filaire des salles d'origine. */
function wireOverlay(l: RoomLayout, theme: RoomTheme): THREE.LineSegments {
  const [hw, h, z0, z1] = [l.width / 2 - 0.01, l.height - 0.01, l.zStart - 0.01, l.zEnd + 0.01];
  const p: number[] = [];
  for (const x of [-hw, hw]) for (const y of [0.01, h]) p.push(x, y, z0, x, y, z1);
  for (const z of [z0, z1]) for (const y of [0.01, h]) p.push(-hw, y, z, hw, y, z);
  for (const x of [-hw, hw]) for (const z of [z0, z1]) p.push(x, 0, z, x, h, z);
  for (let x = -hw + 1; x < hw; x += 1) p.push(x, 0.012, z0, x, 0.012, z1);
  for (let z = z0 - 1; z > z1; z -= 1) p.push(-hw, 0.012, z, hw, 0.012, z);
  return lines(p, theme.line, 0.16 + theme.modernity * 0.12);
}

function addSideWalls(group: THREE.Group, l: RoomLayout, m: RoomMaterials): void {
  const length = l.zStart - l.zEnd;
  const zc = (l.zStart + l.zEnd) / 2;
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(metricPlane(length, l.height - WAINSCOT), m.wall);
    wall.position.set(side * (l.width / 2), WAINSCOT + (l.height - WAINSCOT) / 2, zc);
    wall.rotation.y = -side * (Math.PI / 2);
    const low = new THREE.Mesh(metricPlane(length, WAINSCOT), m.wainscot);
    low.position.set(side * (l.width / 2 - 0.02), WAINSCOT / 2, zc);
    low.rotation.y = wall.rotation.y;
    group.add(wall, low);
  }
}

function addEndWalls(group: THREE.Group, l: RoomLayout, m: RoomMaterials, isLast: boolean): void {
  const front = new THREE.Mesh(wallWithDoorway(l.width, l.height, DOORWAY), m.wall);
  front.position.set(0, 0, l.zStart - 0.03);
  front.rotation.y = Math.PI;
  const back = new THREE.Mesh(wallWithDoorway(l.width, l.height, isLast ? null : DOORWAY), m.wall);
  back.position.set(0, 0, l.zEnd + 0.03);
  group.add(front, back);
  // Le chambranle de la cloison suivante est porté par la salle suivante (pas de doublon).
  group.add(doorJamb(l.zStart, m.trim));
}

/** Chambranle épais autour de l'embrasure (donne de la profondeur au passage). */
function doorJamb(z: number, material: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const t = 0.22;
  const depth = 0.5;
  const post = new THREE.BoxGeometry(t, DOORWAY.height, depth);
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(post, material);
    m.position.set(s * (DOORWAY.width / 2 + t / 2), DOORWAY.height / 2, z);
    g.add(m);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(DOORWAY.width + 2 * t, t, depth), material);
  lintel.position.set(0, DOORWAY.height + t / 2, z);
  g.add(lintel);
  return g;
}

function addFloorAndCeiling(group: THREE.Group, l: RoomLayout, m: RoomMaterials): void {
  const length = l.zStart - l.zEnd;
  const zc = (l.zStart + l.zEnd) / 2;
  const floor = new THREE.Mesh(metricPlane(l.width, length), m.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, zc);
  floor.receiveShadow = true;
  const ceiling = new THREE.Mesh(metricPlane(l.width, length), m.ceiling);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, l.height, zc);
  group.add(floor, ceiling);
}

/** Poutres de hinoki (salle 1) ou bandeaux lumineux (salles modernes) au plafond. */
function addCeilingFeatures(group: THREE.Group, l: RoomLayout, theme: RoomTheme, m: RoomMaterials): void {
  const length = l.zStart - l.zEnd;
  const zc = (l.zStart + l.zEnd) / 2;
  if (theme.lightStrips === 0) {
    const beam = new THREE.BoxGeometry(l.width, 0.32, 0.22);
    for (let z = l.zStart - 2; z > l.zEnd + 1; z -= 3) {
      const b = new THREE.Mesh(beam, m.trim);
      b.position.set(0, l.height - 0.16, z);
      group.add(b);
    }
    return;
  }
  const stripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(theme.bright).multiplyScalar(0.9), toneMapped: false });
  const strip = new THREE.BoxGeometry(0.07, 0.03, length - 1.2);
  for (let i = 0; i < theme.lightStrips; i++) {
    const x = (i - (theme.lightStrips - 1) / 2) * (l.width / (theme.lightStrips + 0.5));
    const s = new THREE.Mesh(strip, stripMat);
    s.position.set(x, l.height - 0.02, zc);
    group.add(s);
  }
}

/** Ailettes de verre translucide entre les tableaux (salles 3 et 4). */
function addGlassFins(group: THREE.Group, l: RoomLayout, theme: RoomTheme): void {
  if (!theme.glassFins) return;
  const fin = new THREE.BoxGeometry(0.06, l.height * 0.92, 0.55);
  const mat = new THREE.MeshStandardMaterial({ color: 0xdff3ff, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.1, depthWrite: false });
  const edgeMat = new THREE.LineBasicMaterial({ color: theme.bright, transparent: true, opacity: 0.55 });
  const edges = new THREE.EdgesGeometry(fin);
  const zs = l.paintings.map((p) => p.center.z);
  for (let z = l.zStart - 2.2; z > l.zEnd + 1; z -= 2.75) {
    if (zs.some((pz) => Math.abs(pz - z) < 1.7)) continue;
    for (const side of [-1, 1]) {
      const m = new THREE.Mesh(fin, mat);
      m.position.set(side * (l.width / 2 - 0.3), (l.height * 0.92) / 2, z);
      m.add(new THREE.LineSegments(edges, edgeMat));
      group.add(m);
    }
  }
}

/** Poussière lumineuse en suspension (ambiance de plus en plus futuriste). */
function motes(l: RoomLayout, theme: RoomTheme): THREE.Points | null {
  if (theme.motes === 0) return null;
  const rng = createRng(l.index * 97 + 5);
  const pos: number[] = [];
  for (let i = 0; i < theme.motes; i++) pos.push(range(rng, -l.width / 2, l.width / 2), range(rng, 0.2, l.height), range(rng, l.zEnd, l.zStart));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: theme.bright, size: 0.035, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending });
  return new THREE.Points(g, mat);
}

/** Sol énergétique animé de la salle 4 : impulsions lumineuses qui filent vers le portail. */
function energyFloor(l: RoomLayout, color: number): THREE.Mesh {
  const length = l.zStart - l.zEnd;
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) }, uSize: { value: new THREE.Vector2(l.width, length) } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec2 uSize;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * uSize;
        vec2 g = abs(fract(p / 1.2) - 0.5);
        float grid = smoothstep(0.47, 0.5, max(g.x, g.y));
        float run = pow(fract(vUv.y * 3.0 + uTime * 0.25), 18.0);
        float lane = smoothstep(0.48, 0.5, g.x) * run * 2.5;
        float edge = smoothstep(0.42, 0.5, abs(vUv.x - 0.5));
        gl_FragColor = vec4(uColor * (grid * 0.22 + lane + edge * 0.25), 1.0);
      }
    `
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(l.width, length), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, 0.015, (l.zStart + l.zEnd) / 2);
  return mesh;
}

function addLights(group: THREE.Group, l: RoomLayout, theme: RoomTheme): void {
  const warm = theme.modernity < 0.2;
  const color = warm ? 0xffd9a8 : 0xdbe9ff;
  const length = l.zStart - l.zEnd;
  for (const k of [0.28, 0.72]) {
    const light = new THREE.PointLight(color, (warm ? 26 : 11) * theme.lightIntensity, length * 0.75, 1.5);
    light.position.set(0, l.height - 0.6, l.zStart - length * k);
    group.add(light);
  }
}

/** Plaque au-dessus de l'embrasure annonçant la salle (visible depuis la salle précédente). */
export function roomSign(room: RoomModel, z: number, color: string): THREE.Mesh {
  const tex = textTexture(
    [
      { text: `${room.name.toUpperCase()}  ·  ${room.periodLabel}`, font: '600 54px "Segoe UI", sans-serif', color, y: 0.38 },
      { text: room.architecture, font: '32px "Fira Code", Consolas, monospace', color: 'rgba(220,235,255,0.75)', y: 0.75 }
    ],
    1024,
    160
  );
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.66), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
  sign.position.set(0, DOORWAY.height + 0.75, z + 0.06);
  return sign;
}

/** Construit une salle complète (coque texturée, filaire, lumières, ambiance). */
export function buildRoom(l: RoomLayout, theme: RoomTheme, holoColor: number, isLast: boolean, pbr: MuseumAssets['pbr'] | null = null): RoomView {
  const group = new THREE.Group();
  group.name = `salle-${l.index + 1}`;
  const materials = createRoomMaterials(theme, pbr);
  addFloorAndCeiling(group, l, materials);
  addSideWalls(group, l, materials);
  addEndWalls(group, l, materials, isLast);
  addCeilingFeatures(group, l, theme, materials);
  addGlassFins(group, l, theme);
  addLights(group, l, theme);
  group.add(wireOverlay(l, theme));
  const dust = motes(l, theme);
  if (dust) group.add(dust);
  const floorFx = theme.animated ? energyFloor(l, holoColor) : null;
  if (floorFx) group.add(floorFx);
  const wallBase = materials.wall.emissiveIntensity;
  return {
    group,
    materials,
    update(time) {
      if (floorFx) (floorFx.material as THREE.ShaderMaterial).uniforms.uTime.value = time;
      if (theme.animated) materials.wall.emissiveIntensity = wallBase * (0.85 + 0.15 * Math.sin(time * 0.8));
      if (dust) dust.position.y = Math.sin(time * 0.3 + l.index) * 0.15;
    }
  };
}
