import type { MuseumPlan, Stop } from './layout';
import { pathLength, planPath, samplePath, walkLook } from './path';
import { portalArrival } from './portalPose';
import { headBob, walkDuration } from './tour';
import { easeInOut, lerp3, smoothstep, vec3, type Vec3 } from './vec';

/** Pose de la caméra (position de l'œil, point regardé) : calculée sans Three.js. */
export interface Pose {
  readonly eye: Vec3;
  readonly look: Vec3;
}

/** paths[i] : itinéraire de l'arrêt i-1 vers l'arrêt i (paths[0] vide). */
export function buildTourPaths(plan: MuseumPlan): Vec3[][] {
  return plan.stops.map((stop, i) => (i === 0 ? [stop.eye] : planPath(plan.stops[i - 1].eye, stop.eye, plan.doorwayZs, plan.obstacles)));
}

export function walkTimes(paths: readonly Vec3[][]): number[] {
  return paths.map((p, i) => (i === 0 ? 0 : walkDuration(pathLength(p))));
}

export const stopPose = (stop: Stop): Pose => ({ eye: stop.eye, look: stop.look });

/** Pendant la marche : déplacement doux le long du chemin, balancement de tête, regard qui anticipe. */
export function walkPose(path: readonly Vec3[], from: Stop, to: Stop, t: number, duration: number, bob = true): Pose {
  const sample = samplePath(path, easeInOut(t));
  const dy = bob ? headBob(t, duration) : 0;
  return { eye: vec3(sample.point.x, sample.point.y + dy, sample.point.z), look: walkLook(from.look, to.look, sample, t, smoothstep) };
}

/** Pendant l'ouverture des portes : léger avancement vers le seuil. */
export function openingPose(entrance: Stop, t: number): Pose {
  const k = easeInOut(Math.min(Math.max(t, 0), 1));
  return { eye: vec3(entrance.eye.x, entrance.eye.y, entrance.eye.z - 2.5 * k), look: entrance.look };
}

/** Traversée du portail : l'œil est aspiré dans le vortex. */
export function warpPose(exit: Stop, plan: MuseumPlan, t: number): Pose {
  const into = portalArrival(plan);
  return { eye: lerp3(exit.eye, into, Math.min(Math.max(t, 0), 1) ** 2), look: vec3(into.x, into.y + 0.6, into.z - 6) };
}
