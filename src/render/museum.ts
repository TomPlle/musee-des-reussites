import * as THREE from 'three';
import { buildHoloShape } from '../core/holoShapes';
import { exhibitKeyOf, type MuseumPlan } from '../core/layout';
import { assetPath, type RoomModel } from '../core/museumData';
import { visibleRooms } from '../core/navigation';
import { parseHexColor, themeFor } from '../core/themes';
import type { MuseumAssets } from './assets';
import { buildEntrance, type EntranceView } from './entrance';
import { createExteriorMaterials } from './exterior/materials';
import { buildHologram, type HologramView } from './hologram';
import { buildPainting, type PaintingView } from './painting';
import { buildExitPortal, type PortalView } from './portal';
import { buildRoom, roomSign, type RoomView } from './room';
import { buildToyota, type ToyotaView } from './toyota';

interface ExhibitView {
  readonly key: string;
  readonly room: number;
  readonly painting: PaintingView;
  readonly hologram: HologramView;
}

export interface MuseumFrame {
  readonly dt: number;
  readonly time: number;
  /** Clé « salle:œuvre » de l'œuvre dont l'hologramme est projeté, ou null (la Toyota est toujours active). */
  readonly activeExhibit: string | null;
  /** Ouverture des portes monumentales (0 → 1). */
  readonly doorOpenness: number;
  /** Faux une fois les portes refermées derrière le visiteur : l'extérieur n'est plus rendu. */
  readonly exteriorVisible: boolean;
  /** Faux tant que le visiteur est dehors portes closes : les salles ne sont pas rendues. */
  readonly interiorVisible: boolean;
  /** Salle où se trouve la caméra (-1 dehors) : seules elle et ses voisines sont rendues et animées. */
  readonly roomIndex: number;
  readonly toyotaFocus: number;
  readonly portalSurge: number;
}

export interface MuseumView {
  readonly group: THREE.Group;
  /** Vrai quand les ombres (statiques) doivent être recalculées à cette image. */
  update(frame: MuseumFrame): boolean;
  /** Rend tous les hologrammes visibles le temps de précompiler leurs shaders. */
  revealForCompile(on: boolean): void;
}

export const exhibitKey = exhibitKeyOf;

function buildExhibits(rooms: readonly RoomModel[], plan: MuseumPlan, views: readonly RoomView[], assets: MuseumAssets, group: THREE.Group): ExhibitView[] {
  return plan.rooms.flatMap((layout, r) => {
    const room = rooms[r];
    const theme = themeFor(r);
    const holoColor = parseHexColor(room.holoColor);
    return layout.paintings.map((slot) => {
      const exhibit = room.exhibits[slot.exhibitIndex];
      const shape = buildHoloShape(exhibit.id, 0.95);
      const model = assets.models.get(assetPath(exhibit.modelUrl)) ?? null;
      const painting = buildPainting(slot, exhibit, shape, theme, views[r].materials.frame, room.holoColor);
      const hologram = buildHologram(slot, model, shape, holoColor, parseHexColor(exhibit.beamColor));
      group.add(painting.group, hologram.group);
      return { key: exhibitKey(r, slot.exhibitIndex), room: r, painting, hologram };
    });
  });
}

/** Projecteur à ombres douces au-dessus d'une pièce maîtresse (socle de la Toyota, portail). */
function keySpot(x: number, z: number, height: number, color: number, intensity: number): THREE.Group {
  const spot = new THREE.SpotLight(color, intensity, height * 2.4, 0.62, 0.9, 1.4);
  spot.position.set(x + 1.2, height - 0.3, z + 2.2);
  spot.target.position.set(x, 0, z);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.radius = 6;
  spot.shadow.bias = -0.0005;
  spot.shadow.normalBias = 0.02;
  const g = new THREE.Group();
  g.add(spot, spot.target);
  return g;
}

const holdsLight = (o: THREE.Object3D): boolean => {
  let found = false;
  o.traverse((c) => (found ||= c instanceof THREE.Light));
  return found;
};

/**
 * Objets à masquer pour ne plus rendre un ensemble, en laissant ses lumières en place :
 * le nombre de lumières ne change pas, donc aucun shader n'est recompilé (pas de saccade).
 */
function hideableParts(root: THREE.Object3D): THREE.Object3D[] {
  return root.children.flatMap(partsOf);
}

function partsOf(o: THREE.Object3D): THREE.Object3D[] {
  if (o instanceof THREE.Light) return [];
  return holdsLight(o) ? hideableParts(o) : [o];
}

function castFrom(object: THREE.Object3D): void {
  object.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial) o.castShadow = o.receiveShadow = true;
  });
}

/** Une animation propre à une salle (Toyota, portail, décor) : mise en pause quand la salle n'est pas rendue. */
type RoomAnimation = (f: MuseumFrame) => void;

interface RoomSet {
  readonly parts: THREE.Object3D[][];
  readonly animations: RoomAnimation[][];
}

