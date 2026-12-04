import { lerp, smoothstep } from './math';

/**
 * Surfaces vitrées décrites dans l'espace paramétrique (z, t) de la carrosserie.
 * Les mêmes données alimentent le shader (découpe au pixel près) et les tests.
 */
export interface SideWindowSpec {
  readonly tBottom: number;
  readonly tTop: number;
  /** z du bord avant en bas / en haut (inclinaison du montant de pare-brise). */
  readonly frontBottomZ: number;
  readonly frontTopZ: number;
  /** z du bord arrière en bas / en haut (custode fastback). */
  readonly rearBottomZ: number;
  readonly rearTopZ: number;
}

export interface TopWindowSpec {
  /** Début de la vitre sur le pavillon (le reste vers t = 8 forme le montant). */
  readonly tStart: number;
  readonly zFront: number;
  readonly zRear: number;
}

export interface GlassSpec {
  readonly side: SideWindowSpec;
  readonly windshield: TopWindowSpec;
  readonly rear: TopWindowSpec;
  /** Largeur du fondu de bord (unités paramétriques). */
  readonly edge: number;
}

export const GLASS: GlassSpec = Object.freeze({
  side: { tBottom: 7.08, tTop: 7.9, frontBottomZ: 0.69, frontTopZ: 0.26, rearBottomZ: -1.36, rearTopZ: -0.74 },
  windshield: { tStart: 8.12, zFront: 0.84, zRear: 0.29 },
  rear: { tStart: 8.16, zFront: -0.64, zRear: -1.6 },
  edge: 0.012
});

/** 1 à l'intérieur de [lo, hi], 0 à l'extérieur, fondu de largeur `edge`. */
export function band(x: number, lo: number, hi: number, edge: number): number {
  return smoothstep(lo, lo + edge, x) * (1 - smoothstep(hi - edge, hi, x));
}

export function sideWindowMask(z: number, t: number, spec: GlassSpec = GLASS): number {
  const s = spec.side;
  const tn = (t - s.tBottom) / (s.tTop - s.tBottom);
  const zFront = lerp(s.frontBottomZ, s.frontTopZ, tn);
  const zRear = lerp(s.rearBottomZ, s.rearTopZ, tn);
  return band(t, s.tBottom, s.tTop, spec.edge) * band(z, zRear, zFront, spec.edge);
}

export function topWindowMask(z: number, t: number, w: TopWindowSpec, edge: number): number {
  return smoothstep(w.tStart, w.tStart + edge, t) * band(z, w.zRear, w.zFront, edge);
}

/** Opacité « vitre » (0 = tôle, 1 = verre) d'un point de la carrosserie. */
export function glassMask(z: number, t: number, spec: GlassSpec = GLASS): number {
  const m =
    sideWindowMask(z, t, spec) +
    topWindowMask(z, t, spec.windshield, spec.edge) +
    topWindowMask(z, t, spec.rear, spec.edge);
  return Math.min(1, m);
}
