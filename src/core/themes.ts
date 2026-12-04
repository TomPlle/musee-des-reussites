/**
 * Progression esthétique : chaque salle est plus moderne que la précédente
 * (hinoki & béton → aluminium & carbone → verre dépoli & métal blanc → blanc éthéré ultra-futuriste).
 */
export type Finish = 'hinokiConcrete' | 'aluminiumCarbon' | 'frostedGlass' | 'etherealWhite';

export interface RoomTheme {
  readonly finish: Finish;
  /** 0 (classique) → 1 (ultra-futuriste). */
  readonly modernity: number;
  readonly background: number;
  readonly fogDensity: number;
  readonly line: number;
  readonly bright: number;
  readonly frame: number;
  readonly canvasInk: string;
  readonly canvasPaper: string;
  readonly wallRoughness: number;
  readonly wallMetalness: number;
  readonly floorRoughness: number;
  readonly floorMetalness: number;
  readonly lightIntensity: number;
  /** Nombre de bandeaux lumineux au plafond. */
  readonly lightStrips: number;
  /** Ailettes de verre translucide le long des murs. */
  readonly glassFins: boolean;
  /** Sol et murs animés par shader. */
  readonly animated: boolean;
  readonly motes: number;
}

export const THEMES: readonly RoomTheme[] = [
  {
    finish: 'hinokiConcrete',
    modernity: 0,
    background: 0x0b0d10,
    fogDensity: 0.028,
    line: 0x8a7a66,
    bright: 0xf1dcc0,
    frame: 0xb08454,
    canvasInk: '#2a1d12',
    canvasPaper: '#e9dcc4',
    wallRoughness: 0.95,
    wallMetalness: 0,
    floorRoughness: 0.75,
    floorMetalness: 0,
    lightIntensity: 1,
    lightStrips: 0,
    glassFins: false,
    animated: false,
    motes: 0
  },
  {
    finish: 'aluminiumCarbon',
    modernity: 0.34,
    background: 0x080b10,
    fogDensity: 0.024,
    line: 0x7c8db5,
    bright: 0xd8e2ff,
    frame: 0xa9b4c2,
    canvasInk: '#00e5ff',
    canvasPaper: '#0c1118',
    wallRoughness: 0.45,
    wallMetalness: 0.85,
    floorRoughness: 0.4,
    floorMetalness: 0.35,
    lightIntensity: 1.1,
    lightStrips: 2,
    glassFins: false,
    animated: false,
    motes: 0
  },
  {
    finish: 'frostedGlass',
    modernity: 0.67,
    background: 0x07090d,
    fogDensity: 0.02,
    line: 0xbfd3e6,
    bright: 0xffffff,
    frame: 0xeef2f6,
    canvasInk: '#ffffff',
    canvasPaper: '#151a22',
    wallRoughness: 0.5,
    wallMetalness: 0.1,
    floorRoughness: 0.32,
    floorMetalness: 0.2,
    lightIntensity: 1.15,
    lightStrips: 3,
    glassFins: true,
    animated: false,
    motes: 120
  },
  {
    finish: 'etherealWhite',
    modernity: 1,
    background: 0x050810,
    fogDensity: 0.016,
    line: 0x9fdcff,
    bright: 0xeaf8ff,
    frame: 0xf4fbff,
    canvasInk: '#38bdf8',
    canvasPaper: '#071019',
    wallRoughness: 0.12,
    wallMetalness: 0.05,
    floorRoughness: 0.2,
    floorMetalness: 0.3,
    lightIntensity: 1.2,
    lightStrips: 5,
    glassFins: true,
    animated: true,
    motes: 320
  }
];

/** Thème de façade (extérieur, avant la première salle). */
/** Rue de nuit : brouillard léger pour laisser voir la ligne d'horizon. */
export const OUTSIDE_THEME: RoomTheme = Object.freeze({ ...THEMES[0], background: 0x060912, fogDensity: 0.0085 });

export function themeFor(roomIndex: number): RoomTheme {
  return THEMES[Math.min(Math.max(roomIndex, 0), THEMES.length - 1)];
}

/** « #E60012 » → 0xe60012 (repli sur le cyan holographique si invalide). */
export function parseHexColor(hex: string, fallback = 0x4df3ff): number {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  return match ? Number.parseInt(match[1], 16) : fallback;
}

/** Mélange linéaire de deux couleurs 0xRRGGBB. */
export function mixColor(a: number, b: number, t: number): number {
  const k = Math.min(Math.max(t, 0), 1);
  const channel = (shift: number): number => {
    const ca = (a >> shift) & 0xff;
    const cb = (b >> shift) & 0xff;
    return Math.round(ca + (cb - ca) * k) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}
