import type { RoomModel } from './museumData';
import type { Rect } from './path';
import { vec3, type Vec3 } from './vec';

/** Plan du musée : 4 salles contiguës le long de -Z, reliées par des embrasures (aucun chargement). */
export const EYE_HEIGHT = 1.65;
export const ROOM_WIDTH = 12;
export const ROOM_HEIGHTS: readonly number[] = [5, 5.6, 6.4, 7.6];
export const DOORWAY = Object.freeze({ width: 3.2, height: 3.8 });
export const PAINTING = Object.freeze({ width: 2.4, height: 1.6, centerY: 2.15 });
export const PEDESTAL = Object.freeze({ width: 2.9, length: 6.2, height: 0.42 });
export const PORTAL_GANTRY = Object.freeze({ width: 5.4, height: 5.2, ringRadius: 1.75 });
/** Façade monumentale et parvis (z > 0). */
export const FACADE = Object.freeze({
  width: 26,
  height: 9.2,
  columnXs: [-7.6, -5.2, -2.75, 2.75, 5.2, 7.6] as readonly number[],
  columnZ: 1.6,
  /** Parvis, chaussée et trottoir d'en face, praticables en visite libre. */
  plazaHalfWidth: 12.4,
  plazaDepth: 18.8
});

/** Clé « salle:œuvre » d'un tableau. */
export const exhibitKeyOf = (roomIndex: number, exhibitIndex: number): string => `${roomIndex}:${exhibitIndex}`;

const FIRST_GAP = 5;
const PAINTING_GAP = 5.5;
const CENTERPIECE_GAP = 8.5;
const TAIL = 5;
const EXIT_TAIL = 13;
const VIEW_DISTANCE = 4.2;
const VIEW_OFFSET = 1.35;
const HOLO_OUT = 1.7;

export interface PaintingSlot {
  readonly exhibitId: string;
  readonly roomIndex: number;
  readonly exhibitIndex: number;
  /** -1 : mur gauche (x négatif), +1 : mur droit. */
  readonly side: -1 | 1;
  readonly center: Vec3;
  /** Normale du tableau, tournée vers l'intérieur de la salle. */
  readonly normal: Vec3;
  /** Où se stabilise le mini-hologramme une fois sorti du cadre. */
  readonly holoTarget: Vec3;
}

export interface CenterpieceSlot {
  readonly center: Vec3;
  /** Rotation Y de la voiture : avant orienté vers le fond de la salle (-Z). */
  readonly yaw: number;
  readonly footprint: Rect;
}

export interface ExitPortalSlot {
  readonly center: Vec3;
  readonly arrival: Vec3;
}

export interface RoomLayout {
  readonly index: number;
  readonly zStart: number;
  readonly zEnd: number;
  readonly width: number;
  readonly height: number;
  readonly paintings: readonly PaintingSlot[];
  readonly centerpiece: CenterpieceSlot | null;
  readonly exitPortal: ExitPortalSlot | null;
}

export type StopKind = 'entrance' | 'exhibit' | 'centerpiece' | 'exit';

export interface Stop {
  readonly kind: StopKind;
  readonly roomIndex: number;
  readonly eye: Vec3;
  readonly look: Vec3;
  /** Index de l'œuvre dans sa salle (arrêts « exhibit » uniquement). */
  readonly exhibitIndex: number;
}

export interface MuseumPlan {
  readonly rooms: readonly RoomLayout[];
  readonly stops: readonly Stop[];
  /** Z des murs percés : façade (0) puis cloisons entre salles. */
  readonly doorwayZs: readonly number[];
  readonly obstacles: readonly Rect[];
}

type Item = { readonly type: 'painting'; readonly exhibitIndex: number } | { readonly type: 'centerpiece' };

/** Ordre des éléments d'une salle : la pièce maîtresse occupe le milieu. */
export function roomItems(room: RoomModel): Item[] {
  const items: Item[] = room.exhibits.map((_, exhibitIndex) => ({ type: 'painting', exhibitIndex }));
  if (room.centerpiece) items.splice(Math.floor(items.length / 2), 0, { type: 'centerpiece' });
  return items;
}

function itemZs(items: readonly Item[], zStart: number): number[] {
  const zs: number[] = [];
  items.forEach((item, i) => {
    const prev = items[i - 1];
    const big = item.type === 'centerpiece' || prev?.type === 'centerpiece';
    const gap = i === 0 ? FIRST_GAP : big ? CENTERPIECE_GAP : PAINTING_GAP;
    zs.push((zs[i - 1] ?? zStart) - gap);
  });
  return zs;
}

