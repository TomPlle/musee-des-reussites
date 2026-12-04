import { describe, expect, it } from 'vitest';
import {
  buildBodyMesh,
  buildBodyWireframe,
  buildSurfacePatch,
  halfSectionTs,
  offsetPoint,
  projectParamPath,
  ringLayout,
  ringStations
} from '../../src/car/core/bodyMesh';
import { createBodySurface } from '../../src/car/core/bodySurface';

const surface = createBodySurface();
const mesh = buildBodyMesh(surface, { rings: 40 });

describe('échantillonnage', () => {
  it('demi-section de 0 à 10, strictement croissante', () => {
    const ts = halfSectionTs([1, 1, 1, 1, 1, 1, 1, 1, 1, 2]);
    expect(ts).toHaveLength(12);
    expect(ts[0]).toBe(0);
    expect(ts.at(-1)).toBe(10);
    for (let i = 1; i < ts.length; i++) expect(ts[i]).toBeGreaterThan(ts[i - 1]);
  });

  it('refuse un nombre de segments incorrect', () => {
    expect(() => halfSectionTs([1, 2])).toThrow();
  });

  it('stations de l’avant vers l’arrière', () => {
    const zs = ringStations(10, 2, -2);
    expect(zs[0]).toBe(2);
    expect(zs.at(-1)).toBeCloseTo(-2);
    for (let i = 1; i < zs.length; i++) expect(zs[i]).toBeLessThan(zs[i - 1]);
  });

  it('section complète sans doublon aux centres', () => {
    const layout = ringLayout([0, 5, 10]);
    expect(layout.map((l) => [l.t, l.side])).toEqual([
      [0, 1],
      [5, 1],
      [10, 1],
      [5, -1]
    ]);
  });
});

describe('buildBodyMesh', () => {
  it('a le bon nombre de sommets et des indices valides', () => {
    const vertexCount = mesh.positions.length / 3;
    expect(vertexCount).toBe(mesh.ringCount * mesh.ringSize + 2);
    expect(mesh.params.length).toBe(mesh.positions.length);
    expect(mesh.indices.length % 3).toBe(0);
    expect(Math.max(...mesh.indices)).toBeLessThan(vertexCount);
  });

  it('ne contient aucune valeur invalide', () => {
    expect(mesh.positions.every(Number.isFinite)).toBe(true);
  });

  it('est symétrique gauche / droite', () => {
    const xs: number[] = [];
    for (let i = 0; i < mesh.positions.length; i += 3) xs.push(mesh.positions[i]);
    const maxX = Math.max(...xs);
    const minX = Math.min(...xs);
    expect(maxX).toBeCloseTo(-minX, 5);
    expect(maxX).toBeGreaterThan(0.9);
  });

  it('respecte les dimensions hors-tout', () => {
    let maxY = 0;
    for (let i = 1; i < mesh.positions.length; i += 3) maxY = Math.max(maxY, mesh.positions[i]);
    expect(maxY).toBeGreaterThan(1.2);
    expect(maxY).toBeLessThan(1.35);
  });

  it('options par défaut : maillage dense', () => {
    expect(buildBodyMesh(surface).ringCount).toBe(150);
  });
});

describe('maillage quad et décors', () => {
  it('produit des segments complets', () => {
    const wire = buildBodyWireframe(mesh, 4, 2);
    expect(wire.length).toBeGreaterThan(0);
    expect(wire.length % 6).toBe(0);
  });

  it('décale les points le long de la normale', () => {
    const p = surface.point(0, 4.5, 1);
    const q = offsetPoint(surface, 0, 4.5, 1, 0.01);
    expect(Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)).toBeCloseTo(0.01, 4);
    expect(q.x).toBeGreaterThan(p.x);
  });

  it('projette un tracé paramétrique en le subdivisant', () => {
    const pts = projectParamPath(
      surface,
      [
        [0.5, 3],
        [-0.5, 3],
        [-0.5, 5]
      ],
      -1,
      0.004,
      4
    );
    expect(pts).toHaveLength(9);
    expect(pts.every((p) => p.x < 0)).toBe(true);
  });

  it('construit une pièce conforme avec UV', () => {
    const patch = buildSurfacePatch(
      surface,
      [
        [0.5, 3],
        [-0.5, 3],
        [0.5, 4],
        [-0.5, 4]
      ],
      1,
      [4, 2],
      0.005
    );
    expect(patch.positions.length / 3).toBe(15);
    expect(patch.uvs.length / 2).toBe(15);
    expect(patch.indices.length).toBe(4 * 2 * 6);
    expect(Math.max(...patch.uvs)).toBe(1);
    expect(Math.min(...patch.uvs)).toBe(0);
  });
});
