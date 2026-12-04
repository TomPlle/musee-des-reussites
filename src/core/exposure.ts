import { clamp, damp } from './vec';

/**
 * Adaptation de l'œil (exposition automatique) : l'exposition suit la luminance moyenne de l'image.
 * Face à une source très lumineuse (portail, verre rétroéclairé, bandeaux LED), l'image s'assombrit
 * rapidement au lieu d'éblouir ; elle se rééclaircit plus lentement, comme une pupille.
 */
export const EXPOSURE = Object.freeze({
  /** Exposition de référence : jamais dépassée (l'adaptation ne fait qu'atténuer). */
  base: 1.05,
  /** Luminance moyenne (linéaire) au-delà de laquelle l'image commence à être atténuée. */
  key: 0.12,
  /** Atténuation progressive (racine carrée) plutôt que proportionnelle : l'ambiance de chaque salle est gardée. */
  strength: 0.5,
  min: 0.4,
  max: 1.05,
  /** Vitesses d'adaptation (1/s) : vers le sombre, vers le clair. */
  darken: 3.2,
  brighten: 1.1
});

/** Luminance relative d'un pixel linéaire (Rec. 709). */
export const luminance = (r: number, g: number, b: number): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/**
 * Luminance moyenne d'une image RGBA linéaire (moyenne géométrique : quelques pixels très brillants
 * pèsent sans tout écraser). Les valeurs sont plafonnées pour qu'un seul point chaud ne domine pas.
 */
export function averageLuminance(pixels: ArrayLike<number>): number {
  const count = Math.floor(pixels.length / 4);
  if (count === 0) return EXPOSURE.key;
  let logSum = 0;
  for (let i = 0; i < count * 4; i += 4) logSum += Math.log(1e-4 + Math.min(luminance(pixels[i], pixels[i + 1], pixels[i + 2]), 16));
  return Math.exp(logSum / count);
}

/** Exposition visée pour une luminance moyenne donnée. */
export function targetExposure(average: number): number {
  return clamp(EXPOSURE.base * (EXPOSURE.key / Math.max(average, 1e-4)) ** EXPOSURE.strength, EXPOSURE.min, EXPOSURE.max);
}

/** Rapproche l'exposition de sa cible (vite vers le sombre, lentement vers le clair). */
export function adaptExposure(current: number, target: number, dt: number): number {
  const rate = target < current ? EXPOSURE.darken : EXPOSURE.brighten;
  return current + (target - current) * damp(rate, dt);
}
