import * as THREE from 'three';
import { createBodySurface } from '../car/core/bodySurface';
import { buildCar, buildReflection, rigFor } from '../car/render/car';
import { createGlobalUniforms, createMaterialKit } from '../car/render/materials';
import { PEDESTAL, type CenterpieceSlot } from '../core/layout';
import type { Centerpiece } from '../core/museumData';
import { canvasTexture } from './textures';

/** Pièce maîtresse de la salle 3 : la Toyota AE2500 GTV, immobile, dans l'axe de la salle. */
export interface ToyotaView {
  readonly group: THREE.Group;
  update(time: number, focus: number): void;
}

const TOYOTA_RED = 0xe60012;
const HOVER = 0.05;

function sideMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: 0x0a0d12, roughness: 0.22, metalness: 0.65 });
}

/** Socle rectangulaire : flancs laqués, dessus en verre fumé où se reflète la voiture. */
function pedestalBody(): THREE.Mesh {
  const geometry = new THREE.BoxGeometry(PEDESTAL.width, PEDESTAL.height, PEDESTAL.length);
  const glass = new THREE.MeshStandardMaterial({ color: 0x0d1219, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.55, depthWrite: false });
  const side = sideMaterial();
  // Ordre des faces d'un BoxGeometry : +x, -x, +y (dessus), -y, +z, -z.
  const body = new THREE.Mesh(geometry, [side, side, glass, side, side, side]);
  body.position.y = PEDESTAL.height / 2;
  body.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({ color: new THREE.Color(TOYOTA_RED).multiplyScalar(1.6), toneMapped: false })));
  return body;
}

function plinth(): THREE.Mesh {
  const plinthMesh = new THREE.Mesh(new THREE.BoxGeometry(PEDESTAL.width + 0.36, 0.07, PEDESTAL.length + 0.36), new THREE.MeshStandardMaterial({ color: 0xe9edf2, roughness: 0.3, metalness: 0.7 }));
  plinthMesh.position.y = 0.035;
  return plinthMesh;
}

/** Bandeaux lumineux blancs le long des flancs. */
function lightStrips(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  for (const s of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.025, PEDESTAL.length - 0.3), mat);
    strip.position.set(s * (PEDESTAL.width / 2 + 0.006), 0.1, 0);
    g.add(strip);
  }
  return g;
}

/** Jalons du pavillon Toyota (base de données) gravés sur les flancs. */
function milestonePlate(c: Centerpiece, side: -1 | 1): THREE.Mesh {
  const tex = canvasTexture(2048, 128, (ctx, w, h) => {
    ctx.fillStyle = '#07090c';
    ctx.fillRect(0, 0, w, h);
    ctx.textBaseline = 'middle';
    const cell = w / Math.max(c.milestones.length, 1);
    c.milestones.forEach((m, i) => {
      ctx.fillStyle = '#e60012';
      ctx.font = '700 44px "Segoe UI", sans-serif';
      ctx.fillText(String(m.year), i * cell + 24, h / 2);
      ctx.fillStyle = '#e8edf3';
      ctx.font = '30px "Segoe UI", sans-serif';
      ctx.fillText(m.title, i * cell + 150, h / 2, cell - 175);
    });
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(PEDESTAL.length - 0.4, (PEDESTAL.length - 0.4) / 16), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  plate.position.set(side * (PEDESTAL.width / 2 + 0.004), 0.27, 0);
  plate.rotation.y = side * (Math.PI / 2);
  return plate;
}

function namePlate(): THREE.Mesh {
  const tex = canvasTexture(1024, 128, (ctx, w, h) => {
    ctx.fillStyle = '#07090c';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 60px "Segoe UI", sans-serif';
    ctx.fillText('TOYOTA  ·  AE2500 GTV', w / 2, h / 2);
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.3), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  plate.position.set(0, 0.24, PEDESTAL.length / 2 + 0.004);
  return plate;
}

/** Cadre lumineux rectangulaire au plafond et rideau de lumière vers le socle. */
function overheadRig(ceiling: number): THREE.Group {
  const g = new THREE.Group();
  const frame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(PEDESTAL.width + 0.4, 0.04, PEDESTAL.length + 0.4)),
    new THREE.LineBasicMaterial({ color: 0xffffff, toneMapped: false })
  );
  frame.position.y = ceiling - 0.25;
  const curtain = new THREE.Mesh(
    new THREE.BoxGeometry(PEDESTAL.width, ceiling - 0.7, PEDESTAL.length, 1, 1, 1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uOpacity: { value: 0.05 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform float uOpacity; varying vec2 vUv; void main(){ gl_FragColor = vec4(vec3(0.85,0.93,1.0), uOpacity * pow(vUv.y, 1.6)); }'
    })
  );
  curtain.position.y = PEDESTAL.height + (ceiling - 0.7 - PEDESTAL.height) / 2 + 0.2;
  g.add(frame, curtain);
  return g;
}

/** La voiture holographique (et son reflet) posée sur le socle, avant tourné vers le fond de la salle. */
function carOnPedestal(globals: ReturnType<typeof createGlobalUniforms>): THREE.Group {
  const kit = createMaterialKit(globals);
  const holder = new THREE.Group();
  holder.position.y = PEDESTAL.height;
  const car = buildCar(createBodySurface(), kit);
  car.position.y = HOVER;
  const reflection = buildReflection(car);
  reflection.position.y = -HOVER;
  holder.add(car, reflection);
  // Les pré-passes de profondeur passent après les salles : elles masquent l'intérieur de la voiture
  // sans découper les murs ; le verre du socle se dessine entre le reflet et la voiture.
  for (const rig of [rigFor(car), rigFor(reflection)]) for (const o of rig.occluders) o.renderOrder = 1;
  car.traverse((o) => {
    if (!o.userData.occluder) o.renderOrder = 2;
  });
  reflection.traverse((o) => {
    if (!o.userData.occluder) o.renderOrder = -1;
  });
  return holder;
}

export function buildToyota(slot: CenterpieceSlot, centerpiece: Centerpiece, ceiling: number): ToyotaView {
  const group = new THREE.Group();
  group.name = 'toyota-ae2500-gtv';
  group.position.set(slot.center.x, slot.center.y, slot.center.z);
  const globals = createGlobalUniforms();
  globals.uFloorY.value = PEDESTAL.height;
  globals.uBrightness.value = 0.95;
  const car = carOnPedestal(globals);
  car.rotation.y = slot.yaw;
  const rig = overheadRig(ceiling);
  group.add(plinth(), pedestalBody(), lightStrips(), milestonePlate(centerpiece, -1), milestonePlate(centerpiece, 1), namePlate(), car, rig);
  const curtain = rig.children[1] as THREE.Mesh;
  return {
    group,
    update(time, focus) {
      globals.uTime.value = time;
      (curtain.material as THREE.ShaderMaterial).uniforms.uOpacity.value = 0.04 + focus * 0.05;
    }
  };
}