function paintingSlot(room: RoomModel, exhibitIndex: number, z: number, side: -1 | 1): PaintingSlot {
  const wallX = side * (ROOM_WIDTH / 2 - 0.08);
  return {
    exhibitId: room.exhibits[exhibitIndex].id,
    roomIndex: room.index,
    exhibitIndex,
    side,
    center: vec3(wallX, PAINTING.centerY, z),
    normal: vec3(-side, 0, 0),
    holoTarget: vec3(wallX - side * HOLO_OUT, 1.95, z)
  };
}

function centerpieceSlot(z: number): CenterpieceSlot {
  const hw = PEDESTAL.width / 2;
  const hl = PEDESTAL.length / 2;
  return { center: vec3(0, 0, z), yaw: Math.PI, footprint: { x0: -hw, x1: hw, z0: z - hl, z1: z + hl } };
}

/** Disposition d'une salle à partir de son mur d'entrée. */
export function layoutRoom(room: RoomModel, zStart: number, isLast: boolean): RoomLayout {
  const items = roomItems(room);
  const zs = itemZs(items, zStart);
  const paintings: PaintingSlot[] = [];
  let centerpiece: CenterpieceSlot | null = null;
  items.forEach((item, i) => {
    if (item.type === 'centerpiece') centerpiece = centerpieceSlot(zs[i]);
    else paintings.push(paintingSlot(room, item.exhibitIndex, zs[i], paintings.length % 2 === 0 ? -1 : 1));
  });
  const zEnd = (zs[zs.length - 1] ?? zStart) - (isLast ? EXIT_TAIL : TAIL);
  const exitPortal = isLast ? { center: vec3(0, 0, zEnd + 4), arrival: vec3(0, EYE_HEIGHT, zEnd + 3.2) } : null;
  return { index: room.index, zStart, zEnd, width: ROOM_WIDTH, height: ROOM_HEIGHTS[room.index] ?? 6, paintings, centerpiece, exitPortal };
}

export function paintingStop(slot: PaintingSlot): Stop {
  return {
    kind: 'exhibit',
    roomIndex: slot.roomIndex,
    exhibitIndex: slot.exhibitIndex,
    // Léger décalage vers l'entrée : le tableau et l'hologramme qui en sort sont vus de trois-quarts.
    eye: vec3(slot.center.x - slot.side * VIEW_DISTANCE, EYE_HEIGHT, slot.center.z + VIEW_OFFSET),
    look: vec3(slot.center.x - slot.side * 1.1, 1.95, slot.center.z + 0.15)
  };
}

/** Vue trois-quarts avant de la voiture, côté gauche. */
export function centerpieceStop(slot: CenterpieceSlot, roomIndex: number): Stop {
  const z = slot.center.z;
  return { kind: 'centerpiece', roomIndex, exhibitIndex: -1, eye: vec3(-3.7, 1.95, z - 4.6), look: vec3(0, 0.95, z - 0.5) };
}

export function exitStop(slot: ExitPortalSlot, roomIndex: number): Stop {
  const z = slot.center.z;
  return { kind: 'exit', roomIndex, exhibitIndex: -1, eye: vec3(0, EYE_HEIGHT, z + 8.5), look: vec3(0, 2.5, z) };
}

export const ENTRANCE_STOP: Stop = Object.freeze({
  kind: 'entrance',
  roomIndex: -1,
  exhibitIndex: -1,
  eye: vec3(0, 1.2, 15),
  look: vec3(0, 3.6, 0)
});

function roomStops(layout: RoomLayout): Stop[] {
  const stops: Stop[] = layout.paintings.map(paintingStop);
  if (layout.centerpiece) stops.push(centerpieceStop(layout.centerpiece, layout.index));
  stops.sort((a, b) => b.eye.z - a.eye.z);
  if (layout.exitPortal) stops.push(exitStop(layout.exitPortal, layout.index));
  return stops;
}

/** Plan complet : salles, arrêts de la visite guidée, embrasures et obstacles. */
export function planMuseum(rooms: readonly RoomModel[]): MuseumPlan {
  const layouts: RoomLayout[] = [];
  let z = 0;
  rooms.forEach((room, i) => {
    const layout = layoutRoom(room, z, i === rooms.length - 1);
    layouts.push(layout);
    z = layout.zEnd;
  });
  return {
    rooms: layouts,
    stops: [ENTRANCE_STOP, ...layouts.flatMap(roomStops)],
    doorwayZs: layouts.map((l) => l.zStart),
    obstacles: layouts.flatMap((l) => (l.centerpiece ? [l.centerpiece.footprint] : []))
  };
}

/** Salle contenant la profondeur z (-1 dehors, devant la façade). */
export function roomIndexAt(plan: MuseumPlan, z: number): number {
  return plan.rooms.findIndex((r) => z <= r.zStart && z > r.zEnd);
}
