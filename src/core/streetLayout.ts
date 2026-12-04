import { createRng, range } from './rng';

/**
 * Rue de 2026 devant le musée : tout est disposé pour le cadrage de la caméra extérieure
 * (trottoir d'en face, z ≈ 15, regard vers la façade) — rien n'est modélisé hors champ.
 */
export const STREET = Object.freeze({
  /** Niveau du trottoir et du parvis (le sol du musée est à 0). */
  level: -0.48,
  roadLevel: -0.62,
  stylobateDepth: 2.6,
  stylobateHalfWidth: 9.8,
  stepDepth: 0.42,
  stepCount: 3,
  curbNear: 8.6,
  curbFar: 14.6,
  farFrontZ: 19.4,
  halfLength: 70,
  /** Coque extérieure du musée (masque l'arrière des salles depuis la rue). */
  hullHalfWidth: 13,
  hullDepth: 46
});

export interface Placement {
  readonly x: number;
  readonly z: number;
  /** Rotation autour de Y (radians). */
  readonly rotation: number;
}

export interface Block {
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly height: number;
}

const STEP_RISE = -STREET.level / STREET.stepCount;

/** Hauteur du sol en (x, z) : salles, stylobate, marches, trottoirs, chaussée. */
export function groundHeightAt(x: number, z: number): number {
  if (z <= 0) return 0;
  const stepsEnd = STREET.stylobateDepth + STREET.stepCount * STREET.stepDepth;
  if (Math.abs(x) <= STREET.stylobateHalfWidth && z <= stepsEnd) {
    const step = Math.ceil((z - STREET.stylobateDepth) / STREET.stepDepth);
    return z <= STREET.stylobateDepth ? 0 : -STEP_RISE * step;
  }
  return z > STREET.curbNear && z < STREET.curbFar ? STREET.roadLevel : STREET.level;
}

/** Lampadaires LED : bordure côté musée (dans le champ) et quelques-uns côté caméra. */
export function lampPlacements(): Placement[] {
  const near = [-30, -18, -6.5, 6.5, 18, 30].map((x) => ({ x, z: STREET.curbNear - 0.45, rotation: 0 }));
  const far = [-24, -12, 12, 24].map((x) => ({ x, z: STREET.curbFar + 0.45, rotation: Math.PI }));
  return [...near, ...far];
}

/** Arbres d'alignement en jardinières. */
export function treePlacements(): Placement[] {
  const parvis = [-1, 1].flatMap((s) => [{ x: s * 10.6, z: 5.6, rotation: s }, { x: s * 16.5, z: 5.2, rotation: s * 2 }]);
  const far = [-19, -7, 7, 19].map((x, i) => ({ x, z: 17.6, rotation: i }));
  return [...parvis, ...far];
}

/** Bancs tournés vers l'axe du parvis. */
export function benchPlacements(): Placement[] {
  return [-1, 1].map((s) => ({ x: s * 10.6, z: 3.7, rotation: s * (Math.PI / 2) }));
}

/** Potelets le long de la bordure (dégagés au droit du passage piéton et des lampadaires). */
export function bollardPlacements(): Placement[] {
  const out: Placement[] = [];
  for (let x = -13; x <= 13.01; x += 1.6) {
    const clearOfCrossing = Math.abs(x) > 3.2;
    const clearOfLamps = Math.abs(Math.abs(x) - 6.5) > 0.7;
    if (clearOfCrossing && clearOfLamps) out.push({ x: Math.round(x * 100) / 100, z: STREET.curbNear - 0.3, rotation: 0 });
  }
  return out;
}

/** Bandes du passage piéton (centres en x), qui mène droit aux marches du musée. */
export function crossingStripes(halfWidth = 2.6, pitch = 0.65): number[] {
  const out: number[] = [];
  for (let x = -halfWidth; x <= halfWidth + 1e-6; x += pitch) out.push(Math.round(x * 1000) / 1000);
  return out;
}

/** Tirets de l'axe de la chaussée (interrompus au passage piéton). */
export function laneDashes(spacing = 6): number[] {
  const out: number[] = [];
  for (let x = -STREET.halfLength; x <= STREET.halfLength; x += spacing) if (Math.abs(x) > 4) out.push(x);
  return out;
}

function flankingBlocks(rng: () => number, side: -1 | 1): Block[] {
  const out: Block[] = [];
  let edge = STREET.hullHalfWidth + 1.6;
  while (edge < STREET.halfLength) {
    const width = range(rng, 8, 14);
    const depth = range(rng, 14, 24);
    const front = -0.6 - range(rng, 0, 3);
    out.push({ x: side * (edge + width / 2), z: front - depth / 2, width, depth, height: range(rng, 14, 30) });
    edge += width + range(rng, 0.4, 1.2);
  }
  return out;
}

function skylineBlocks(rng: () => number): Block[] {
  const out: Block[] = [];
  for (let i = 0; i < 26; i++) {
    const width = range(rng, 10, 22);
    const side = i % 2 === 0 ? -1 : 1;
    // Jamais au-dessus des salles (|x| < 7) : la coque et les salles restent intactes.
    const x = side * (7.5 + width / 2 + range(rng, 0, 60));
    out.push({ x, z: range(rng, -95, -50), width, depth: range(rng, 10, 20), height: range(rng, 26, 72) });
  }
  return out;
}

/** Façades environnantes : immeubles mitoyens et ligne d'horizon derrière le musée. */
export function cityBlocks(seed = 2026): Block[] {
  const rng = createRng(seed);
  return [...flankingBlocks(rng, -1), ...flankingBlocks(rng, 1), ...skylineBlocks(rng)];
}

/** Immeubles de l'autre côté de la rue (derrière la caméra, visibles en visite libre). */
export function frontageBlocks(seed = 46): Block[] {
  const rng = createRng(seed);
  const out: Block[] = [];
  let x = -STREET.halfLength;
  while (x < STREET.halfLength) {
    const width = range(rng, 9, 16);
    const depth = 12;
    out.push({ x: x + width / 2, z: STREET.farFrontZ + depth / 2, width, depth, height: range(rng, 12, 24) });
    x += width + 0.3;
  }
  return out;
}

/** Profondeur de cannelure : rayon d'une colonne cannelée (cannelures concaves séparées par des listels). */
export function flutedRadius(theta: number, flutes: number, radius: number, depth: number): number {
  const phase = (((theta / (Math.PI * 2)) * flutes) % 1 + 1) % 1;
  const u = (phase - 0.1) / 0.8;
  if (u <= 0 || u >= 1) return radius;
  return radius - depth * Math.sqrt(1 - (2 * u - 1) ** 2);
}

/** Galbe (entasis) du fût : léger renflement au tiers, amincissement au sommet. */
export function entasis(t: number, base: number, top: number): number {
  const linear = base + (top - base) * t ** 1.4;
  return linear + base * 0.025 * Math.sin(Math.PI * Math.min(t * 1.5, 1));
}

/**
 * Carte de normales (espace tangent, RGBA) depuis une carte de hauteurs ∈ [0,1] — utilisée pour
 * graver l'inscription de la façade. Ligne 0 = haut de l'image (convention canvas).
 */
export function heightToNormal(heights: Float32Array, width: number, height: number, strength: number): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(width * height * 4);
  const at = (x: number, y: number) => heights[Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 0.5 * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * 0.5 * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * width + x) * 4;
      out[i] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      out[i + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      out[i + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      out[i + 3] = 255;
    }
  }
  return out;
}
