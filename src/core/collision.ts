import { DOORWAY, FACADE, type MuseumPlan } from './layout';
import type { Rect } from './path';
import { benchPlacements, bollardPlacements, lampPlacements, STREET, treePlacements } from './streetLayout';

/** Zone praticable en visite libre : salles, embrasures, parvis ; obstacles : socle, pylônes, colonnes. */
export interface WalkArea {
  readonly rooms: readonly Rect[];
  readonly doorways: readonly Rect[];
  readonly obstacles: readonly Rect[];
}

export interface Point2 {
  readonly x: number;
  readonly z: number;
}

export const PLAYER_RADIUS = 0.45;
const DOOR_DEPTH = 0.3;

const square = (x: number, z: number, half: number): Rect => ({ x0: x - half, x1: x + half, z0: z - half, z1: z + half });

function doorwayRect(z: number): Rect {
  return { x0: -DOORWAY.width / 2, x1: DOORWAY.width / 2, z0: z - DOOR_DEPTH, z1: z + DOOR_DEPTH };
}

/** Mobilier urbain infranchissable : mâts, jardinières, troncs, bancs, potelets, totem. */
export function streetObstacles(): Rect[] {
  const trees = treePlacements().map((t) => square(t.x, t.z, t.z < STREET.curbNear ? 1.2 : 0.2));
  const benches = benchPlacements().map((b) => square(b.x, b.z, 0.95));
  return [
    ...lampPlacements().map((l) => square(l.x, l.z, 0.15)),
    ...bollardPlacements().map((b) => square(b.x, b.z, 0.1)),
    ...trees,
    ...benches,
    square(8.9, STREET.curbNear - 1.1, 0.4)
  ];
}

/** Construit la zone praticable ; la porte d'entrée n'est franchissable que si elle est ouverte. */
export function buildWalkArea(plan: MuseumPlan, entranceOpen: boolean): WalkArea {
  const rooms: Rect[] = plan.rooms.map((r) => ({ x0: -r.width / 2, x1: r.width / 2, z0: r.zEnd, z1: r.zStart }));
  rooms.push({ x0: -FACADE.plazaHalfWidth, x1: FACADE.plazaHalfWidth, z0: 0.5, z1: FACADE.plazaDepth });
  const doorways = plan.doorwayZs.filter((_z, i) => i > 0 || entranceOpen).map(doorwayRect);
  const obstacles: Rect[] = [...plan.obstacles, ...FACADE.columnXs.map((x) => square(x, FACADE.columnZ, 0.42)), ...streetObstacles()];
  for (const r of plan.rooms) {
    if (!r.exitPortal) continue;
    for (const s of [-1, 1]) obstacles.push(square(r.exitPortal.center.x + s * 2.7, r.exitPortal.center.z, 0.4));
  }
  return { rooms, doorways, obstacles };
}

const inside = (p: Point2, r: Rect, mx: number, mz: number): boolean => p.x >= r.x0 + mx && p.x <= r.x1 - mx && p.z >= r.z0 + mz && p.z <= r.z1 - mz;

/** Le disque du visiteur tient-il dans une salle ou une embrasure, hors de tout obstacle ? */
export function isWalkable(p: Point2, area: WalkArea, radius = PLAYER_RADIUS): boolean {
  const free = area.rooms.some((r) => inside(p, r, radius, radius)) || area.doorways.some((d) => inside(p, d, radius, -radius));
  return free && !area.obstacles.some((o) => inside(p, o, -radius, -radius));
}

/** Déplacement avec glissement le long des murs (axe par axe). */
export function moveWithCollisions(p: Point2, dx: number, dz: number, area: WalkArea, radius = PLAYER_RADIUS): Point2 {
  const full = { x: p.x + dx, z: p.z + dz };
  if (isWalkable(full, area, radius)) return full;
  const alongX = { x: p.x + dx, z: p.z };
  if (dx !== 0 && isWalkable(alongX, area, radius)) return alongX;
  const alongZ = { x: p.x, z: p.z + dz };
  if (dz !== 0 && isWalkable(alongZ, area, radius)) return alongZ;
  return p;
}
