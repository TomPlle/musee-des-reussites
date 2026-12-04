import type { ParamPoint } from './bodyMesh';
import type { Vec2 } from './math';

/**
 * Dessin des éléments de carrosserie, exprimé en données :
 *  - lignes d'ouvrants et décors latéraux dans l'espace paramétrique (z, t) de la carrosserie ;
 *  - optiques, calandre et feux en coordonnées (x, y) de la vue de face / de dos,
 *    projetées ensuite sur la surface.
 * Les tracés sont décrits pour le côté droit puis symétrisés.
 */

/** Lignes d'ouvrants (portière, capot, coffre, bas de caisse). */
export const PANEL_PATHS: Readonly<Record<string, readonly ParamPoint[]>> = Object.freeze({
  doorFront: [[0.79, 2.75], [0.81, 4.0], [0.8, 5.5], [0.73, 6.8], [0.69, 7.08]],
  doorRear: [[-0.52, 2.75], [-0.5, 4.0], [-0.5, 5.6], [-0.49, 6.85], [-0.47, 7.08]],
  doorBottom: [[0.79, 2.75], [-0.52, 2.75]],
  bPillar: [[-0.45, 7.1], [-0.5, 7.88]],
  hoodSide: [[0.93, 6.55], [1.5, 6.6], [1.95, 6.7], [2.14, 7.1], [2.2, 8.2], [2.22, 10]],
  cowl: [[0.93, 6.55], [0.9, 8.0], [0.885, 10]],
  bumperSplit: [[1.86, 4.3], [1.96, 5.2], [2.04, 6.2], [2.1, 6.8]],
  rearBumperSplit: [[-1.86, 4.3], [-1.96, 5.4], [-2.0, 6.4]],
  trunkFront: [[-1.64, 7.5], [-1.65, 8.6], [-1.655, 10]],
  trunkSide: [[-1.64, 7.5], [-1.9, 7.3], [-2.16, 7.1]],
  rocker: [[1.0, 2.45], [0.0, 2.42], [-0.98, 2.45]]
});

/** Contour de la vitre latérale (cadre chromé). */
export const SIDE_WINDOW_TRIM: readonly ParamPoint[] = [
  [0.69, 7.08],
  [0.26, 7.9],
  [-0.74, 7.9],
  [-1.36, 7.08],
  [0.69, 7.08]
];

/** Liseré d'épaule (pinstripe or) de l'avant à l'arrière. */
export const SHOULDER_PINSTRIPE: readonly ParamPoint[] = [
  [2.18, 5.4],
  [1.8, 5.75],
  [1.2, 6.0],
  [0.2, 6.0],
  [-0.9, 6.0],
  [-1.7, 5.95],
  [-2.2, 5.7]
];

/** Liseré lumineux de bas de caisse (accent rubis). */
export const SKIRT_ACCENT: readonly ParamPoint[] = [
  [0.95, 2.3],
  [0.0, 2.25],
  [-0.94, 2.3]
];

/** Ouïe d'aile avant (derrière la roue) : trois lames. */
export const FENDER_VENT_BLADES: readonly (readonly ParamPoint[])[] = [
  [[0.97, 4.3], [0.9, 5.4]],
  [[0.92, 4.25], [0.85, 5.35]],
  [[0.87, 4.2], [0.8, 5.3]]
];

/** Prise d'air latérale devant la roue arrière (contour + lames). */
export const SIDE_INTAKE_OUTLINE: readonly ParamPoint[] = [
  [-0.64, 3.4],
  [-0.6, 4.7],
  [-0.92, 4.55],
  [-0.97, 3.45],
  [-0.64, 3.4]
];

export const SIDE_INTAKE_SLATS: readonly (readonly ParamPoint[])[] = [3.7, 3.95, 4.2, 4.45].map((t) => [
  [-0.62, t],
  [-0.94, t]
]);

/** Poignée de porte affleurante (rétroéclairée). */
export const DOOR_HANDLE: readonly ParamPoint[] = [
  [-0.28, 6.25],
  [-0.42, 6.25]
];

/** Trappe à carburant (côté droit uniquement). */
export const FUEL_DOOR: readonly ParamPoint[] = [
  [-1.05, 5.75],
  [-1.22, 5.75],
  [-1.22, 6.35],
  [-1.05, 6.35],
  [-1.05, 5.75]
];

