import type { Vec2, Vec3 } from './math';

/**
 * Géométrie pure des roues : profil de pneu, branches de jante, perçages de disque.
 * Convention locale : l'axe de rotation est x (x > 0 = face extérieure), le rayon est dans le plan (y, z).
 */

/** Profil (rayon, position axiale) d'un pneu taille basse, à faire tourner autour de l'axe (lathe). */
export function tireProfile(radius: number, width: number, rimRadius: number): Vec2[] {
  const h = width * 0.5;
  const shoulder = radius - 0.018;
  return [
    { x: rimRadius, y: -h * 0.86 },
    { x: rimRadius + (radius - rimRadius) * 0.45, y: -h * 1.0 },
    { x: shoulder - 0.012, y: -h * 0.97 },
    { x: shoulder, y: -h * 0.9 },
    { x: radius - 0.004, y: -h * 0.78 },
    { x: radius, y: -h * 0.6 },
    { x: radius, y: h * 0.6 },
    { x: radius - 0.004, y: h * 0.78 },
    { x: shoulder, y: h * 0.9 },
    { x: shoulder - 0.012, y: h * 0.97 },
    { x: rimRadius + (radius - rimRadius) * 0.45, y: h * 1.0 },
    { x: rimRadius, y: h * 0.86 }
  ];
}

export interface SpokeArm {
  readonly hubAngle: number;
  readonly rimAngle: number;
}

/** Jante à `count` branches en Y : chaque branche se dédouble vers la jante. */
export function ySpokeLayout(count: number, hubSplit: number, rimSplit: number): SpokeArm[] {
  const arms: SpokeArm[] = [];
  for (let s = 0; s < count; s++) {
    const base = (s / count) * Math.PI * 2;
    for (const sign of [-1, 1]) {
      arms.push({ hubAngle: base + sign * hubSplit, rimAngle: base + sign * rimSplit });
    }
  }
  return arms;
}

export interface SpokeBeamSpec {
  readonly hubRadius: number;
  readonly rimRadius: number;
  /** Position axiale au moyeu et à la jante (jante concave : moyeu en retrait). */
  readonly hubX: number;
  readonly rimX: number;
  readonly hubWidth: number;
  readonly rimWidth: number;
  readonly depth: number;
}

/**
 * 8 sommets d'une branche de jante (poutre effilée) : 4 au moyeu puis 4 à la jante,
 * ordre [avant-bas, avant-haut, arrière-haut, arrière-bas] dans chaque quadruplet.
 */
export function spokeBeamVertices(arm: SpokeArm, spec: SpokeBeamSpec): Vec3[] {
  const end = (angle: number, radius: number, x: number, width: number): Vec3[] => {
    const cy = Math.cos(angle);
    const cz = Math.sin(angle);
    const ty = -cz;
    const tz = cy;
    const hw = width * 0.5;
    const hd = spec.depth * 0.5;
    const at = (side: number, axial: number): Vec3 => ({
      x: x + axial,
      y: cy * radius + ty * hw * side,
      z: cz * radius + tz * hw * side
    });
    return [at(-1, hd), at(1, hd), at(1, -hd), at(-1, -hd)];
  };
  return [
    ...end(arm.hubAngle, spec.hubRadius, spec.hubX, spec.hubWidth),
    ...end(arm.rimAngle, spec.rimRadius, spec.rimX, spec.rimWidth)
  ];
}

/** Indices des 12 triangles d'une poutre à 8 sommets (voir `spokeBeamVertices`). */
export const BEAM_INDICES: readonly number[] = [
  0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0, 0, 1, 2, 0, 2, 3, 4, 7, 6, 4, 6, 5
];

/** Positions angulaires régulières (écrous, perçages…). */
export function polarPoints(count: number, radius: number, phase = 0): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < count; i++) {
    const a = phase + (i / count) * Math.PI * 2;
    out.push({ x: Math.cos(a) * radius, y: Math.sin(a) * radius });
  }
  return out;
}

/** Perçages d'un disque de frein ventilé : plusieurs couronnes décalées. */
export function brakeDiscHoles(rings: number, perRing: number, innerR: number, outerR: number): Vec2[] {
  const holes: Vec2[] = [];
  for (let r = 0; r < rings; r++) {
    const radius = rings === 1 ? (innerR + outerR) / 2 : innerR + ((outerR - innerR) * r) / (rings - 1);
    holes.push(...polarPoints(perRing, radius, (r * Math.PI) / perRing));
  }
  return holes;
}
