import { describe, expect, it } from 'vitest';
import { buildZRayGrid, triangleDepth } from '../../src/car/core/rayGrid';

// Deux triangles superposés (z = 0 et z = 1), orientés vers +Z, plus un triangle vers -Z en z = -1.
const quad = (z: number, flip = false) => (flip ? [-1, -1, z, -1, 1, z, 1, -1, z] : [-1, -1, z, 1, -1, z, -1, 1, z]);
const tris = [...quad(0), ...quad(1), ...quad(-1, true)];

describe('grille de lancer de rayons Z', () => {
  it('renvoie le triangle le plus proche de l’origine du rayon', () => {
    const grid = buildZRayGrid(tris, 0, 8);
    expect(grid.cast(-0.5, -0.5, 1)?.point.z).toBe(1);
    expect(grid.cast(-0.5, -0.5, -1)?.point.z).toBe(-1);
  });

  it('élimine les faces arrière comme le Raycaster (FrontSide / BackSide)', () => {
    const front = buildZRayGrid(tris, 1, 8);
    expect(front.cast(-0.5, -0.5, 1)?.point.z).toBe(1);
    expect(front.cast(-0.5, -0.5, -1)?.point.z).toBe(-1);
    const back = buildZRayGrid(tris, -1, 8);
    expect(back.cast(-0.5, -0.5, 1)?.point.z).toBe(-1);
  });

  it('hors silhouette : aucun impact ; normale unitaire', () => {
    const grid = buildZRayGrid(tris, 0, 8);
    expect(grid.cast(0.9, 0.9, 1)).toBeNull();
    expect(grid.cast(5, 5, 1)).toBeNull();
    const hit = grid.cast(-0.5, -0.5, 1)!;
    expect(Math.hypot(hit.normal.x, hit.normal.y, hit.normal.z)).toBeCloseTo(1);
    expect(hit.normal.z).toBeCloseTo(1);
  });

  it('interpole la profondeur sur un triangle incliné et ignore les triangles dégénérés', () => {
    const slope = [0, 0, 0, 1, 0, 1, 0, 1, 0];
    expect(triangleDepth(slope, 0, 0.5, 0.25, 1, 0)).toBeCloseTo(0.5);
    expect(triangleDepth([0, 0, 0, 1, 1, 1, 2, 2, 2], 0, 1, 1, 1, 0)).toBeNull();
    // Origine du rayon en z = 10 : un triangle au-delà n'est pas touché.
    expect(buildZRayGrid(quad(12), 0, 4).cast(-0.5, -0.5, 1)).toBeNull();
  });
});
