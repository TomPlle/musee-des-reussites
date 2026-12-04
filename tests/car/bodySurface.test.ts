import { describe, expect, it } from 'vitest';
import { createBodySurface, wheelArchY } from '../../src/car/core/bodySurface';
import { CAR, SECTION_T } from '../../src/car/core/carSpec';

const surface = createBodySurface();
const zs = Array.from({ length: 47 }, (_, i) => CAR.frontZ - (i / 46) * (CAR.frontZ - CAR.rearZ));

describe('fiche technique', () => {
  it('les roues tiennent dans la carrosserie élargie', () => {
    for (const w of [CAR.frontWheel, CAR.rearWheel]) {
      expect(w.trackX + w.width / 2).toBeLessThan(surface.stationProfile(w.axleZ).halfWidth);
    }
  });

  it('empattement et porte-à-faux réalistes', () => {
    const wheelbase = CAR.frontWheel.axleZ - CAR.rearWheel.axleZ;
    expect(wheelbase).toBeGreaterThan(2.6);
    expect(wheelbase).toBeLessThan(3);
    expect(CAR.frontZ - CAR.frontWheel.axleZ).toBeLessThan(1.1);
  });

  it('les lignes de profil restent ordonnées sur toute la longueur', () => {
    for (const z of zs) {
      const p = surface.stationProfile(z);
      expect(p.bottom).toBeLessThan(p.waist);
      expect(p.waist).toBeLessThan(p.belt);
      expect(p.roofHalfWidth).toBeLessThan(p.halfWidth);
    }
  });
});

describe('surface paramétrique', () => {
  it('le centre du soubassement et du toit est sur l’axe', () => {
    for (const z of zs) {
      expect(surface.point(z, SECTION_T.floorCenter).x).toBeCloseTo(0);
      expect(surface.point(z, SECTION_T.roofCenter).x).toBeCloseTo(0);
    }
  });

  it('est parfaitement symétrique', () => {
    const r = surface.point(0.3, 4.5, 1);
    const l = surface.point(0.3, 4.5, -1);
    expect(l.x).toBeCloseTo(-r.x);
    expect(l.y).toBeCloseTo(r.y);
  });

  it('ne produit jamais de NaN', () => {
    for (const z of zs) {
      for (let t = 0; t <= 10; t += 0.25) {
        const p = surface.point(z, t);
        expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
      }
    }
  });

  it('la bulle vitrée n’existe qu’au-dessus de l’habitacle', () => {
    expect(surface.stationProfile(1.6).greenhouse).toBe(0);
    expect(surface.stationProfile(-0.1).greenhouse).toBe(1);
    expect(surface.stationProfile(-2.0).greenhouse).toBeLessThan(0.2);
  });

  it('le toit est le point culminant, le capot plonge vers l’avant', () => {
    const roof = surface.point(-0.1, SECTION_T.roofCenter).y;
    expect(roof).toBeGreaterThan(1.2);
    expect(surface.point(2.2, SECTION_T.roofCenter).y).toBeLessThan(surface.point(1.2, SECTION_T.roofCenter).y);
  });

  it('dégage le passage des roues avant et arrière', () => {
    for (const w of [CAR.frontWheel, CAR.rearWheel]) {
      for (const dz of [-0.3, 0, 0.3]) {
        for (let t = 2; t <= 5; t += 0.5) {
          const p = surface.point(w.axleZ + dz, t);
          if (Math.abs(p.x) < w.trackX - w.width / 2) continue;
          const d = Math.hypot(p.z - w.axleZ, p.y - w.radius);
          expect(d).toBeGreaterThanOrEqual(w.radius + CAR.archGap - 1e-6);
        }
      }
    }
  });

  it('la face avant se resserre sans se refermer', () => {
    const nose = surface.point(CAR.frontZ, SECTION_T.waist);
    const body = surface.point(1.0, SECTION_T.waist);
    expect(nose.x).toBeLessThan(body.x);
    expect(nose.x).toBeGreaterThan(0.3);
  });

  it('les normales sont unitaires et orientées vers l’extérieur', () => {
    const side = surface.normal(0, SECTION_T.waist, 1);
    expect(Math.hypot(side.x, side.y, side.z)).toBeCloseTo(1);
    expect(side.x).toBeGreaterThan(0.8);
    expect(surface.normal(0, SECTION_T.waist, -1).x).toBeLessThan(-0.8);
    expect(surface.normal(-0.1, SECTION_T.roofCenter).y).toBeGreaterThan(0.9);
    expect(surface.normal(0, SECTION_T.floorCenter).y).toBeLessThan(-0.9);
  });

  it('positionne le centre des faces avant et arrière', () => {
    expect(surface.fasciaCenter(1).z).toBeGreaterThan(CAR.frontZ);
    expect(surface.fasciaCenter(-1).z).toBeLessThan(CAR.rearZ);
  });
});

describe('wheelArchY', () => {
  const w = CAR.frontWheel;
  it('ignore l’intérieur et l’extérieur de la découpe', () => {
    expect(wheelArchY(w, 0.05, w.axleZ, 0.1)).toBe(-Infinity);
    expect(wheelArchY(w, 0.05, w.axleZ + 1, 0.9)).toBe(-Infinity);
  });
  it('culmine au-dessus de l’axe', () => {
    expect(wheelArchY(w, 0.05, w.axleZ, 0.9)).toBeCloseTo(w.radius * 2 + 0.05);
  });
});
