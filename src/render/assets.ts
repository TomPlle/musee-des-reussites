import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { DRACO_DECODER_PATH, ENVIRONMENT_URL, modelUrls, PBR_MAPS, PBR_SETS, textureUrl, type PbrKey, type PbrMap } from '../core/assetManifest';
import type { RoomModel } from '../core/museumData';

/** Ressources préchargées avant l'intro : rien ne se charge ensuite pendant la visite. */
export interface MuseumAssets {
  readonly models: ReadonlyMap<string, THREE.Group>;
  readonly pbr: Readonly<Record<PbrKey, Readonly<Record<PbrMap, THREE.Texture>>>>;
  readonly environment: THREE.DataTexture;
}

export type ProgressHandler = (loaded: number, total: number, url: string) => void;

function loadPbr(loader: THREE.TextureLoader): MuseumAssets['pbr'] {
  const sets = {} as Record<PbrKey, Record<PbrMap, THREE.Texture>>;
  for (const key of PBR_SETS) {
    sets[key] = {} as Record<PbrMap, THREE.Texture>;
    for (const map of PBR_MAPS) {
      const tex = loader.load(textureUrl(key, map));
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
      if (map === 'albedo') tex.colorSpace = THREE.SRGBColorSpace;
      sets[key][map] = tex;
    }
  }
  return sets;
}

/** Les polices de l'interface comptent comme une ressource de la barre de progression. */
function trackFonts(manager: THREE.LoadingManager): void {
  manager.itemStart('polices');
  void document.fonts.ready.finally(() => manager.itemEnd('polices'));
}

/** Charge modèles glTF Draco, textures PBR (.webp), HDRI et polices via un THREE.LoadingManager. */
export function loadMuseumAssets(rooms: readonly RoomModel[], onProgress: ProgressHandler): Promise<MuseumAssets> {
  return new Promise((resolve, reject) => {
    const manager = new THREE.LoadingManager();
    const models = new Map<string, THREE.Group>();
    const draco = new DRACOLoader(manager).setDecoderPath(DRACO_DECODER_PATH);
    const gltf = new GLTFLoader(manager).setDRACOLoader(draco);
    let environment: THREE.DataTexture | null = null;
    let pbr: MuseumAssets['pbr'] | null = null;
    manager.onProgress = (url, loaded, total) => onProgress(loaded, total, url);
    manager.onError = (url) => reject(new Error(`Ressource introuvable : ${url}`));
    manager.onLoad = () => {
      draco.dispose();
      if (environment && pbr) resolve({ models, pbr, environment });
    };
    trackFonts(manager);
    for (const url of modelUrls(rooms)) gltf.load(url, (g) => models.set(url, g.scene));
    pbr = loadPbr(new THREE.TextureLoader(manager));
    new HDRLoader(manager).load(ENVIRONMENT_URL, (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      environment = tex;
    });
  });
}

/** Copie d'une texture PBR avec sa propre répétition (l'image source reste partagée sur le GPU). */
export function tiledTexture(texture: THREE.Texture, repeatX: number, repeatY = repeatX): THREE.Texture {
  const t = texture.clone();
  t.repeat.set(repeatX, repeatY);
  t.needsUpdate = true;
  return t;
}

/** Matériau PBR complet (albédo, normale, rugosité) pour une surface donnée. */
export function pbrMaterial(set: Readonly<Record<PbrMap, THREE.Texture>>, repeatX: number, repeatY = repeatX, params: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: tiledTexture(set.albedo, repeatX, repeatY),
    normalMap: tiledTexture(set.normal, repeatX, repeatY),
    roughnessMap: tiledTexture(set.roughness, repeatX, repeatY),
    ...params
  });
}
