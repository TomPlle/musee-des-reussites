import type { Key } from './spline';

/**
 * Fiche technique de la Toyota AE2500 GTV (unités ≈ mètres).
 * Repère : x = latéral (droite > 0), y = vertical (sol = 0), z = longitudinal (avant > 0).
 * Toutes les cotes de la carrosserie sont centralisées ici : modifier la voiture = modifier des données.
 */

export interface WheelSpec {
  readonly axleZ: number;
  readonly radius: number;
  readonly width: number;
  /** Position latérale du centre de la roue. */
  readonly trackX: number;
}

export interface EndCapSpec {
  /** Longueur sur laquelle la largeur s'arrondit. */
  readonly lengthX: number;
  /** Longueur sur laquelle la hauteur s'arrondit. */
  readonly lengthY: number;
  readonly exponent: number;
  /** Fraction de largeur conservée à l'extrémité (le reste forme la face avant/arrière). */
  readonly endX: number;
  readonly endTop: number;
  readonly endBottom: number;
  /** Hauteur du centre de la face avant/arrière. */
  readonly midY: number;
  /** Bombé de la face (vers l'extérieur). */
  readonly bulge: number;
}

export interface BodyProfileSpec {
  /** Ligne de toit / capot / coffre (vue de profil, axe de symétrie). */
  readonly top: readonly Key[];
  /** Ligne d'épaule (arête supérieure des ailes). */
  readonly belt: readonly Key[];
  /** Ligne de bas de caisse. */
  readonly bottom: readonly Key[];
  /** Demi-largeur maximale (élargisseurs d'ailes widebody). */
  readonly halfWidth: readonly Key[];
  /** Hauteur de la ligne de plus grande largeur. */
  readonly waist: readonly Key[];
  /** Demi-largeur du pavillon (bulle vitrée). */
  readonly roofHalfWidth: readonly Key[];
}

export interface CarSpec {
  readonly frontZ: number;
  readonly rearZ: number;
  readonly archGap: number;
  readonly frontWheel: WheelSpec;
  readonly rearWheel: WheelSpec;
  readonly nose: EndCapSpec;
  readonly tail: EndCapSpec;
  readonly profile: BodyProfileSpec;
}

const CAR_DATA: CarSpec = {
  frontZ: 2.31,
  rearZ: -2.31,
  archGap: 0.05,
  frontWheel: { axleZ: 1.42, radius: 0.345, width: 0.27, trackX: 0.8 },
  rearWheel: { axleZ: -1.4, radius: 0.36, width: 0.31, trackX: 0.815 },
  nose: {
    lengthX: 0.44,
    lengthY: 0.22,
    exponent: 2.2,
    endX: 0.66,
    endTop: 0.5,
    endBottom: 0.88,
    midY: 0.33,
    bulge: 0.035
  },
  tail: {
    lengthX: 0.32,
    lengthY: 0.2,
    exponent: 2.2,
    endX: 0.74,
    endTop: 0.62,
    endBottom: 0.85,
    midY: 0.6,
    bulge: 0.02
  },
  profile: {
    top: [
      [2.31, 0.54],
      [2.05, 0.625],
      [1.6, 0.71],
      [1.1, 0.775],
      [0.88, 0.815],
      [0.55, 1.018],
      [0.25, 1.198],
      [-0.1, 1.255],
      [-0.45, 1.245],
      [-0.85, 1.178],
      [-1.25, 1.078],
      [-1.62, 0.99],
      [-1.9, 0.968],
      [-2.13, 0.982],
      [-2.31, 0.955]
    ],
    belt: [
      [2.31, 0.56],
      [2.0, 0.69],
      [1.42, 0.8],
      [0.86, 0.82],
      [0.0, 0.835],
      [-0.8, 0.865],
      [-1.4, 0.905],
      [-1.9, 0.925],
      [-2.31, 0.9]
    ],
    bottom: [
      [2.31, 0.17],
      [2.1, 0.14],
      [1.8, 0.13],
      [1.2, 0.13],
      [-1.2, 0.14],
      [-1.85, 0.17],
      [-2.1, 0.23],
      [-2.31, 0.3]
    ],
    halfWidth: [
      [2.31, 0.84],
      [2.05, 0.89],
      [1.42, 0.955],
      [0.9, 0.915],
      [0.3, 0.895],
      [-0.4, 0.905],
      [-0.9, 0.94],
      [-1.4, 0.975],
      [-1.95, 0.945],
      [-2.31, 0.885]
    ],
    waist: [
      [2.31, 0.42],
      [1.42, 0.53],
      [0.0, 0.5],
      [-1.4, 0.55],
      [-2.31, 0.54]
    ],
    roofHalfWidth: [
      [0.9, 0.7],
      [0.25, 0.6],
      [-0.3, 0.585],
      [-1.0, 0.55],
      [-1.7, 0.5],
      [-2.31, 0.45]
    ]
  }
};

export const CAR: CarSpec = Object.freeze(CAR_DATA);

/**
 * Paramètre t le long d'une demi-section (0 = centre du soubassement, 10 = centre du toit).
 * Ces repères nomment les zones utilisées par les vitrages, lignes de carrosserie et feux.
 */
export const SECTION_T = Object.freeze({
  floorCenter: 0,
  floorEdge: 1,
  rockerBottom: 2,
  rocker: 3,
  waist: 4,
  upperFlank: 5,
  shoulder: 6,
  sill: 7,
  roofRail: 8,
  roofInner: 9,
  roofCenter: 10
});