/** Ouïes d'extraction sur le capot (une par côté). */
export const HOOD_VENT: readonly [ParamPoint, ParamPoint, ParamPoint, ParamPoint] = [
  [1.78, 8.15],
  [1.78, 9.05],
  [1.4, 8.05],
  [1.4, 8.95]
];

/** Zone de la livrée latérale « AE2500 GTV » (coins z,t : avant-bas, arrière-bas, avant-haut, arrière-haut). */
export const LIVERY_ZONE = Object.freeze({ zFront: 0.66, zRear: -0.78, tBottom: 2.95, tTop: 4.05 });

/* ------------------------------------------------------------------ */
/*  Vue de face (x, y) — projetée vers -z sur la carrosserie            */
/* ------------------------------------------------------------------ */

/** Optique avant effilée (côté droit). */
export const HEADLIGHT_OUTLINE: readonly Vec2[] = [
  { x: 0.3, y: 0.452 },
  { x: 0.5, y: 0.47 },
  { x: 0.68, y: 0.505 },
  { x: 0.79, y: 0.555 },
  { x: 0.75, y: 0.58 },
  { x: 0.58, y: 0.548 },
  { x: 0.42, y: 0.51 },
  { x: 0.32, y: 0.482 }
];

/** Feu de jour en boomerang sous l'optique. */
export const DRL_PATH: readonly Vec2[] = [
  { x: 0.33, y: 0.447 },
  { x: 0.55, y: 0.462 },
  { x: 0.72, y: 0.5 },
  { x: 0.8, y: 0.545 }
];

/** Projecteurs LED (centres) dans l'optique. */
export const HEADLIGHT_PROJECTORS: readonly Vec2[] = [
  { x: 0.46, y: 0.49 },
  { x: 0.56, y: 0.508 },
  { x: 0.66, y: 0.53 }
];

/** Calandre hexagonale centrale (symétrique, contour complet). */
export const GRILLE_OUTLINE: readonly Vec2[] = [
  { x: -0.34, y: 0.37 },
  { x: 0.34, y: 0.37 },
  { x: 0.47, y: 0.29 },
  { x: 0.4, y: 0.19 },
  { x: -0.4, y: 0.19 },
  { x: -0.47, y: 0.29 }
];

/** Entrées d'air latérales du bouclier (côté droit). */
export const FRONT_INTAKE_OUTLINE: readonly Vec2[] = [
  { x: 0.52, y: 0.35 },
  { x: 0.63, y: 0.375 },
  { x: 0.67, y: 0.25 },
  { x: 0.55, y: 0.215 }
];

/* ------------------------------------------------------------------ */
/*  Vue de dos (x, y) — projetée vers +z sur la carrosserie             */
/* ------------------------------------------------------------------ */

/** Bandeau de feux arrière traversant + crochets en C aux extrémités (côté droit, du centre vers l'extérieur). */
export const TAILLIGHT_BAR: readonly Vec2[] = [
  { x: 0, y: 0.765 },
  { x: 0.3, y: 0.765 },
  { x: 0.55, y: 0.76 },
  { x: 0.66, y: 0.748 }
];

export const TAILLIGHT_HOOK: readonly Vec2[] = [
  { x: 0.5, y: 0.77 },
  { x: 0.66, y: 0.75 },
  { x: 0.7, y: 0.68 },
  { x: 0.6, y: 0.655 }
];

/** Bande de verre des feux (contour fermé, côté droit). */
export const TAILLIGHT_LENS: readonly Vec2[] = [
  { x: 0.02, y: 0.745 },
  { x: 0.64, y: 0.735 },
  { x: 0.69, y: 0.755 },
  { x: 0.64, y: 0.785 },
  { x: 0.02, y: 0.787 }
];

/** Positions des ailettes verticales du diffuseur. */
export const DIFFUSER_FINS_X: readonly number[] = [-0.36, -0.18, 0, 0.18, 0.36];

/** Sorties d'échappement (x, y). */
export const EXHAUSTS: readonly Vec2[] = [
  { x: -0.55, y: 0.27 },
  { x: 0.55, y: 0.27 }
];

/** Symétrise un tracé (x, y) du côté droit vers le côté gauche. */
export function mirrorPath(path: readonly Vec2[]): Vec2[] {
  return path.map((p) => ({ x: -p.x, y: p.y }));
}

/** Ferme un contour en répétant son premier point. */
export function closePath<T>(path: readonly T[]): T[] {
  return path.length === 0 ? [] : [...path, path[0]];
}
