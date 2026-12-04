import * as THREE from 'three';
import { createRng, range, type Rng } from '../core/rng';

/** Textures procédurales dessinées sur canvas : aucun fichier image, tout est généré par le code. */
type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number, rng: Rng) => void;

export function canvasTexture(w: number, h: number, paint: Painter, seed = 1, srgb = true): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  paint(ctx, w, h, createRng(seed));
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function noise(ctx: CanvasRenderingContext2D, w: number, h: number, rng: Rng, count: number, alpha: number, light: boolean): void {
  for (let i = 0; i < count; i++) {
    const v = light ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${rng() * alpha})`;
    ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
  }
}

/** Parquet en bois de hinoki : lames claires, veinage fin, joints sombres. */
export const hinokiWood: Painter = (ctx, w, h, rng) => {
  const planks = 8;
  const ph = h / planks;
  for (let p = 0; p < planks; p++) {
    const tone = 196 + range(rng, -14, 14);
    ctx.fillStyle = `rgb(${tone},${tone * 0.8},${tone * 0.58})`;
    ctx.fillRect(0, p * ph, w, ph);
    for (let g = 0; g < 26; g++) {
      const y = p * ph + rng() * ph;
      ctx.strokeStyle = `rgba(120,80,45,${0.06 + rng() * 0.12})`;
      ctx.lineWidth = 0.6 + rng() * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.02 + g) * 2.5);
      ctx.stroke();
    }
    const cut = rng() * w;
    ctx.fillStyle = 'rgba(60,38,20,0.55)';
    ctx.fillRect(0, p * ph, w, 2);
    ctx.fillRect(cut, p * ph, 2, ph);
  }
};

/** Béton banché : grain, coffrages et trous de banche. */
export const formedConcrete: Painter = (ctx, w, h, rng) => {
  ctx.fillStyle = '#8d8b87';
  ctx.fillRect(0, 0, w, h);
  noise(ctx, w, h, rng, 9000, 0.12, false);
  noise(ctx, w, h, rng, 5000, 0.1, true);
  ctx.strokeStyle = 'rgba(40,40,40,0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= w; x += w / 2) ctx.strokeRect(x, 0, w / 2, h / 2);
  ctx.strokeRect(0, h / 2, w, h / 2);
  ctx.fillStyle = 'rgba(30,30,30,0.6)';
  for (const [x, y] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
    ctx.beginPath();
    ctx.arc(x * w, y * h, 5, 0, Math.PI * 2);
    ctx.fill();
  }
};

/** Aluminium brossé : stries horizontales fines, panneaux à joints creux. */
export const brushedAluminium: Painter = (ctx, w, h, rng) => {
  ctx.fillStyle = '#b9c0c8';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) {
    const y = rng() * h;
    const v = 150 + rng() * 105;
    ctx.strokeStyle = `rgba(${v},${v + 4},${v + 10},0.35)`;
    ctx.lineWidth = 0.5 + rng();
    ctx.beginPath();
    ctx.moveTo(rng() * w * 0.2, y);
    ctx.lineTo(w * (0.8 + rng() * 0.2), y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(20,24,30,0.7)';
  ctx.fillRect(0, h - 3, w, 3);
  ctx.fillRect(w - 3, 0, 3, h);
};

/** Fibre de carbone : sergé 2/2 sombre à reflets bleutés. */
export const carbonWeave: Painter = (ctx, w, h) => {
  const s = 16;
  ctx.fillStyle = '#0d1014';
  ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += s) {
    for (let x = 0; x < w; x += s) {
      const twill = (x / s + y / s) % 4 < 2;
      const g = ctx.createLinearGradient(x, y, twill ? x + s : x, twill ? y : y + s);
      g.addColorStop(0, '#151a21');
      g.addColorStop(0.5, twill ? '#3a4552' : '#262e38');
      g.addColorStop(1, '#151a21');
      ctx.fillStyle = g;
      ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
    }
  }
};

/** Verre dépoli rétroéclairé : dégradé laiteux et grain fin. */
export const frostedGlass: Painter = (ctx, w, h, rng) => {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#2c3440');
  g.addColorStop(0.5, '#3d4756');
  g.addColorStop(1, '#232a34');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  noise(ctx, w, h, rng, 12000, 0.06, true);
  ctx.strokeStyle = 'rgba(240,246,255,0.55)';
  ctx.lineWidth = 6;
  ctx.strokeRect(0, 0, w, h);
};

/** Résine blanche satinée polie (sol de la salle 3). */
export const satinResin: Painter = (ctx, w, h, rng) => {
  ctx.fillStyle = '#20252c';
  ctx.fillRect(0, 0, w, h);
  noise(ctx, w, h, rng, 4000, 0.05, true);
  ctx.strokeStyle = 'rgba(230,238,248,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, w - 2, h - 2);
};

/** Panneau éthéré : verre translucide à trame hexagonale lumineuse (salle 4). */
export const etherealHex: Painter = (ctx, w, h) => {
  ctx.fillStyle = '#0d1622';
  ctx.fillRect(0, 0, w, h);
  const r = w / 8;
  ctx.strokeStyle = 'rgba(190,235,255,0.55)';
  ctx.lineWidth = 1.6;
  for (let row = -1; row < h / (r * 1.5) + 1; row++) {
    for (let col = -1; col < w / (r * Math.sqrt(3)) + 1; col++) {
      const cx = col * r * Math.sqrt(3) + (row % 2 ? (r * Math.sqrt(3)) / 2 : 0);
      const cy = row * r * 1.5;
      ctx.beginPath();
      for (let k = 0; k <= 6; k++) {
        const a = Math.PI / 6 + (k * Math.PI) / 3;
        ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
      }
      ctx.stroke();
    }
  }
};

/** Bois de hinoki vertical pour les cadres et lambris. */
export const hinokiFrame: Painter = (ctx, w, h, rng) => {
  ctx.fillStyle = '#b48a5c';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) {
    ctx.strokeStyle = `rgba(90,58,30,${0.08 + rng() * 0.15})`;
    ctx.beginPath();
    const x = rng() * w;
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 6, h / 3, x - 6, (2 * h) / 3, x, h);
    ctx.stroke();
  }
};

/** Texture texte (cartels, fronton). */
export function textTexture(lines: readonly { text: string; font: string; color: string; y: number }[], w: number, h: number, background?: string): THREE.CanvasTexture {
  return canvasTexture(w, h, (ctx) => {
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const l of lines) {
      ctx.font = l.font;
      ctx.fillStyle = l.color;
      ctx.fillText(l.text, w / 2, l.y * h, w * 0.94);
    }
  });
}
