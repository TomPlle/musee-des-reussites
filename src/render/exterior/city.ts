import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../../core/rng';
import { cityBlocks, frontageBlocks, STREET, type Block } from '../../core/streetLayout';
import { canvasTexture } from '../textures';
import { metricBox } from './kit';
import type { ExteriorMaterials } from './materials';

const FLOOR = 3.5;
const BAY = 3;
const TILE = Object.freeze({ cols: 8, rows: 8 });

/** Façades vitrées de 2026 : meneaux, allèges, fenêtres éclairées (une texture, tous les immeubles). */
function windowTextures(): { base: THREE.CanvasTexture; lit: THREE.CanvasTexture } {
  const rng = createRng(404);
  const size = 512;
  const cw = size / TILE.cols;
  const ch = size / TILE.rows;
  const lights: string[] = [];
  for (let i = 0; i < TILE.cols * TILE.rows; i++) {
    const r = rng();
    lights.push(r < 0.42 ? '#000' : r < 0.78 ? '#ffcf8a' : r < 0.92 ? '#d9ecff' : '#7ff3ff');
  }
  const base = canvasTexture(size, size, (ctx) => {
    ctx.fillStyle = '#20262e';
    ctx.fillRect(0, 0, size, size);
    for (let r = 0; r < TILE.rows; r++) for (let c = 0; c < TILE.cols; c++) {
      ctx.fillStyle = '#0d1824';
      ctx.fillRect(c * cw + 5, r * ch + 6, cw - 10, ch - 18);
    }
  });
  const lit = canvasTexture(size, size, (ctx) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, size, size);
    lights.forEach((color, i) => {
      const [c, r] = [i % TILE.cols, Math.floor(i / TILE.cols)];
      ctx.globalAlpha = 0.55 + 0.45 * ((i * 37) % 10) / 10;
      ctx.fillStyle = color;
      ctx.fillRect(c * cw + 7, r * ch + 8, cw - 14, ch - 22);
    });
  });
  for (const t of [base, lit]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / (BAY * TILE.cols), 1 / (FLOOR * TILE.rows));
  }
  return { base, lit };
}

function blockGeometry(b: Block, ground: number): THREE.BufferGeometry {
  return metricBox(b.width, b.height, b.depth).translate(b.x, ground + b.height / 2, b.z);
}

/** Tous les immeubles fusionnés en un seul maillage (un appel de dessin). */
export function buildCity(env: THREE.Texture): THREE.Mesh {
  const { base, lit } = windowTextures();
  const blocks = [...cityBlocks(), ...frontageBlocks()];
  const geometry = mergeGeometries(blocks.map((b) => blockGeometry(b, STREET.level)));
  const material = new THREE.MeshStandardMaterial({ map: base, emissiveMap: lit, emissive: 0xffffff, emissiveIntensity: 0.85, roughness: 0.35, metalness: 0.4, envMap: env, envMapIntensity: 0.15 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'immeubles';
  mesh.receiveShadow = true;
  return mesh;
}

/** Coque extérieure du musée : ses murs latéraux cachent l'arrière des salles depuis la rue. */
export function buildHull(m: ExteriorMaterials): THREE.Group {
  const g = new THREE.Group();
  const height = 9.2 - STREET.level;
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(metricBox(0.4, height, STREET.hullDepth), m.stone);
    side.position.set(s * (STREET.hullHalfWidth - 0.2), STREET.level + height / 2, -STREET.hullDepth / 2);
    g.add(side);
  }
  return g;
}

/** Ciel nocturne : dégradé, halo de pollution lumineuse à l'horizon, étoiles discrètes. */
export function buildSky(): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {},
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 zenith = vec3(0.012, 0.02, 0.05);
        vec3 horizon = vec3(0.13, 0.09, 0.12);
        vec3 col = mix(horizon, zenith, pow(h, 0.45));
        col += vec3(0.05, 0.11, 0.12) * exp(-h * 9.0);
        vec3 cell = floor(vDir * 340.0);
        float star = step(0.9965, hash(cell)) * smoothstep(0.15, 0.5, h);
        col += star * vec3(0.9, 0.95, 1.0) * (0.4 + 0.6 * hash(cell + 3.1));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 16), material);
  sky.name = 'ciel';
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  return sky;
}
