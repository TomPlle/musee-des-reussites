import type { Pose } from './camera';
import { EYE_HEIGHT, type MuseumPlan, type Stop } from './layout';
import type { RoomModel } from './museumData';
import type { TourState } from './tour';
import { damp, distance, lerp3, vec3 } from './vec';

/** Navigation du menu « Échap » : arborescence des salles, cibles de téléportation, salles rendues. */
export interface MenuEntry {
  readonly label: string;
  /** Index de l'arrêt de la visite guidée correspondant. */
  readonly stopIndex: number;
}

export interface MenuRoom {
  readonly roomIndex: number;
  readonly label: string;
  readonly entries: readonly MenuEntry[];
}

/** Distance entre le seuil d'une salle et le point d'arrivée d'une téléportation « salle ». */
export const ROOM_ENTRY_DEPTH = 1.5;

function entryLabel(stop: Stop, room: RoomModel): string {
  if (stop.kind === 'centerpiece') return room.centerpiece?.title ?? 'Pièce maîtresse';
  if (stop.kind === 'exit') return 'Portail de retour';
  return room.exhibits[stop.exhibitIndex].title;
}

/** « Salle N (début – fin) » suivie de ses innovations, dans l'ordre de la visite. */
export function menuTree(rooms: readonly RoomModel[], plan: MuseumPlan): MenuRoom[] {
  return rooms.map((room, roomIndex) => ({
    roomIndex,
    label: `Salle ${roomIndex + 1} (${room.periodLabel})`,
    entries: plan.stops.flatMap((stop, stopIndex) => (stop.roomIndex === roomIndex ? [{ label: entryLabel(stop, room), stopIndex }] : []))
  }));
}

/** Premier arrêt d'une salle (là où mène la visite guidée après une téléportation « salle »). */
export function firstStopOfRoom(plan: MuseumPlan, roomIndex: number): number {
  return plan.stops.findIndex((s) => s.roomIndex === roomIndex);
}

/** Pose juste après le seuil d'une salle, regard dans l'axe. */
export function roomEntryPose(plan: MuseumPlan, roomIndex: number): Pose {
  const z = plan.rooms[roomIndex].zStart - ROOM_ENTRY_DEPTH;
  return { eye: vec3(0, EYE_HEIGHT, z), look: vec3(0, EYE_HEIGHT, z - 10) };
}

/** Téléportation face à une œuvre : visite guidée à l'arrêt, portes déjà franchies. */
export const teleportTour = (index: number, now: number): TourState => ({ index, phase: 'viewing', since: now, from: index, doorOpen: true });

/** Premier arrêt de la visite (l'iPhone) : le menu Échap et la visite libre s'ouvrent une fois arrivé devant. */
export const UNLOCK_STOP = 1;

/** Navigation libre débloquée (définitivement) dès que la visite guidée est arrivée à l'iPhone. */
export function navigationUnlocked(state: TourState, already: boolean): boolean {
  return already || (state.index >= UNLOCK_STOP && state.phase === 'viewing');
}

/** Arrêt précédent accessible depuis l'arrêt courant (jamais l'entrée une fois dedans), ou null. */
export function previousStop(state: TourState): number | null {
  return state.phase === 'viewing' && state.index > 1 ? state.index - 1 : null;
}

/**
 * Salles à rendre : la salle courante et ses voisines (le dehors ne montre que la salle 1).
 * Les autres sont masquées et leurs animations mises en pause.
 */
export function visibleRooms(current: number, count: number): boolean[] {
  const at = Math.max(current, 0);
  return Array.from({ length: count }, (_, i) => Math.abs(i - at) <= 1);
}

/** Au-delà de cette distance, la caméra saute directement (téléportation) au lieu de glisser. */
export const SNAP_DISTANCE = 4;

/**
 * Lissage de la caméra par amortissement exponentiel (indépendant du nombre d'images par seconde).
 * Sans pose précédente ou après un saut lointain, la cible est reprise telle quelle.
 */
export function followPose(prev: Pose | null, target: Pose, dt: number, rate: number): Pose {
  if (!prev || distance(prev.eye, target.eye) > SNAP_DISTANCE) return target;
  const k = damp(rate, dt);
  return { eye: lerp3(prev.eye, target.eye, k), look: lerp3(prev.look, target.look, k) };
}
