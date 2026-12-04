import { describe, expect, it } from 'vitest';
import { adaptExposure, averageLuminance, EXPOSURE, luminance, targetExposure } from '../src/core/exposure';

const image = (value: number, count = 8): Float32Array => {
  const px = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) px.set([value, value, value, 1], i * 4);
  return px;
};

describe('adaptation de l’œil', () => {
  it('pondère les canaux comme l’œil (vert dominant)', () => {
    expect(luminance(1, 1, 1)).toBeCloseTo(1);
    expect(luminance(0, 1, 0)).toBeGreaterThan(luminance(1, 0, 0));
  });

  it('mesure la luminance moyenne (géométrique, points chauds plafonnés)', () => {
    expect(averageLuminance(image(0.2))).toBeCloseTo(0.2, 3);
    const spot = image(0.1);
    spot.set([1000, 1000, 1000, 1], 0);
    expect(averageLuminance(spot)).toBeLessThan(0.3);
    expect(averageLuminance(new Float32Array(0))).toBe(EXPOSURE.key);
  });

  it('ne surexpose jamais une scène sombre, atténue une scène éblouissante', () => {
    expect(targetExposure(0.005)).toBe(EXPOSURE.max);
    expect(targetExposure(EXPOSURE.key)).toBeCloseTo(EXPOSURE.base);
    expect(targetExposure(0.4)).toBeLessThan(0.7);
    expect(targetExposure(15)).toBe(EXPOSURE.min);
  });

  it('s’assombrit vite et se rééclaircit lentement', () => {
    const down = adaptExposure(1, 0.5, 0.1);
    const up = adaptExposure(0.5, 1, 0.1);
    expect(down).toBeLessThan(1);
    expect(up).toBeGreaterThan(0.5);
    expect(1 - down).toBeGreaterThan(up - 0.5);
    expect(adaptExposure(0.8, 0.8, 0.1)).toBeCloseTo(0.8);
  });
});
