import { moveWithCollisions, type WalkArea } from './collision';
import { clamp, vec3, type Vec3 } from './vec';

/** Visite libre à la première personne : position au sol + orientation. */
export interface FreeState {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly pitch: number;
}

export interface MoveInput {
  readonly forward: number;
  readonly strafe: number;
}

export const WALK_SPEED = 2.6;
export const LOOK_SENSITIVITY = 0.0022;
const PITCH_LIMIT = 1.2;

/**
 * Touches → intention de déplacement. On lit les codes physiques (KeyW, KeyA…) :
 * Z/Q/S/D sur un clavier AZERTY et W/A/S/D sur QWERTY correspondent aux mêmes codes. Flèches acceptées.
 */
export function inputFromKeys(pressed: ReadonlySet<string>): MoveInput {
  const has = (...codes: string[]) => codes.some((c) => pressed.has(c));
  const forward = (has('KeyW', 'ArrowUp') ? 1 : 0) - (has('KeyS', 'ArrowDown') ? 1 : 0);
  const strafe = (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0);
  return { forward, strafe };
}

/** yaw = 0 : regard vers -Z (fond du musée). */
export const forwardOf = (yaw: number): Vec3 => vec3(-Math.sin(yaw), 0, -Math.cos(yaw));

export function lookFrom(eye: Vec3, look: Vec3): { yaw: number; pitch: number } {
  const dx = look.x - eye.x;
  const dy = look.y - eye.y;
  const dz = look.z - eye.z;
  return { yaw: Math.atan2(-dx, -dz), pitch: clamp(Math.atan2(dy, Math.hypot(dx, dz)), -PITCH_LIMIT, PITCH_LIMIT) };
}

export function turn(state: FreeState, mouseDx: number, mouseDy: number): FreeState {
  return {
    ...state,
    yaw: state.yaw - mouseDx * LOOK_SENSITIVITY,
    pitch: clamp(state.pitch - mouseDy * LOOK_SENSITIVITY, -PITCH_LIMIT, PITCH_LIMIT)
  };
}

/** Avance selon les touches, à vitesse constante (diagonales normalisées), avec collisions. */
export function walk(state: FreeState, input: MoveInput, dt: number, area: WalkArea): FreeState {
  const len = Math.hypot(input.forward, input.strafe);
  if (len === 0) return state;
  const f = forwardOf(state.yaw);
  const step = (WALK_SPEED * dt) / len;
  const dx = (f.x * input.forward - f.z * input.strafe) * step;
  const dz = (f.z * input.forward + f.x * input.strafe) * step;
  const p = moveWithCollisions({ x: state.x, z: state.z }, dx, dz, area);
  return { ...state, x: p.x, z: p.z };
}

/** Point regardé depuis l'œil. */
export function lookTarget(state: FreeState, eyeY: number): Vec3 {
  const c = Math.cos(state.pitch);
  return vec3(state.x - Math.sin(state.yaw) * c, eyeY + Math.sin(state.pitch), state.z - Math.cos(state.yaw) * c);
}
