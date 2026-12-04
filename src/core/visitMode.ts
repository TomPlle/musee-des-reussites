/** Modes de visite et gestion des hologrammes actifs (exception permanente : la Toyota). */
export type VisitMode = 'guided' | 'free';

export const toggleMode = (mode: VisitMode): VisitMode => (mode === 'guided' ? 'free' : 'guided');

export function modeButtonLabel(mode: VisitMode): string {
  return mode === 'guided' ? '⇄ Visite libre (ZQSD)' : '⇄ Visite guidée';
}

export const TOYOTA_KEY = 'toyota';

export interface HoloState {
  /** Œuvre dont l'hologramme est projeté (hors Toyota), ou null. */
  readonly active: string | null;
}

export const initialHolo: HoloState = Object.freeze({ active: null });

/** Active un hologramme : l'ancien se referme automatiquement (un seul à la fois). */
export function activateHolo(state: HoloState, key: string): HoloState {
  return key === TOYOTA_KEY || state.active === key ? state : { active: key };
}

export const deactivateHolo = (state: HoloState): HoloState => (state.active === null ? state : initialHolo);

/** La Toyota reste toujours projetée, quel que soit le mode. */
export function isHoloActive(state: HoloState, key: string): boolean {
  return key === TOYOTA_KEY || state.active === key;
}

/** En visite guidée : seule l'œuvre devant laquelle on attend (jauge pleine) est active. */
export function guidedHolo(currentKey: string | null, dwell: number): HoloState {
  return currentKey !== null && dwell >= 1 ? { active: currentKey } : initialHolo;
}
