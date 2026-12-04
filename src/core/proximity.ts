import { exhibitKeyOf, type MuseumPlan } from './layout';
import { forwardOf } from './freeWalk';

/** Cibles interactives de la visite libre (touche E). */
export type TargetKind = 'exhibit' | 'portal' | 'door';

export interface Target {
  readonly key: string;
  readonly kind: TargetKind;
  readonly x: number;
  readonly z: number;
}

export const INTERACT_RANGE = 3.4;

export function targetsFromPlan(plan: MuseumPlan): Target[] {
  const targets: Target[] = [{ key: 'door', kind: 'door', x: 0, z: 1.2 }];
  for (const room of plan.rooms) {
    for (const p of room.paintings) targets.push({ key: exhibitKeyOf(p.roomIndex, p.exhibitIndex), kind: 'exhibit', x: p.holoTarget.x, z: p.center.z });
    if (room.exitPortal) targets.push({ key: 'portal', kind: 'portal', x: room.exitPortal.center.x, z: room.exitPortal.center.z + 1 });
  }
  return targets;
}

/** Cible la plus proche, à portée et devant le visiteur (cône de ~110°). */
export function nearestTarget(x: number, z: number, yaw: number, targets: readonly Target[], range = INTERACT_RANGE): Target | null {
  const f = forwardOf(yaw);
  let best: Target | null = null;
  let bestD = range;
  for (const t of targets) {
    const [dx, dz] = [t.x - x, t.z - z];
    const d = Math.hypot(dx, dz);
    const facing = d < 0.5 || (dx * f.x + dz * f.z) / d > 0.35;
    if (d <= bestD && facing) {
      best = t;
      bestD = d;
    }
  }
  return best;
}

/** Invite contextuelle ; rien si l'action est sans effet (portes déjà ouvertes, hologramme déjà projeté). */
export function promptFor(target: Target, doorOpen: boolean, activeKey: string | null = null): string | null {
  if (target.kind === 'door') return doorOpen ? null : '[ Appuyer sur E ]  Ouvrir les portes du musée';
  if (target.key === activeKey) return null;
  if (target.kind === 'portal') return '[ Appuyer sur E ]  Traverser le portail';
  return "[ Appuyer sur E ]  Projeter l'hologramme";
}
