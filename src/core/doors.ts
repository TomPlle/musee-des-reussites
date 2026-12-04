import { clamp01 } from './vec';

/** Cinématique des portes monumentales : ouverture, puis fermeture derrière le visiteur. */
export type DoorPhase = 'closed' | 'opening' | 'open' | 'closing' | 'sealed';

export interface DoorState {
  readonly phase: DoorPhase;
  readonly since: number;
}

export const DOOR_OPEN_TIME = 2.4;
export const DOOR_CLOSE_TIME = 1.8;
/** Profondeur (dans la salle 1) à partir de laquelle les portes se referment. */
export const CLOSE_TRIGGER_Z = -2.5;

export const initialDoors: DoorState = Object.freeze({ phase: 'closed', since: 0 });

export type DoorEvent =
  | { readonly type: 'open'; readonly now: number }
  | { readonly type: 'tick'; readonly now: number; readonly visitorZ: number }
  /** Téléportation à l'intérieur : les portes sont déjà refermées derrière le visiteur. */
  | { readonly type: 'seal'; readonly now: number };

export function doorReducer(state: DoorState, event: DoorEvent): DoorState {
  if (event.type === 'open') return state.phase === 'closed' ? { phase: 'opening', since: event.now } : state;
  if (event.type === 'seal') return state.phase === 'sealed' ? state : { phase: 'sealed', since: event.now };
  const elapsed = event.now - state.since;
  if (state.phase === 'opening' && elapsed >= DOOR_OPEN_TIME) return { phase: 'open', since: event.now };
  if (state.phase === 'open' && event.visitorZ < CLOSE_TRIGGER_Z) return { phase: 'closing', since: event.now };
  if (state.phase === 'closing' && elapsed >= DOOR_CLOSE_TIME) return { phase: 'sealed', since: event.now };
  return state;
}

/** Ouverture des vantaux de 0 (fermés) à 1 (grands ouverts). */
export function doorOpenness(state: DoorState, now: number): number {
  const t = now - state.since;
  if (state.phase === 'opening') return clamp01(t / DOOR_OPEN_TIME);
  if (state.phase === 'open') return 1;
  if (state.phase === 'closing') return 1 - clamp01(t / DOOR_CLOSE_TIME);
  return 0;
}

/** L'extérieur n'est plus rendu une fois les portes refermées (ressources GPU libérées). */
export const exteriorVisible = (state: DoorState): boolean => state.phase !== 'sealed';

/** Le passage est praticable tant que les vantaux sont ouverts. */
export const entrancePassable = (state: DoorState): boolean => state.phase === 'open' || state.phase === 'opening';
