import { describe, expect, it } from 'vitest';
import {
  clamp,
  createRng,
  cross3,
  dampFactor,
  dot3,
  gaussian,
  lerp,
  normalize3,
  smoothstep,
  sub3,
  superellipseFalloff
} from '../../src/car/core/math';

describe('math', () => {
  it('borne une valeur', () => {
    expect(clamp(-1)).toBe(0);
    expect(clamp(2)).toBe(1);
    expect(clamp(5, 0, 10)).toBe(5);
  });

  it('interpole linéairement', () => {
    expect(lerp(2, 4, 0.5)).toBe(3);
    expect(lerp(2, 4, 0)).toBe(2);
  });

  it('smoothstep vaut 0, 0.5 et 1 aux repères', () => {
    expect(smoothstep(0, 1, -1)).toBe(0);
    expect(smoothstep(0, 1, 0.5)).toBeCloseTo(0.5);
    expect(smoothstep(0, 1, 3)).toBe(1);
  });

  it('gaussienne normalisée', () => {
    expect(gaussian(1, 1, 0.3)).toBe(1);
    expect(gaussian(2, 1, 0.3)).toBeLessThan(0.01);
  });

  it('arrondi superellipse de 1 à la valeur finale', () => {
    expect(superellipseFalloff(0, 2.4, 0.5)).toBe(1);
    expect(superellipseFalloff(1, 2.4, 0.5)).toBeCloseTo(0.5);
    expect(superellipseFalloff(-3, 2.4)).toBe(1);
    const mid = superellipseFalloff(0.5, 2.4);
    expect(mid).toBeGreaterThan(0.5);
    expect(mid).toBeLessThan(1);
  });

  it("amortissement indépendant du pas de temps", () => {
    expect(dampFactor(5, 0)).toBe(0);
    const twoHalfSteps = 1 - (1 - dampFactor(5, 0.05)) ** 2;
    expect(twoHalfSteps).toBeCloseTo(dampFactor(5, 0.1));
  });

  it('opérations vectorielles', () => {
    const x = { x: 1, y: 0, z: 0 };
    const y = { x: 0, y: 1, z: 0 };
    expect(cross3(x, y)).toEqual({ x: 0, y: 0, z: 1 });
    expect(dot3(x, y)).toBe(0);
    expect(sub3(x, y)).toEqual({ x: 1, y: -1, z: 0 });
    expect(Math.hypot(...Object.values(normalize3({ x: 3, y: 4, z: 0 })))).toBeCloseTo(1);
    expect(normalize3({ x: 0, y: 0, z: 0 })).toEqual({ x: 0, y: 1, z: 0 });
  });

  it('générateur aléatoire déterministe et borné', () => {
    const a = createRng(42);
    const b = createRng(42);
    const values = Array.from({ length: 50 }, () => a());
    expect(values).toEqual(Array.from({ length: 50 }, () => b()));
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(createRng(1)()).not.toBe(createRng(2)());
  });
});
