import { describe, expect, it } from 'vitest';
import { detour, doorwayWaypoints, pathLength, planPath, samplePath, segmentHitsRect, walkLook } from '../src/core/path';
import { smoothstep, vec3 } from '../src/core/vec';

const rect = { x0: -1, x1: 1, z0: -2, z1: 2 };

describe('chemins', () => {
  it('intersection segment / rectangle', () => {
    expect(segmentHitsRect(vec3(-3, 0, 0), vec3(3, 0, 0), rect)).toBe(true);
    expect(segmentHitsRect(vec3(-3, 0, 3), vec3(3, 0, 3), rect)).toBe(false);
    expect(segmentHitsRect(vec3(2, 0, -5), vec3(2, 0, 5), rect)).toBe(false);
    expect(segmentHitsRect(vec3(0, 0, -5), vec3(0, 0, 5), rect)).toBe(true);
    expect(segmentHitsRect(vec3(-3, 0, -3), vec3(-2, 0, 3), rect)).toBe(false);
  });

  it('contourne un obstacle du côté des extrémités', () => {
    const pts = detour(vec3(0.5, 1, 6), vec3(-3, 1, -6), rect, 0.5);
    expect(pts).toHaveLength(2);
    expect(pts.every((p) => p.x === -1.5)).toBe(true);
    expect(pts[0].z).toBe(2.5);
    expect(pts[1].z).toBe(-2.5);
    expect(detour(vec3(3, 0, 0), vec3(4, 0, 0), rect, 0.5)).toEqual([]);
    const right = detour(vec3(3, 0, 6), vec3(3, 0, -6), { x0: -1, x1: 4, z0: -1, z1: 1 }, 0.5);
    expect(right[0].x).toBe(4.5);
  });

  it('franchit les embrasures en leur centre', () => {
    const w = doorwayWaypoints(vec3(2, 1.6, 5), vec3(-2, 1.6, -25), [0, -20, -40], 1.6);
    expect(w.map((p) => p.z)).toEqual([1.1, -1.1, -18.9, -21.1]);
    expect(w.every((p) => p.x === 0)).toBe(true);
    const back = doorwayWaypoints(vec3(0, 1, -25), vec3(0, 1, 5), [0, -20], 1);
    expect(back.map((p) => p.z)).toEqual([-21.1, -18.9, -1.1, 1.1]);
  });

  it('itinéraire complet et échantillonnage', () => {
    const path = planPath(vec3(0, 1, 10), vec3(0, 1, -10), [], [rect]);
    expect(path.length).toBe(4);
    expect(pathLength([vec3(0, 0, 0), vec3(3, 4, 0)])).toBe(5);
    const line = [vec3(0, 0, 0), vec3(0, 0, -2), vec3(2, 0, -2)];
    expect(samplePath(line, 0.25).point).toEqual(vec3(0, 0, -1));
    expect(samplePath(line, 0.75).tangent).toEqual(vec3(1, 0, 0));
    expect(samplePath(line, 2).point).toEqual(vec3(2, 0, -2));
    expect(samplePath([vec3(1, 2, 3)], 0.5).point).toEqual(vec3(1, 2, 3));
    expect(samplePath([], 0.5).point).toEqual(vec3(0, 0, 0));
    expect(samplePath([vec3(0, 0, 0), vec3(0, 0, 0)], 0.5).point).toEqual(vec3(0, 0, 0));
  });

  it('regard pendant la marche', () => {
    const prev = vec3(-5, 2, 0);
    const next = vec3(5, 2, -10);
    const sample = { point: vec3(0, 1.6, -5), tangent: vec3(0, 0, -1) };
    expect(walkLook(prev, next, sample, 0, smoothstep)).toEqual(prev);
    expect(walkLook(prev, next, sample, 1, smoothstep)).toEqual(next);
    expect(walkLook(prev, next, sample, 0.4, smoothstep).z).toBeCloseTo(-10);
  });
});