function buildCenterpieces(rooms: readonly RoomModel[], plan: MuseumPlan, interior: THREE.Group, set: RoomSet): void {
  plan.rooms.forEach((layout, i) => {
    const cp = rooms[i].centerpiece;
    if (layout.centerpiece && cp) {
      const toyota: ToyotaView = buildToyota(layout.centerpiece, cp, layout.height);
      toyota.group.children.slice(0, 2).forEach(castFrom);
      interior.add(toyota.group, keySpot(layout.centerpiece.center.x, layout.centerpiece.center.z, layout.height, 0xe8f0ff, 30));
      set.parts[i].push(...partsOf(toyota.group));
      set.animations[i].push((f) => toyota.update(f.time, f.toyotaFocus));
    }
    if (layout.exitPortal) {
      const portal: PortalView = buildExitPortal(layout.exitPortal, parseHexColor(rooms[i].holoColor));
      castFrom(portal.group);
      interior.add(portal.group, keySpot(layout.exitPortal.center.x, layout.exitPortal.center.z + 2, layout.height, 0xdff4ff, 26));
      set.parts[i].push(...partsOf(portal.group));
      set.animations[i].push((f) => portal.update(f.dt, f.time, f.portalSurge));
    }
  });
}

/** Regroupe, salle par salle, ce qui peut être masqué (jamais les lumières) et ce qui s'anime. */
function buildRoomSet(rooms: readonly RoomModel[], plan: MuseumPlan, assets: MuseumAssets, interior: THREE.Group): { set: RoomSet; exhibits: ExhibitView[] } {
  const roomViews = plan.rooms.map((layout, i) => buildRoom(layout, themeFor(i), parseHexColor(rooms[i].holoColor), i === plan.rooms.length - 1, assets.pbr));
  roomViews.forEach((v) => interior.add(v.group));
  const set: RoomSet = { parts: roomViews.map((v) => hideableParts(v.group)), animations: roomViews.map((v) => [(f: MuseumFrame) => v.update(f.time)]) };
  plan.rooms.slice(1).forEach((layout, i) => {
    const sign = roomSign(rooms[i + 1], layout.zStart, rooms[i + 1].holoColor === '#FFFFFF' ? '#f4f7fb' : rooms[i + 1].holoColor);
    interior.add(sign);
    set.parts[i + 1].push(sign);
  });
  const exhibits = buildExhibits(rooms, plan, roomViews, assets, interior);
  for (const e of exhibits) {
    set.parts[e.room].push(...partsOf(e.painting.group));
    set.animations[e.room].push((f) => e.painting.setDim(e.hologram.update(f.dt, f.time, e.key === f.activeExhibit)));
  }
  buildCenterpieces(rooms, plan, interior, set);
  return { set, exhibits };
}

/** Clé de visibilité : change seulement quand l'ensemble des salles rendues change. */
const visibilityKey = (shown: readonly boolean[]): string => shown.map((v) => (v ? 1 : 0)).join('');

/** Assemble les quatre salles contiguës, l'entrée (rue + façade), la Toyota et le portail dans une seule scène. */
export function buildMuseumScene(rooms: readonly RoomModel[], plan: MuseumPlan, assets: MuseumAssets, exteriorEnv: THREE.Texture): MuseumView {
  const group = new THREE.Group();
  const interior = new THREE.Group();
  interior.name = 'salles';
  const { set, exhibits } = buildRoomSet(rooms, plan, assets, interior);
  const entrance: EntranceView = buildEntrance(createExteriorMaterials(assets, exteriorEnv), exteriorEnv);
  group.add(interior, entrance.doors, entrance.exterior, entrance.lights);

  let lastOpenness = -1;
  let lastExterior = true;
  let lastRooms = '';
  /** Masque les salles non adjacentes (rendu et ombres) ; leurs hologrammes sont repliés d'office. */
  function cull(shown: readonly boolean[]): boolean {
    const key = visibilityKey(shown);
    if (key === lastRooms) return false;
    lastRooms = key;
    shown.forEach((on, i) => set.parts[i].forEach((o) => (o.visible = on)));
    for (const e of exhibits) if (!shown[e.room]) e.hologram.group.visible = false;
    return true;
  }

  return {
    group,
    update(f) {
      const shown = visibleRooms(f.roomIndex, plan.rooms.length).map((on) => on && f.interiorVisible);
      const culled = cull(shown);
      shown.forEach((on, i) => on && set.animations[i].forEach((animate) => animate(f)));
      if (f.exteriorVisible !== lastExterior) entrance.setExteriorVisible(f.exteriorVisible);
      if (f.exteriorVisible) entrance.update(f.time);
      const moved = culled || f.doorOpenness !== lastOpenness || f.exteriorVisible !== lastExterior;
      entrance.setOpenness(f.doorOpenness);
      lastOpenness = f.doorOpenness;
      lastExterior = f.exteriorVisible;
      return moved;
    },
    revealForCompile(on) {
      for (const e of exhibits) e.hologram.group.visible = on;
    }
  };
}
