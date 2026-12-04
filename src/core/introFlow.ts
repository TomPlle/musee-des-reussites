import type { Rng } from './rng';

/** Étapes de l'introduction (portage TypeScript de la machine d'états de l'intro). */
export const INTRO_STATES = ['LOGIN', 'DESKTOP', 'GLITCH', 'HYPERSPACE', 'MUSEUM', 'CREDITS'] as const;
export type IntroState = (typeof INTRO_STATES)[number];

export interface IntroMachine {
  readonly getState: () => IntroState;
  readonly isState: (state: IntroState) => boolean;
  readonly transitionTo: (next: IntroState) => boolean;
  readonly subscribe: (fn: (state: IntroState) => void) => () => void;
}

export function createIntroMachine(initial: IntroState = 'LOGIN'): IntroMachine {
  let current = initial;
  const listeners = new Set<(state: IntroState) => void>();
  return {
    getState: () => current,
    isState: (state) => current === state,
    transitionTo(next) {
      if (current === next) return false;
      current = next;
      listeners.forEach((fn) => fn(next));
      return true;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }
  };
}

export function interpolateYear(startYear: number, endYear: number, progress: number): number {
  const clamped = Math.min(Math.max(progress, 0), 1);
  return Math.round(startYear + (endYear - startYear) * clamped);
}

export interface Star {
  x: number;
  y: number;
  z: number;
}

export function projectStar(star: Star, centerX: number, centerY: number, fov = 300): { x: number; y: number } {
  return { x: centerX + (star.x / star.z) * fov, y: centerY + (star.y / star.z) * fov };
}

export function createStar(width: number, height: number, rng: Rng): Star {
  return { x: (rng() - 0.5) * width * 2, y: (rng() - 0.5) * height * 2, z: rng() * width };
}

/** Avance une étoile ; la recycle au fond quand elle dépasse la caméra. */
export function advanceStar(star: Star, speed: number, width: number, height: number, rng: Rng): boolean {
  star.z -= speed;
  if (star.z > 1) return false;
  Object.assign(star, createStar(width, height, rng));
  star.z = width;
  return true;
}

export const COMMAND_TEXT = '> run_paradox --seed=nuit_info_20 --target=2026 --ignore-safety';
export const FAKE_PASSWORD = 'chronos_2046_key';
