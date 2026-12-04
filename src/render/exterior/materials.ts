import * as THREE from 'three';
import type { MuseumAssets } from '../assets';
import { pbrMaterial } from '../assets';

/** Matériaux partagés de l'extérieur (un seul exemplaire chacun, réutilisé par toutes les pièces). */
export interface ExteriorMaterials {
  readonly stone: THREE.MeshStandardMaterial;
  readonly plaster: THREE.MeshStandardMaterial;
  readonly bronze: THREE.MeshStandardMaterial;
  readonly gold: THREE.MeshStandardMaterial;
  readonly asphalt: THREE.MeshStandardMaterial;
  readonly sidewalk: THREE.MeshStandardMaterial;
  readonly plaza: THREE.MeshStandardMaterial;
  readonly wood: THREE.MeshStandardMaterial;
  readonly darkMetal: THREE.MeshStandardMaterial;
  readonly foliage: THREE.MeshStandardMaterial;
  readonly bark: THREE.MeshStandardMaterial;
  readonly paint: THREE.MeshStandardMaterial;
  readonly ledTeal: THREE.MeshBasicMaterial;
  readonly ledWarm: THREE.MeshBasicMaterial;
}

/** Environnement HDRI propre à l'extérieur (les salles gardent leur environnement de galerie). */
function withEnv<T extends THREE.MeshStandardMaterial>(material: T, env: THREE.Texture, intensity: number): T {
  material.envMap = env;
  material.envMapIntensity = intensity;
  return material;
}

export function createExteriorMaterials(assets: MuseumAssets, env: THREE.Texture): ExteriorMaterials {
  const p = assets.pbr;
  const std = (params: THREE.MeshStandardMaterialParameters, intensity = 0.1) => withEnv(new THREE.MeshStandardMaterial(params), env, intensity);
  return {
    stone: withEnv(pbrMaterial(p.stoneBlocks, 1 / 3.2, 1 / 3.2, { color: 0xe8dccb }), env, 0.09),
    plaster: withEnv(pbrMaterial(p.plaster, 1 / 2.5, 1 / 2.5, { color: 0xf4eee2 }), env, 0.09),
    bronze: std({ color: 0x7a5a32, metalness: 0.92, roughness: 0.36 }, 0.23),
    gold: std({ color: 0xd8b26a, metalness: 1, roughness: 0.28 }, 0.25),
    asphalt: withEnv(pbrMaterial(p.asphalt, 1 / 4, 1 / 4, { color: 0x8a8a8a }), env, 0.12),
    sidewalk: withEnv(pbrMaterial(p.sidewalk, 1 / 2.2, 1 / 2.2, { color: 0xb5b2ad }), env, 0.09),
    plaza: withEnv(pbrMaterial(p.plaza, 1 / 2.4, 1 / 2.4, { color: 0xc9c6c0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), env, 0.10),
    wood: withEnv(pbrMaterial(p.hinoki, 1 / 1.6, 1 / 1.6, { color: 0xc29a6c }), env, 0.08),
    darkMetal: std({ color: 0x23272d, metalness: 0.85, roughness: 0.42 }, 0.20),
    foliage: std({ color: 0x2c4a2a, roughness: 0.88 }, 0.06),
    bark: std({ color: 0x3b2f26, roughness: 0.95 }, 0.05),
    paint: std({ color: 0xd9d8d2, roughness: 0.7 }, 0.07),
    ledTeal: new THREE.MeshBasicMaterial({ color: new THREE.Color(0x38e8e1).multiplyScalar(0.85), toneMapped: false }),
    ledWarm: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff1d6).multiplyScalar(1.8), toneMapped: false })
  };
}
