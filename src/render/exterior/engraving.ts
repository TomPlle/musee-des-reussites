import * as THREE from 'three';
import { heightToNormal } from '../../core/streetLayout';

export interface EngravingMaps {
  readonly albedo: THREE.CanvasTexture;
  readonly normal: THREE.CanvasTexture;
  /** Canal G : rugosité, canal B : métal (lettres dorées à la feuille). */
  readonly roughMetal: THREE.CanvasTexture;
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
}

/** Masque des lettres (blanc = creusé), adouci pour simuler la taille en V. */
function letterMask(text: string, w: number, h: number, font: string): ImageData {
  const [, ctx] = canvas(w, h);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.filter = 'blur(2.5px)';
  ctx.fillStyle = '#fff';
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.letterSpacing = `${Math.round(h * 0.09)}px`;
  ctx.fillText(text, w / 2, h * 0.54, w * 0.94);
  return ctx.getImageData(0, 0, w, h);
}

function toTexture(c: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Gravure « MUSÉE DES RÉUSSITES… » : cartes générées par programme (albédo, normales, rugosité/métal),
 * appliquées sur la frise en pierre — relief réel sous les projecteurs rasants.
 */
export function engravingMaps(text: string, w = 4096, h = 256): EngravingMaps {
  const mask = letterMask(text, w, h, `600 ${Math.round(h * 0.56)}px "Times New Roman", Georgia, serif`);
  const heights = new Float32Array(w * h);
  for (let i = 0; i < heights.length; i++) heights[i] = 1 - mask.data[i * 4] / 255;
  const [nc, nctx] = canvas(w, h);
  nctx.putImageData(new ImageData(heightToNormal(heights, w, h, 9), w, h), 0, 0);

  const [ac, actx] = canvas(w, h);
  const [mc, mctx] = canvas(w, h);
  const albedo = actx.createImageData(w, h);
  const rm = mctx.createImageData(w, h);
  for (let i = 0; i < heights.length; i++) {
    const cut = 1 - heights[i];
    const grain = 0.94 + 0.06 * Math.sin(i * 12.9898) * Math.sin(i * 0.0137);
    const o = i * 4;
    albedo.data[o] = (206 * (1 - cut) + 150 * cut) * grain;
    albedo.data[o + 1] = (198 * (1 - cut) + 108 * cut) * grain;
    albedo.data[o + 2] = (184 * (1 - cut) + 46 * cut) * grain;
    albedo.data[o + 3] = 255;
    rm.data[o + 1] = 230 - cut * 110;
    rm.data[o + 2] = cut * 120;
    rm.data[o + 3] = 255;
  }
  actx.putImageData(albedo, 0, 0);
  mctx.putImageData(rm, 0, 0);
  return { albedo: toTexture(ac, true), normal: toTexture(nc, false), roughMetal: toTexture(mc, false) };
}
