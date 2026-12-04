import { describe, expect, it } from 'vitest';
import {
  benchPlacements,
  bollardPlacements,
  cityBlocks,
  crossingStripes,
  frontageBlocks,
  entasis,
  flutedRadius,
  groundHeightAt,
  heightToNormal,
  lampPlacements,
  laneDashes,
  STREET,
  treePlacements
} from '../src/core/streetLayout';

describe('rue 2026 : sol', () => {
  it('salles, stylobate, marches, trottoir et chaussée', () => {
    expect(groundHeightAt(0, -5)).toBe(0);
    expect(groundHeightAt(0, 1.5)).toBe(0);
    expect(groundHeightAt(0, 2.8)).toBeCloseTo(-0.16);
    expect(groundHeightAt(0, 3.5)).toBeCloseTo(-0.48);
    expect(groundHeightAt(0, 6)).toBe(STREET.level);
    expect(groundHeightAt(11, 1)).toBe(STREET.level);
    expect(groundHeightAt(0, 11)).toBe(STREET.roadLevel);
    expect(groundHeightAt(0, 16)).toBe(STREET.level);
  });
});

describe('rue 2026 : mobilier', () => {
  it('lampadaires des deux côtés, sur les trottoirs', () => {
    const lamps = lampPlacements();
    expect(lamps).toHaveLength(10);
    for (const l of lamps) expect(groundHeightAt(l.x, l.z)).toBe(STREET.level);
  });

  it('arbres, bancs, potelets hors chaussée et hors passage piéton', () => {
    for (const p of [...treePlacements(), ...benchPlacements(), ...bollardPlacements()]) expect(groundHeightAt(p.x, p.z)).not.toBe(STREET.roadLevel);
    const bollards = bollardPlacements();
    expect(bollards.length).toBeGreaterThan(6);
    expect(bollards.every((b) => Math.abs(b.x) > 3.2)).toBe(true);
  });

  it('passage piéton et axe de chaussée', () => {
    const stripes = crossingStripes();
    expect(stripes[0]).toBe(-2.6);
    expect(stripes.at(-1)).toBeCloseTo(2.6);
    expect(laneDashes().every((x) => Math.abs(x) > 4)).toBe(true);
  });

  it('immeubles déterministes, jamais sur le musée ni sur la rue', () => {
    expect(cityBlocks(1)).toEqual(cityBlocks(1));
    for (const b of cityBlocks()) {
      const left = Math.abs(b.x) - b.width / 2;
      expect(b.z + b.depth / 2).toBeLessThan(0);
      if (b.z + b.depth / 2 > -STREET.hullDepth) expect(left).toBeGreaterThan(STREET.hullHalfWidth);
      else expect(left).toBeGreaterThan(7);
    }
  });
});

describe('immeubles d’en face', () => {
  it('alignés derrière le trottoir', () => {
    const row = frontageBlocks();
    expect(row.length).toBeGreaterThan(5);
    for (const b of row) expect(b.z - b.depth / 2).toBeCloseTo(STREET.farFrontZ);
  });
});

describe('ornements', () => {
  it('cannelures concaves et listels', () => {
    expect(flutedRadius(0, 20, 0.4, 0.03)).toBe(0.4);
    const mid = (Math.PI * 2) / 20 / 2;
    expect(flutedRadius(mid, 20, 0.4, 0.03)).toBeCloseTo(0.37);
    expect(flutedRadius(-mid, 20, 0.4, 0.03)).toBeCloseTo(0.37);
  });

  it('galbe du fût', () => {
    expect(entasis(0, 0.4, 0.34)).toBeCloseTo(0.4);
    expect(entasis(1, 0.4, 0.34)).toBeCloseTo(0.34);
    expect(entasis(0.33, 0.4, 0.34)).toBeGreaterThan(0.39);
  });

  it('carte de normales depuis une gravure', () => {
    const flat = heightToNormal(new Float32Array(4).fill(1), 2, 2, 4);
    expect(Array.from(flat.slice(0, 4))).toEqual([128, 128, 255, 255]);
    // Rampe montante vers la droite : la normale penche vers la gauche (R < 128).
    const ramp = heightToNormal(Float32Array.from([0, 0.5, 1, 0, 0.5, 1]), 3, 2, 4);
    expect(ramp[4]).toBeLessThan(128);
    expect(ramp[5]).toBe(128);
    // Hauteur qui monte vers le haut de l’image (v croissant) : la normale penche vers le bas (G < 128).
    const down = heightToNormal(Float32Array.from([1, 0.5, 0]), 1, 3, 4);
    expect(down[5]).toBeLessThan(128);
  });
});
