import * as THREE from 'three';
import type { RoomTheme } from '../core/themes';
import { pbrMaterial, type MuseumAssets } from './assets';
import {
  brushedAluminium,
  canvasTexture,
  carbonWeave,
  etherealHex,
  formedConcrete,
  frostedGlass,
  hinokiFrame,
  hinokiWood,
  satinResin
} from './textures';

/** Matériaux d'une salle : la finition progresse du bois et du béton vers le verre éthéré. */
export interface RoomMaterials {
  readonly floor: THREE.MeshStandardMaterial;
  readonly wall: THREE.MeshStandardMaterial;
  readonly wainscot: THREE.MeshStandardMaterial;
  readonly ceiling: THREE.MeshStandardMaterial;
  readonly trim: THREE.MeshStandardMaterial;
  readonly frame: THREE.MeshStandardMaterial;
}

/** Texture répétée tous les `tile` mètres (les UV des surfaces sont métriques). */
function tiled(texture: THREE.Texture, tile: number): THREE.Texture {
  texture.repeat.set(1 / tile, 1 / tile);
  return texture;
}

function standard(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ side: THREE.FrontSide, ...params });
}

type Pbr = MuseumAssets['pbr'] | null;

/** Salle 1 : parquet de hinoki et béton banché en textures PBR (albédo, normales, rugosité). */
function hinokiConcrete(theme: RoomTheme, pbr: Pbr): RoomMaterials {
  const wood = tiled(canvasTexture(512, 512, hinokiWood, 11), 3.2);
  const concrete = tiled(canvasTexture(512, 512, formedConcrete, 12), 2.4);
  const frameWood = tiled(canvasTexture(256, 256, hinokiFrame, 13), 0.8);
  return {
    floor: pbr
      ? pbrMaterial(pbr.hinoki, 1 / 2.6, 1 / 2.6, { roughness: 1, color: 0xe2cdb4 })
      : standard({ map: wood, roughness: theme.floorRoughness, metalness: 0, color: 0xc9b9a6 }),
    wall: pbr ? pbrMaterial(pbr.concrete, 1 / 3, 1 / 3, { roughness: 1, color: 0xaab3bb }) : standard({ map: concrete, roughness: theme.wallRoughness, color: 0xaaa69f }),
    wainscot: standard({ map: frameWood, roughness: 0.7, color: 0xc7a37a }),
    ceiling: standard({ map: concrete, roughness: 1, color: 0x5d5b58 }),
    trim: standard({ map: frameWood, roughness: 0.65, color: 0xa47a4c }),
    frame: standard({ map: frameWood, roughness: 0.55, color: 0xd2a874 })
  };
}

function aluminiumCarbon(theme: RoomTheme): RoomMaterials {
  const alu = tiled(canvasTexture(512, 512, brushedAluminium, 21), 2.4);
  const carbon = tiled(canvasTexture(256, 256, carbonWeave, 22), 0.6);
  return {
    floor: standard({ map: carbon, roughness: theme.floorRoughness, metalness: theme.floorMetalness, color: 0x9aa3b0 }),
    wall: standard({ map: alu, roughness: theme.wallRoughness, metalness: theme.wallMetalness, color: 0x6f7782 }),
    wainscot: standard({ map: carbon, roughness: 0.35, metalness: 0.4, color: 0x8892a0 }),
    ceiling: standard({ map: carbon, roughness: 0.8, metalness: 0.1, color: 0x2a2f36 }),
    trim: standard({ color: 0xc8d0da, roughness: 0.3, metalness: 0.95 }),
    frame: standard({ color: 0xd5dde6, roughness: 0.25, metalness: 1 })
  };
}

/** Salle 3 : verre dépoli, sol en dalles de granit poli (PBR). */
function frostedGlassRoom(theme: RoomTheme, pbr: Pbr): RoomMaterials {
  const glass = tiled(canvasTexture(256, 512, frostedGlass, 31), 2);
  const resin = tiled(canvasTexture(256, 256, satinResin, 32), 2);
  return {
    floor: pbr
      ? pbrMaterial(pbr.granite, 1 / 2.2, 1 / 2.2, { roughness: 0.85, metalness: theme.floorMetalness, color: 0xa9b1ba })
      : standard({ map: resin, roughness: theme.floorRoughness, metalness: theme.floorMetalness, color: 0xb9c2cc }),
    wall: standard({ map: glass, emissiveMap: glass, emissive: 0xdbe8ff, emissiveIntensity: 0.24, roughness: theme.wallRoughness, color: 0xa3adba }),
    wainscot: standard({ color: 0xe9eef4, roughness: 0.35, metalness: 0.6 }),
    ceiling: standard({ map: glass, emissiveMap: glass, emissive: 0xffffff, emissiveIntensity: 0.16, roughness: 0.85, color: 0x8a94a0 }),
    trim: standard({ color: 0xf1f4f8, roughness: 0.32, metalness: 0.7 }),
    frame: standard({ color: 0xd3d9e0, roughness: 0.42, metalness: 0.7 })
  };
}

function etherealWhite(theme: RoomTheme): RoomMaterials {
  const hex = tiled(canvasTexture(512, 512, etherealHex, 41), 1.6);
  return {
    floor: standard({ color: 0x0b111a, roughness: theme.floorRoughness, metalness: theme.floorMetalness }),
    wall: standard({ map: hex, emissiveMap: hex, emissive: 0x9fdcff, emissiveIntensity: 0.42, roughness: theme.wallRoughness, color: 0x7e8c9c, transparent: true, opacity: 0.92 }),
    wainscot: standard({ color: 0xc9d6e4, emissive: 0xcfeeff, emissiveIntensity: 0.08, roughness: 0.15, metalness: 0.2 }),
    ceiling: standard({ color: 0x070b12, roughness: 0.85, metalness: 0 }),
    trim: standard({ color: 0xdfe9f3, emissive: 0xd8f3ff, emissiveIntensity: 0.3, roughness: 0.2 }),
    frame: standard({ color: 0xc4d0dc, emissive: 0xbfe9ff, emissiveIntensity: 0.12, roughness: 0.15, metalness: 0.3 })
  };
}

const FACTORIES: Record<RoomTheme['finish'], (theme: RoomTheme, pbr: Pbr) => RoomMaterials> = {
  hinokiConcrete,
  aluminiumCarbon,
  frostedGlass: frostedGlassRoom,
  etherealWhite
};

export function createRoomMaterials(theme: RoomTheme, pbr: Pbr = null): RoomMaterials {
  return FACTORIES[theme.finish](theme, pbr);
}

/** Plan dont les UV sont exprimées en mètres (texture tuilée de façon homogène). */
export function metricPlane(w: number, h: number): THREE.PlaneGeometry {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  return g;
}

/** Cloison percée d'une embrasure centrée (contour en U, UV métriques, origine au sol). */
export function wallWithDoorway(width: number, height: number, door: { width: number; height: number } | null): THREE.ShapeGeometry {
  const [hw, dw] = [width / 2, (door?.width ?? 0) / 2];
  const outline: [number, number][] = door
    ? [[-hw, 0], [-dw, 0], [-dw, door.height], [dw, door.height], [dw, 0], [hw, 0], [hw, height], [-hw, height]]
    : [[-hw, 0], [hw, 0], [hw, height], [-hw, height]];
  return new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))));
}
