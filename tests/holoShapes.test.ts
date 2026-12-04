import { describe, expect, it } from 'vitest';
import db from '../src/data/Base_de_donne.json';
import {
  arc,
  bounds,
  boxEdges,
  ellipsePoints,
  normalizeShape,
  place,
  polyline,
  projectSegments,
  ring,
  type Segments
} from '../src/core/holoPrimitives';
import { buildHoloShape, buildHoloShapeOfKind, HOLO_KINDS, holoKindFor } from '../src/core/holoShapes';

describe('primitives filaires', () => {
  it('segments par paires de points', () => {
    const out: Segments = [];
    polyline(out, [[0, 0, 0], [1, 0, 0], [1, 1, 0]], true);
    expect(out).toHaveLength(3 * 6);
    polyline(out, [[0, 0, 0], [1, 0, 0]], true);
    expect(out).toHaveLength(4 * 6);
  });

  it('cercles complets et arcs ouverts', () => {
    expect(ellipsePoints([0, 0, 0], 1, 1, 8)).toHaveLength(8);
    expect(ellipsePoints([0, 0, 0], 1, 1, 8, 'y', 0, Math.PI)).toHaveLength(9);
    const xRing = ellipsePoints([0, 0, 0], 1, 2, 4, 'x');
    expect(xRing[0][0]).toBe(0);
    expect(xRing[1][1]).toBeCloseTo(2);
    const out: Segments = [];
    ring(out, [0, 0, 0], 1, 10);
    arc(out, [0, 0, 0], 1, 0, 1, 5);
    expect(out).toHaveLength((10 + 5) * 6);
  });

  it('pavé : 12 arêtes', () => {
    const out: Segments = [];
    boxEdges(out, [0, 0, 0], 2, 2, 2);
    expect(out).toHaveLength(12 * 6);
    expect(bounds(out)).toEqual({ min: [-1, -1, -1], max: [1, 1, 1] });
  });

  it('placement : échelle, rotation et translation', () => {
    const out: Segments = [];
    place(out, [1, 0, 0], { position: [0, 0, 5], rotation: [0, 0, Math.PI / 2], scale: 2 });
    expect(out[0]).toBeCloseTo(0);
    expect(out[1]).toBeCloseTo(2);
    expect(out[2]).toBeCloseTo(5);
    const same: Segments = [];
    place(same, [1, 2, 3], {});
    expect(same).toEqual([1, 2, 3]);
  });

  it('normalisation centrée et projection 2D', () => {
    const n = normalizeShape([0, 0, 0, 4, 2, 0], 2);
    expect(bounds(n)).toEqual({ min: [-1, -0.5, 0], max: [1, 0.5, 0] });
    expect(normalizeShape([], 1)).toEqual([]);
    expect(normalizeShape([1, 1, 1, 1, 1, 1], 1)).toEqual([0, 0, 0, 0, 0, 0]);
    const p = projectSegments([0, 0, 1], Math.PI / 2, 0);
    expect(p[0]).toBeCloseTo(1);
    expect(p).toHaveLength(2);
  });
});

describe('mini-hologrammes', () => {
  const inventions = (db as { rooms: { inventions: { id: string }[] }[] }).rooms.flatMap((r) => r.inventions);

  it('chaque invention de la base a une forme dédiée (hors pavillon Toyota)', () => {
    const kinds = inventions.filter((i) => !i.id.includes('toyota')).map((i) => holoKindFor(i.id));
    expect(kinds).not.toContain('crystal');
    expect(new Set(kinds).size).toBe(kinds.length);
    expect(holoKindFor('oeuvre_2046_portail')).toBe('portal');
    expect(holoKindFor('inconnu')).toBe('crystal');
  });

  it.each(HOLO_KINDS)('%s : segments valides, centrés, taille bornée', (kind) => {
    const seg = buildHoloShapeOfKind(kind, 1.2);
    expect(seg.length).toBeGreaterThan(30);
    expect(seg.length % 6).toBe(0);
    expect(seg.every(Number.isFinite)).toBe(true);
    const { min, max } = bounds(seg);
    const extent = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
    expect(extent).toBeCloseTo(1.2, 5);
    for (let k = 0; k < 3; k++) expect(min[k] + max[k]).toBeCloseTo(0, 5);
  });

  it('déterministe par identifiant', () => {
    expect(buildHoloShape('inv_2042_mineralisation_carbone')).toEqual(buildHoloShape('inv_2042_mineralisation_carbone'));
    expect(buildHoloShape('inv_2045_memoire_restauree', 0.5).length).toBeGreaterThan(0);
  });
});
