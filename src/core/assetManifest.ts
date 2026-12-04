import { assetPath, type RoomModel } from './museumData';

/** Inventaire des ressources à précharger (chemins relatifs à la racine publique). */
export const PBR_SETS = ['hinoki', 'concrete', 'granite', 'asphalt', 'sidewalk', 'plaza', 'plaster', 'stoneBlocks'] as const;
export type PbrKey = (typeof PBR_SETS)[number];
export const PBR_MAPS = ['albedo', 'normal', 'roughness'] as const;
export type PbrMap = (typeof PBR_MAPS)[number];

export const ENVIRONMENT_URL = 'env/night_city_1k.hdr';
export const DRACO_DECODER_PATH = 'draco/';

export const textureUrl = (key: PbrKey, map: PbrMap): string => `textures/${key}/${map}.webp`;

/** Modèles uniques des œuvres (dédupliqués). */
export function modelUrls(rooms: readonly RoomModel[]): string[] {
  return [...new Set(rooms.flatMap((r) => r.exhibits.map((e) => assetPath(e.modelUrl))))];
}

/** Nombre total d'éléments suivis par la barre de progression (modèles, textures, HDRI, polices). */
export function manifestSize(rooms: readonly RoomModel[]): number {
  return modelUrls(rooms).length + PBR_SETS.length * PBR_MAPS.length + 2;
}

/** Pourcentage affiché (entier, borné, jamais 100 % avant la fin). */
export function progressPercent(loaded: number, total: number, done: boolean): number {
  if (done) return 100;
  if (total <= 0) return 0;
  return Math.min(99, Math.floor((loaded / total) * 100));
}
