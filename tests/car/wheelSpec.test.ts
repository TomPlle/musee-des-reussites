import { describe, expect, it } from 'vitest';
import { BEAM_INDICES, brakeDiscHoles, polarPoints, spokeBeamVertices, tireProfile, ySpokeLayout } from '../../src/car/core/wheelSpec';

describe('roues', () => {
  it('le profil de pneu reste entre jante et bande de roulement', () => {
    const profile = tireProfile(0.345, 0.27, 0.25);
    for (const p of profile) {
      expect(p.x).toBeGreaterThanOrEqual(0.25);
      expect(p.x).toBeLessThanOrEqual(0.345);
      expect(Math.abs(p.y)).toBeLessThanOrEqual(0.135 + 1e-9);
    }
    expect(profile[0].y).toBeCloseTo(-profile.at(-1)!.y);
  });

  it('jante en Y : deux bras par branche, régulièrement répartis', () => {
    const arms = ySpokeLayout(5, 0.1, 0.2);
    expect(arms).toHaveLength(10);
    expect(arms[1].rimAngle - arms[0].rimAngle).toBeCloseTo(0.4);
    expect(arms[2].hubAngle - arms[0].hubAngle).toBeCloseTo((2 * Math.PI) / 5);
  });

  it('les branches vont du moyeu à la jante', () => {
    const spec = { hubRadius: 0.07, rimRadius: 0.24, hubX: 0.05, rimX: 0.1, hubWidth: 0.05, rimWidth: 0.03, depth: 0.03 };
    const v = spokeBeamVertices({ hubAngle: 0, rimAngle: 0.3 }, spec);
    expect(v).toHaveLength(8);
    const radius = (p: { y: number; z: number }) => Math.hypot(p.y, p.z);
    for (const p of v.slice(0, 4)) expect(radius(p)).toBeCloseTo(Math.hypot(0.07, 0.025), 3);
    for (const p of v.slice(4)) expect(radius(p)).toBeCloseTo(Math.hypot(0.24, 0.015), 3);
    expect(BEAM_INDICES).toHaveLength(36);
    expect(Math.max(...BEAM_INDICES)).toBe(7);
  });

  it('points polaires et perçages de disque', () => {
    const pts = polarPoints(4, 2);
    expect(pts[1].x).toBeCloseTo(0);
    expect(pts[1].y).toBeCloseTo(2);
    expect(brakeDiscHoles(3, 18, 0.1, 0.2)).toHaveLength(54);
    const single = brakeDiscHoles(1, 6, 0.1, 0.2);
    expect(Math.hypot(single[0].x, single[0].y)).toBeCloseTo(0.15);
  });
});
