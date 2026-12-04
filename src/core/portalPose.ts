import type { MuseumPlan } from './layout';
import { vec3, type Vec3 } from './vec';

/** Point d'arrivée au cœur du vortex (repli : fond du musée). */
export function portalArrival(plan: MuseumPlan): Vec3 {
  const last = plan.rooms[plan.rooms.length - 1];
  return last?.exitPortal?.arrival ?? vec3(0, 1.65, last ? last.zEnd + 1 : -1);
}
