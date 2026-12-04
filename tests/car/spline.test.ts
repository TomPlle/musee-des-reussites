import { describe, expect, it } from 'vitest';
import { catmullRomCentripetal, createMonotoneSpline, evalSymmetricSection } from '../../src/car/core/spline';

describe('createMonotoneSpline', () => {
  const keys = [
    [0, 0],
    [1, 1],
    [2, 1],
    [3, 3]
  ] as const;
  const f = createMonotoneSpline(keys);

  it('passe par ses points de contrôle', () => {
    for (const [x, y] of keys) expect(f(x)).toBeCloseTo(y);
  });

  it('ne dépasse pas sur un plateau (pas de bosse parasite)', () => {
    for (let x = 1; x <= 2; x += 0.05) {
      expect(f(x)).toBeGreaterThanOrEqual(1 - 1e-9);
      expect(f(x)).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it('reste monotone entre des points croissants', () => {
    let prev = -Infinity;
    for (let x = 0; x <= 3; x += 0.01) {
      const y = f(x);
      expect(y).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = y;
    }
  });

  it('est constante hors de l’intervalle', () => {
    expect(f(-5)).toBe(0);
    expect(f(10)).toBe(3);
  });

  it('accepte des points non triés', () => {
    const g = createMonotoneSpline([
      [2, 4],
      [0, 0],
      [1, 2]
    ]);
    expect(g(1)).toBeCloseTo(2);
  });

  it('gère un extremum local (tangente nulle)', () => {
    const peak = createMonotoneSpline([
      [0, 0],
      [1, 1],
      [2, 0]
    ]);
    expect(peak(1)).toBeCloseTo(1);
    expect(peak(0.99)).toBeLessThanOrEqual(1);
  });

  it('refuse moins de deux points', () => {
    expect(() => createMonotoneSpline([[0, 0]])).toThrow();
  });
});

describe('Catmull-Rom centripète', () => {
  const p0 = { x: 0, y: 0 };
  const p1 = { x: 1, y: 0 };
  const p2 = { x: 2, y: 1 };
  const p3 = { x: 3, y: 1 };

  it('commence en p1 et finit en p2', () => {
    const a = catmullRomCentripetal(p0, p1, p2, p3, 0);
    const b = catmullRomCentripetal(p0, p1, p2, p3, 1);
    expect(a.x).toBeCloseTo(1);
    expect(a.y).toBeCloseTo(0);
    expect(b.x).toBeCloseTo(2);
    expect(b.y).toBeCloseTo(1);
  });

  it('supporte des points confondus sans NaN', () => {
    const p = catmullRomCentripetal(p1, p1, p2, p2, 0.5);
    expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
  });
});

describe('evalSymmetricSection', () => {
  const pts = [
    { x: 0, y: 0 },
    { x: 1, y: 0.2 },
    { x: 1.2, y: 1 },
    { x: 0.5, y: 1.6 },
    { x: 0, y: 1.7 }
  ];

  it('retrouve les points de contrôle aux valeurs entières', () => {
    pts.forEach((p, i) => {
      const q = evalSymmetricSection(pts, i);
      expect(q.x).toBeCloseTo(p.x);
      expect(q.y).toBeCloseTo(p.y);
    });
  });

  it('borne le paramètre', () => {
    expect(evalSymmetricSection(pts, -2)).toEqual(evalSymmetricSection(pts, 0));
    expect(evalSymmetricSection(pts, 99).y).toBeCloseTo(1.7);
  });

  it('arrive tangentiellement sur l’axe de symétrie', () => {
    const near = evalSymmetricSection(pts, 3.98);
    const top = evalSymmetricSection(pts, 4);
    const slope = Math.abs((near.y - top.y) / (near.x - top.x));
    expect(slope).toBeLessThan(0.25);
  });
});
