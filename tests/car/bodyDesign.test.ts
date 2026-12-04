import { describe, expect, it } from 'vitest';
import * as design from '../../src/car/core/bodyDesign';
import type { ParamPoint } from '../../src/car/core/bodyMesh';
import { createBodySurface } from '../../src/car/core/bodySurface';
import { CAR } from '../../src/car/core/carSpec';
import type { Vec2 } from '../../src/car/core/math';

const surface = createBodySurface();

const paramPaths: readonly (readonly ParamPoint[])[] = [
  ...Object.values(design.PANEL_PATHS),
  design.SIDE_WINDOW_TRIM,
  design.SHOULDER_PINSTRIPE,
  design.SKIRT_ACCENT,
  ...design.FENDER_VENT_BLADES,
  design.SIDE_INTAKE_OUTLINE,
  ...design.SIDE_INTAKE_SLATS,
  design.DOOR_HANDLE,
  design.FUEL_DOOR,
  design.HOOD_VENT
];

const frontOutlines: readonly (readonly Vec2[])[] = [
  design.HEADLIGHT_OUTLINE,
  design.DRL_PATH,
  design.HEADLIGHT_PROJECTORS,
  design.GRILLE_OUTLINE,
  design.FRONT_INTAKE_OUTLINE
];

const rearOutlines: readonly (readonly Vec2[])[] = [design.TAILLIGHT_BAR, design.TAILLIGHT_HOOK, design.TAILLIGHT_LENS, design.EXHAUSTS];

/** Largeur maximale de la silhouette vue de face à une hauteur donnée. */
function silhouetteHalfWidth(y: number): number {
  let best = 0;
  for (let z = CAR.rearZ; z <= CAR.frontZ; z += 0.05) {
    for (let t = 0; t <= 10; t += 0.1) {
      const p = surface.point(z, t);
      if (Math.abs(p.y - y) < 0.02) best = Math.max(best, p.x);
    }
  }
  return best;
}

describe('dessin de carrosserie', () => {
  it('les tracés latéraux restent sur la carrosserie', () => {
    for (const path of paramPaths) {
      for (const [z, t] of path) {
        expect(z).toBeLessThanOrEqual(CAR.frontZ);
        expect(z).toBeGreaterThanOrEqual(CAR.rearZ);
        expect(t).toBeGreaterThanOrEqual(0);
        expect(t).toBeLessThanOrEqual(10);
      }
    }
  });

  it('les tracés de face et de dos tiennent dans la silhouette', () => {
    for (const outline of [...frontOutlines, ...rearOutlines]) {
      for (const p of outline) expect(Math.abs(p.x)).toBeLessThan(silhouetteHalfWidth(p.y));
    }
  });

  it('la livrée est sur la portière, entre les passages de roue', () => {
    const z = design.LIVERY_ZONE;
    expect(z.zFront).toBeLessThan(CAR.frontWheel.axleZ - CAR.frontWheel.radius);
    expect(z.zRear).toBeGreaterThan(CAR.rearWheel.axleZ + CAR.rearWheel.radius);
    expect(z.tBottom).toBeLessThan(z.tTop);
  });

  it('symétrise et ferme les tracés', () => {
    expect(design.mirrorPath([{ x: 1, y: 2 }])).toEqual([{ x: -1, y: 2 }]);
    expect(design.closePath([1, 2, 3])).toEqual([1, 2, 3, 1]);
    expect(design.closePath([])).toEqual([]);
  });
});
