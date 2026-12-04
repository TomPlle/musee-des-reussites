import { describe, expect, it } from 'vitest';
import { nacaAirfoil, nacaCamber, nacaThickness } from '../../src/car/core/airfoil';

describe('profil NACA', () => {
  const profile = nacaAirfoil(0.06, 0.4, 0.12, 30);

  it('contour fermé sans doublon d’extrémité', () => {
    expect(profile).toHaveLength(30 * 2);
    expect(profile[0].x).toBeCloseTo(1, 2);
  });

  it('corde unitaire', () => {
    const xs = profile.map((p) => p.x);
    expect(Math.min(...xs)).toBeCloseTo(0, 2);
    expect(Math.max(...xs)).toBeCloseTo(1, 2);
  });

  it('épaisseur maximale ≈ 12 % de la corde', () => {
    let max = 0;
    for (let x = 0; x <= 1; x += 0.01) max = Math.max(max, 2 * nacaThickness(x, 0.12));
    expect(max).toBeCloseTo(0.12, 2);
    expect(nacaThickness(0, 0.12)).toBe(0);
  });

  it('cambrure maximale au point prévu', () => {
    expect(nacaCamber(0.4, 0.06, 0.4).yc).toBeCloseTo(0.06);
    expect(nacaCamber(0.4, 0.06, 0.4).slope).toBeCloseTo(0);
    expect(nacaCamber(0.8, 0.06, 0.4).slope).toBeLessThan(0);
    expect(nacaCamber(0.2, 0.06, 0.4).slope).toBeGreaterThan(0);
  });

  it('profil symétrique sans cambrure', () => {
    expect(nacaCamber(0.5, 0, 0)).toEqual({ yc: 0, slope: 0 });
    const sym = nacaAirfoil(0, 0, 0.12, 10);
    const sumY = sym.reduce((s, p) => s + p.y, 0);
    expect(sumY).toBeCloseTo(0);
  });
});
