import type { MuseumPlan, Stop } from './layout';
import type { RoomModel } from './museumData';
import { clamp, clamp01, easeInOut } from './vec';

/** Temps repris de la salle n°1 d'origine : 1,5 s devant l'œuvre avant que l'hologramme ne sorte. */
export const HOLOGRAM_DELAY = 1.5;
export const HOLOGRAM_RISE = 2.2;
export const HOLOGRAM_FALL = 0.6;
export const PULSE_DURATION = 1.2;
export const DOOR_OPEN_DURATION = 2.4;
export const WARP_DURATION = 3.2;

/** Durée de marche : même loi que les salles d'origine, plafonnée un peu plus haut pour les traversées. */
export function walkDuration(pathLength: number): number {
  return clamp(pathLength / 2.4, 2.6, 6);
}

export type TourPhase = 'viewing' | 'opening' | 'walking' | 'warping' | 'finished';

export interface TourState {
  readonly index: number;
  readonly phase: TourPhase;
  /** Instant (s) d'entrée dans la phase courante. */
  readonly since: number;
  /** Arrêt de départ pendant la marche. */
  readonly from: number;
  readonly doorOpen: boolean;
}

/** Arrêt de départ « hors parcours » : reprise de la visite guidée depuis la position libre. */
export const FREE_START = -1;

export type TourEvent =
  | { readonly type: 'next'; readonly now: number }
  | { readonly type: 'tick'; readonly now: number }
  | { readonly type: 'resume'; readonly now: number; readonly index: number };

export interface TourContext {
  readonly stopCount: number;
  /** Durée de marche entre deux arrêts. */
  readonly walkTime: (from: number, to: number) => number;
}

export const initialTour = (now = 0): TourState => ({ index: 0, phase: 'viewing', since: now, from: 0, doorOpen: false });

function onNext(state: TourState, now: number, ctx: TourContext): TourState {
  if (state.phase !== 'viewing') return state;
  if (state.index === 0 && !state.doorOpen) return { ...state, phase: 'opening', since: now };
  if (state.index >= ctx.stopCount - 1) return { ...state, phase: 'warping', since: now };
  return { ...state, phase: 'walking', since: now, from: state.index, index: state.index + 1 };
}

function onTick(state: TourState, now: number, ctx: TourContext): TourState {
  const elapsed = now - state.since;
  if (state.phase === 'opening' && elapsed >= DOOR_OPEN_DURATION) {
    return { ...state, doorOpen: true, phase: 'walking', since: now, from: 0, index: Math.min(1, ctx.stopCount - 1) };
  }
  if (state.phase === 'walking' && elapsed >= ctx.walkTime(state.from, state.index)) return { ...state, phase: 'viewing', since: now };
  if (state.phase === 'warping' && elapsed >= WARP_DURATION) return { ...state, phase: 'finished', since: now };
  return state;
}

/** Réducteur pur de la visite guidée (bouton « Suivant » + horloge). */
export function tourReducer(state: TourState, event: TourEvent, ctx: TourContext): TourState {
  if (event.type === 'resume') {
    const index = Math.min(Math.max(event.index, 0), ctx.stopCount - 1);
    return { ...state, phase: 'walking', since: event.now, from: FREE_START, index, doorOpen: state.doorOpen || index > 0 };
  }
  return event.type === 'next' ? onNext(state, event.now, ctx) : onTick(state, event.now, ctx);
}

