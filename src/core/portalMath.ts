import type { Rng } from './rng';
import { add, lerp3, scale, sub, vec3, type Vec3 } from './vec';

/** Éclair par déplacement du point milieu : 2^depth + 1 points, extrémités fixes. */
export function lightningPath(a: Vec3, b: Vec3, rng: Rng, depth = 5, jitter = 0.3): Vec3[] {
  let pts: Vec3[] = [a, b];
  let amplitude = jitter * Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  for (let level = 0; level < depth; level++) {
    const next: Vec3[] = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const mid = lerp3(pts[i - 1], pts[i], 0.5);
      const offset = vec3((rng() - 0.5) * amplitude, (rng() - 0.5) * amplitude, (rng() - 0.5) * amplitude * 0.4);
      next.push(add(mid, offset), pts[i]);
    }
    pts = next;
    amplitude *= 0.5;
  }
  return pts;
}

export interface VortexParticle {
  readonly position: Vec3;
  readonly alpha: number;
}

const GOLDEN_ANGLE = 2.399963;

/** Particule aspirée en spirale vers le cœur du vortex (cycle périodique). */
export function vortexParticle(i: number, count: number, time: number, radius: number, depth: number): VortexParticle {
  const u = (i / count + time * 0.16) % 1;
  const r = radius * (1 - u) ** 0.85;
  const angle = i * GOLDEN_ANGLE + time * 1.4 + u * 9;
  const alpha = Math.min(u * 6, 1) * Math.min((1 - u) * 4, 1);
  return { position: vec3(Math.cos(angle) * r, Math.sin(angle) * r, -u * depth), alpha };
}

/** Un arc électrique est visible par intermittence (créneaux pseudo-aléatoires). */
export function arcVisible(time: number, k: number): boolean {
  return Math.sin(time * (11 + k * 3.7) + k * 1.9) + Math.sin(time * (4.3 + k) + k) > 0.1;
}

/** Point sur l'anneau du portique (plan XY), utilisé comme point d'impact des arcs. */
export function ringPoint(center: Vec3, radius: number, angle: number): Vec3 {
  return add(center, vec3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0));
}

/** Avance de la caméra vers le vortex lors de la traversée (accélération progressive). */
export function warpApproach(from: Vec3, into: Vec3, t: number): Vec3 {
  const k = Math.min(Math.max(t, 0), 1) ** 2;
  return add(from, scale(sub(into, from), k));
}
