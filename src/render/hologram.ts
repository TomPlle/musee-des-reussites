import * as THREE from 'three';
import type { PaintingSlot } from '../core/layout';
import { hashString } from '../core/rng';
import { emergenceVisual, flicker, pulse, stepEmergence } from '../core/tour';
import { lerp3, vec3 } from '../core/vec';
import { holoSurfaceMaterial, sharedEdges } from './holoMaterial';

export interface HologramView {
  readonly group: THREE.Group;
  /** Renvoie l'atténuation à appliquer au tableau (1 → 0,4). */
  update(dt: number, time: number, active: boolean): number;
}

/** Taille finale des mini-hologrammes (le modèle glTF est normalisé à 1,2 m). */
const HOLO_SCALE = 1.25;

const additive = (color: THREE.ColorRepresentation, opacity: number): THREE.LineBasicMaterial =>
  new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });

function ringLine(radius: number, color: THREE.ColorRepresentation, opacity: number): THREE.LineLoop {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 48; i++) pts.push(new THREE.Vector3(Math.cos((i / 48) * Math.PI * 2) * radius, 0, Math.sin((i / 48) * Math.PI * 2) * radius));
  return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), additive(color, opacity));
}

/** Faisceau conique du tableau vers l'hologramme (s'estompe vers l'hologramme). */
function beamMesh(color: THREE.Color): THREE.Mesh {
  const geometry = new THREE.CylinderGeometry(0.45, 0.08, 1, 32, 1, true);
  geometry.translate(0, 0.5, 0);
  geometry.rotateX(Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: color }, uOpacity: { value: 0 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float rays = 0.65 + 0.35 * sin(vUv.x * 60.0 + uTime * 2.0);
        float fade = smoothstep(0.0, 0.12, vUv.y) * pow(1.0 - vUv.y, 1.6);
        gl_FragColor = vec4(uColor * rays, uOpacity * fade * 0.16);
      }
    `
  });
  return new THREE.Mesh(geometry, material);
}

interface HoloBody {
  readonly object: THREE.Object3D;
  setOpacity(opacity: number, time: number): void;
}

/** Modèle glTF (maillages « body » / « accent ») habillé du matériau holographique + filaire léger. */
function modelBody(model: THREE.Object3D, color: THREE.Color): HoloBody {
  const object = model.clone();
  const surfaces: THREE.ShaderMaterial[] = [];
  const wire = additive(color.clone().lerp(new THREE.Color(1, 1, 1), 0.35), 0);
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const accent = child.name.startsWith('accent');
    const tint = accent ? color.clone().lerp(new THREE.Color(1, 1, 1), 0.65) : color.clone();
    const mat = holoSurfaceMaterial(tint, accent ? 1.35 : 1);
    surfaces.push(mat);
    child.material = mat;
    child.renderOrder = 3;
    child.add(new THREE.LineSegments(sharedEdges(child.geometry), wire));
  });
  object.scale.setScalar(HOLO_SCALE / 1.2);
  const holder = new THREE.Group();
  holder.add(object);
  return {
    object: holder,
    setOpacity(opacity, time) {
      for (const m of surfaces) {
        m.uniforms.uOpacity.value = opacity;
        m.uniforms.uTime.value = time;
      }
      wire.opacity = opacity * 0.4;
    }
  };
}

/** Repli filaire si le modèle n'a pas pu être chargé. */
function lineBody(shape: readonly number[], color: THREE.Color): HoloBody {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(shape, 3));
  const mat = additive(color.clone().multiplyScalar(1.3), 0);
  const object = new THREE.LineSegments(geometry, mat);
  object.scale.setScalar(HOLO_SCALE / 0.95);
  return { object, setOpacity: (opacity) => (mat.opacity = opacity) };
}

/** Mini-hologramme d'une invention, qui sort du cadre après 1,5 s d'observation. */
export function buildHologram(slot: PaintingSlot, model: THREE.Object3D | null, shape: readonly number[], holoColor: number, beamColor: number): HologramView {
  const seed = hashString(slot.exhibitId) % 1000;
  const group = new THREE.Group();
  group.visible = false;
  const color = new THREE.Color(holoColor);
  const body = model ? modelBody(model, color) : lineBody(shape, color);

  const baseRing = ringLine(0.55, holoColor, 0);
  const scanRing = ringLine(0.66, holoColor, 0);
  const beam = beamMesh(new THREE.Color(beamColor));
  const pulseRing = new THREE.Mesh(
    new THREE.RingGeometry(0.96, 1, 64),
    new THREE.MeshBasicMaterial({ color: beamColor, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
  );
  const origin = vec3(slot.center.x + slot.normal.x * 0.05, slot.center.y, slot.center.z);
  pulseRing.position.set(origin.x + slot.normal.x * 0.02, origin.y, origin.z);
  pulseRing.rotation.y = Math.PI / 2;
  group.add(body.object, baseRing, scanRing, beam, pulseRing);

  let k = 0;
  let spawnTime = -1;

  return {
    group,
    update(dt, time, active) {
      // Hologramme replié et inactif : animation en pause, rien n'est recalculé ni rendu.
      if (k === 0 && !active) {
        group.visible = false;
        spawnTime = -1;
        return 1;
      }
      const before = k;
      k = stepEmergence(k, active, dt);
      if (before === 0 && k > 0) spawnTime = time;
      group.visible = k > 0.001;
      const v = emergenceVisual(k, time, seed);
      const p = lerp3(origin, slot.holoTarget, v.ease);
      body.object.position.set(p.x, p.y + Math.sin(time * 1.6 + seed) * 0.03 * v.ease, p.z);
      body.object.scale.setScalar(v.scale);
      body.object.rotation.y += dt * 0.5;
      body.setOpacity(v.opacity, time);
      baseRing.position.set(p.x, p.y - 0.72 * v.scale, p.z);
      (baseRing.material as THREE.LineBasicMaterial).opacity = v.opacity * 0.8;
      scanRing.position.set(p.x, p.y + Math.sin(time * 1.8) * 0.6 * v.scale, p.z);
      scanRing.scale.setScalar(v.scale);
      (scanRing.material as THREE.LineBasicMaterial).opacity = v.opacity * 0.45;
      beam.position.set(origin.x, origin.y, origin.z);
      beam.lookAt(p.x, p.y, p.z);
      beam.scale.set(v.scale, v.scale, Math.max(0.01, Math.hypot(p.x - origin.x, p.y - origin.y, p.z - origin.z)));
      const beamMat = beam.material as THREE.ShaderMaterial;
      beamMat.uniforms.uOpacity.value = v.ease * flicker(time, seed);
      beamMat.uniforms.uTime.value = time;
      const pl = pulse(spawnTime < 0 ? -1 : time - spawnTime);
      pulseRing.scale.setScalar(pl.radius);
      (pulseRing.material as THREE.MeshBasicMaterial).opacity = pl.opacity * 0.6;
      return v.paintingDim;
    }
  };
}