/** Arrêt le plus proche pour reprendre la visite guidée (l'entrée seulement si l'on est dehors). */
export function nearestStopIndex(stops: readonly { readonly eye: { readonly x: number; readonly z: number } }[], x: number, z: number, outside: boolean): number {
  if (outside) return 0;
  let best = 1;
  let bestD = Infinity;
  stops.forEach((s, i) => {
    const d = Math.hypot(s.eye.x - x, s.eye.z - z);
    if (i > 0 && d < bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}

/** Progression de la jauge d'attente devant l'œuvre (0 → 1 en 1,5 s). */
export function dwellProgress(state: TourState, now: number): number {
  return state.phase === 'viewing' ? clamp01((now - state.since) / HOLOGRAM_DELAY) : 0;
}

export const walkProgress = (state: TourState, now: number, duration: number): number =>
  state.phase === 'walking' ? clamp01((now - state.since) / duration) : 1;

/** Fait avancer k ∈ [0,1] : montée lente quand l'œuvre est active, retour rapide sinon. */
export function stepEmergence(k: number, active: boolean, dt: number): number {
  return clamp01(active ? k + dt / HOLOGRAM_RISE : k - dt / HOLOGRAM_FALL);
}

export interface EmergenceVisual {
  readonly ease: number;
  readonly scale: number;
  readonly paintingDim: number;
  readonly opacity: number;
}

/** Scintillement holographique déterministe. */
export function flicker(time: number, seed: number): number {
  const s = Math.sin(time * 23 + seed) * Math.sin(time * 7.3 + seed * 0.5);
  return 0.86 + 0.14 * s;
}

/** Aspect de l'hologramme selon sa sortie du cadre (mêmes lois que la salle n°1). */
export function emergenceVisual(k: number, time: number, seed: number): EmergenceVisual {
  const ease = easeInOut(k);
  return { ease, scale: 0.05 + 0.95 * ease, paintingDim: 1 - 0.6 * ease, opacity: ease * flicker(time, seed) };
}

/** Onde de choc à l'apparition : rayon croissant, opacité décroissante, 1,2 s. */
export function pulse(sinceSpawn: number): { readonly radius: number; readonly opacity: number } {
  const t = clamp01(sinceSpawn / PULSE_DURATION);
  return { radius: 0.2 + t * 1.6, opacity: sinceSpawn < 0 ? 0 : 1 - t };
}

/** Angle des vantaux (0 → 105°), comme les portes CSS d'origine. */
export const doorAngle = (t: number): number => easeInOut(clamp01(t)) * ((105 * Math.PI) / 180);

/** Balancement de tête pendant la marche, nul à l'arrêt. */
export function headBob(t: number, duration: number): number {
  return Math.sin(t * duration * Math.PI * 3.6) * 0.028 * Math.sin(Math.PI * clamp01(t));
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** Compteur affiché en haut à droite. */
export function counterLabel(stop: Stop, rooms: readonly RoomModel[]): string {
  if (stop.kind === 'entrance') return 'ENTRÉE';
  if (stop.kind === 'centerpiece') return 'TOYOTA';
  if (stop.kind === 'exit') return 'SORTIE';
  return `${pad(stop.exhibitIndex + 1)} / ${pad(rooms[stop.roomIndex].exhibits.length)}`;
}

/** Libellé du bouton principal selon l'arrêt courant et le suivant. */
export function buttonLabel(plan: MuseumPlan, index: number): string {
  const stop = plan.stops[index];
  if (stop.kind === 'entrance') return "Entrer avant que mes souvenirs ne s'effacent";
  if (stop.kind === 'exit') return 'Traverser le portail ⟲';
  const next = plan.stops[index + 1];
  if (next.kind === 'exit') return 'Vers le portail ▸';
  return next.roomIndex !== stop.roomIndex ? 'Salle suivante ▸' : 'Œuvre suivante ▸';
}

/** Consigne sous la jauge d'attente (null : pas de jauge pour cet arrêt). */
export function hintFor(kind: Stop['kind']): string | null {
  if (kind === 'exhibit') return "Restez devant l'œuvre : l'hologramme sort du cadre.";
  if (kind === 'centerpiece') return 'Restez devant la voiture : le projecteur du socle s’intensifie.';
  return null;
}

export interface Caption {
  readonly title: string;
  readonly meta: string;
  readonly body: string;
  readonly credits: string;
}

/** Cartel de l'arrêt, entièrement alimenté par la base de données. */
export function captionFor(stop: Stop, rooms: readonly RoomModel[], museumTitle: string): Caption {
  if (stop.kind === 'entrance') {
    return { title: museumTitle, meta: 'DESTINATION ATTEINTE : 3 DÉCEMBRE 2026', body: 'Quatre salles, quatre décennies : 2006 → 2046.', credits: '' };
  }
  const room = rooms[stop.roomIndex];
  if (stop.kind === 'exit') {
    return { title: 'Portail de retour', meta: `${room.name} · Sortie`, body: "Un vortex dans un portique électrique : le traverser ramène au tout début de l'expérience.", credits: '' };
  }
  if (stop.kind === 'centerpiece' && room.centerpiece) {
    const c = room.centerpiece;
    return { title: c.title, meta: c.subtitle, body: c.summary, credits: c.milestones.map((m) => `${m.year} · ${m.title}`).join('  |  ') };
  }
  const e = room.exhibits[stop.exhibitIndex];
  return { title: e.title, meta: `${e.dateLabel} · ${e.category}`, body: e.summary, credits: e.credits };
}
