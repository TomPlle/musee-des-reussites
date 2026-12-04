import * as THREE from 'three';
import { projectSegments } from '../core/holoPrimitives';
import { PAINTING, type PaintingSlot } from '../core/layout';
import type { Exhibit } from '../core/museumData';
import { clampLines, wrapText } from '../core/text';
import type { RoomTheme } from '../core/themes';
import { canvasTexture } from './textures';

export interface PaintingView {
  readonly group: THREE.Group;
  setDim(value: number): void;
}

const CANVAS_W = 1024;
const CANVAS_H = Math.round((CANVAS_W * PAINTING.height) / PAINTING.width);

/** Dessin au trait de l'invention : projection de son hologramme, façon gravure ou épure. */
function drawArtwork(ctx: CanvasRenderingContext2D, exhibit: Exhibit, shape: readonly number[], theme: RoomTheme, accent: string): void {
  ctx.fillStyle = theme.canvasPaper;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const g = ctx.createRadialGradient(CANVAS_W * 0.4, CANVAS_H * 0.5, 10, CANVAS_W * 0.4, CANVAS_H * 0.5, CANVAS_W * 0.6);
  g.addColorStop(0, `${accent}33`);
  g.addColorStop(1, 'transparent');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const pts = projectSegments(shape, 0.55, 0.32);
  const s = CANVAS_H * 0.62;
  const [cx, cy] = [CANVAS_W * 0.38, CANVAS_H * 0.52];
  ctx.strokeStyle = theme.canvasInk;
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 4) {
    ctx.moveTo(cx + pts[i] * s, cy - pts[i + 1] * s);
    ctx.lineTo(cx + pts[i + 2] * s, cy - pts[i + 3] * s);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  drawLegend(ctx, exhibit, theme, accent);
}

function drawLegend(ctx: CanvasRenderingContext2D, exhibit: Exhibit, theme: RoomTheme, accent: string): void {
  const x = CANVAS_W * 0.7;
  ctx.textAlign = 'left';
  ctx.fillStyle = accent;
  ctx.font = '700 118px "Segoe UI", sans-serif';
  ctx.fillText(String(exhibit.year), x, CANVAS_H * 0.3);
  ctx.fillStyle = theme.canvasInk;
  ctx.font = '600 34px "Segoe UI", sans-serif';
  clampLines(wrapText(exhibit.title, 17), 4).forEach((line, i) => ctx.fillText(line, x, CANVAS_H * 0.45 + i * 42));
  ctx.font = '24px "Fira Code", Consolas, monospace';
  ctx.globalAlpha = 0.7;
  ctx.fillText(exhibit.category.toUpperCase(), x, CANVAS_H * 0.88);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = theme.canvasInk;
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, CANVAS_W - 36, CANVAS_H - 36);
}

function frame(material: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const t = 0.1;
  const d = 0.09;
  const [w, h] = [PAINTING.width, PAINTING.height];
  const horizontal = new THREE.BoxGeometry(w + 2 * t, t, d);
  const vertical = new THREE.BoxGeometry(t, h, d);
  for (const s of [-1, 1]) {
    const hz = new THREE.Mesh(horizontal, material);
    hz.position.set(0, s * (h / 2 + t / 2), d / 2);
    const vt = new THREE.Mesh(vertical, material);
    vt.position.set(s * (w / 2 + t / 2), 0, d / 2);
    g.add(hz, vt);
  }
  return g;
}

/** Cartel mural (titre + date), à droite du tableau. */
function label(exhibit: Exhibit, theme: RoomTheme): THREE.Mesh {
  const tex = canvasTexture(512, 288, (ctx, w, h) => {
    ctx.fillStyle = theme.modernity > 0.5 ? 'rgba(8,14,22,0.85)' : '#efe6d6';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = theme.modernity > 0.5 ? '#e8f4ff' : '#2a1d12';
    ctx.font = '600 34px "Segoe UI", sans-serif';
    clampLines(wrapText(exhibit.title, 24), 3).forEach((l, i) => ctx.fillText(l, 26, 62 + i * 42));
    ctx.font = '24px "Fira Code", Consolas, monospace';
    ctx.fillText(exhibit.dateLabel, 26, h - 34);
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.35), new THREE.MeshBasicMaterial({ map: tex, color: 0x8a8a8a }));
  mesh.position.set(PAINTING.width / 2 + 0.55, -0.62, 0.012);
  return mesh;
}

/** Tableau : toile dessinée par le code, cadre dans la finition de la salle, cartel, liseré lumineux. */
export function buildPainting(slot: PaintingSlot, exhibit: Exhibit, shape: readonly number[], theme: RoomTheme, frameMaterial: THREE.Material, accent: string): PaintingView {
  const group = new THREE.Group();
  group.position.set(slot.center.x, slot.center.y, slot.center.z);
  group.rotation.y = -slot.side * (Math.PI / 2);
  const tex = canvasTexture(CANVAS_W, CANVAS_H, (ctx) => drawArtwork(ctx, exhibit, shape, theme, accent), 3);
  const canvasMat = new THREE.MeshBasicMaterial({ map: tex });
  const canvas = new THREE.Mesh(new THREE.PlaneGeometry(PAINTING.width, PAINTING.height), canvasMat);
  canvas.position.z = 0.02;
  group.add(canvas, frame(frameMaterial), label(exhibit, theme));
  if (theme.modernity > 0.3) {
    const border = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(PAINTING.width + 0.32, PAINTING.height + 0.32)),
      new THREE.LineBasicMaterial({ color: new THREE.Color(accent), transparent: true, opacity: 0.55 })
    );
    border.position.z = 0.03;
    group.add(border);
  }
  // Sous le seuil du bloom : la toile reste lisible, seuls les hologrammes rayonnent.
  const base = 0.58;
  canvasMat.color.setScalar(base);
  return { group, setDim: (v) => canvasMat.color.setScalar(base * v) };
}
