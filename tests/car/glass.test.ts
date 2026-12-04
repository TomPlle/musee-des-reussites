import { describe, expect, it } from 'vitest';
import { band, GLASS, glassMask, sideWindowMask, topWindowMask } from '../../src/car/core/glass';

describe('découpe des vitrages', () => {
  it('band vaut 1 au centre et 0 hors limites', () => {
    expect(band(0.5, 0, 1, 0.1)).toBe(1);
    expect(band(-0.1, 0, 1, 0.1)).toBe(0);
    expect(band(1.1, 0, 1, 0.1)).toBe(0);
  });

  it('le pare-brise et la lunette sont vitrés au centre du toit', () => {
    expect(glassMask(0.55, 10)).toBe(1);
    expect(glassMask(-1.1, 9.5)).toBe(1);
  });

  it('le pavillon, le capot et le coffre sont en tôle', () => {
    expect(glassMask(-0.15, 10)).toBe(0);
    expect(glassMask(1.5, 9)).toBe(0);
    expect(glassMask(-2.0, 9)).toBe(0);
  });

  it('les montants de pare-brise restent pleins', () => {
    expect(topWindowMask(0.55, 8.05, GLASS.windshield, GLASS.edge)).toBe(0);
  });

  it('la vitre latérale suit l’inclinaison des montants', () => {
    expect(sideWindowMask(0, 7.5)).toBe(1);
    expect(sideWindowMask(0.6, 7.85)).toBe(0); // derrière le montant A en haut
    expect(sideWindowMask(0.6, 7.15)).toBe(1); // mais vitré en bas
    expect(sideWindowMask(0, 6.5)).toBe(0); // portière
  });

  it('le masque est borné à 1', () => {
    for (let z = -2.3; z <= 2.3; z += 0.1) {
      for (let t = 0; t <= 10; t += 0.2) {
        const m = glassMask(z, t);
        expect(m).toBeGreaterThanOrEqual(0);
        expect(m).toBeLessThanOrEqual(1);
      }
    }
  });
});
