import { describe, expect, it } from 'vitest';
import db from '../src/data/Base_de_donne.json';
import { DOORWAY, EYE_HEIGHT, planMuseum, PEDESTAL, ROOM_WIDTH, roomIndexAt, roomItems } from '../src/core/layout';
import { buildMuseum, type MuseumDb } from '../src/core/museumData';
import { pathLength, planPath, segmentHitsRect } from '../src/core/path';

const rooms = buildMuseum(db as MuseumDb);
const plan = planMuseum(rooms);

describe('plan du musée', () => {
  it('salles contiguës le long de -Z, sans trou ni chevauchement', () => {
    expect(plan.rooms[0].zStart).toBe(0);
    for (let i = 1; i < plan.rooms.length; i++) expect(plan.rooms[i].zStart).toBe(plan.rooms[i - 1].zEnd);
    for (const r of plan.rooms) expect(r.zEnd).toBeLessThan(r.zStart);
    expect(plan.doorwayZs).toEqual(plan.rooms.map((r) => r.zStart));
  });

  it('les salles deviennent plus hautes (plus modernes) au fil de la visite', () => {
    const heights = plan.rooms.map((r) => r.height);
    expect([...heights].sort((a, b) => a - b)).toEqual(heights);
    expect(heights[0]).toBeGreaterThan(DOORWAY.height);
  });

  it('un tableau par œuvre, alternant les murs, à l’intérieur de sa salle', () => {
    plan.rooms.forEach((layout, i) => {
      expect(layout.paintings).toHaveLength(rooms[i].exhibits.length);
      layout.paintings.forEach((p, k) => {
        expect(Math.abs(p.center.x)).toBeCloseTo(ROOM_WIDTH / 2 - 0.08);
        expect(p.center.z).toBeLessThan(layout.zStart);
        expect(p.center.z).toBeGreaterThan(layout.zEnd);
        expect(p.normal.x).toBe(-p.side);
        expect(Math.abs(p.holoTarget.x)).toBeLessThan(Math.abs(p.center.x));
        if (k > 0) expect(p.side).toBe(-layout.paintings[k - 1].side);
      });
    });
  });

  it('salle Toyota : socle rectangulaire centré, voiture dans la longueur, avant vers le fond', () => {
    const toyota = plan.rooms[2].centerpiece!;
    expect(toyota.center.x).toBe(0);
    expect(toyota.yaw).toBeCloseTo(Math.PI);
    const fp = toyota.footprint;
    expect(fp.z1 - fp.z0).toBeCloseTo(PEDESTAL.length);
    expect(fp.x1 - fp.x0).toBeCloseTo(PEDESTAL.width);
    expect(PEDESTAL.length).toBeGreaterThan(PEDESTAL.width * 2);
    expect(plan.obstacles).toEqual([fp]);
    expect(roomItems(rooms[2]).map((i) => i.type)).toEqual(['painting', 'painting', 'centerpiece', 'painting', 'painting']);
  });

  it('visite : entrée, toutes les œuvres, la voiture puis le portail de sortie', () => {
    const kinds = plan.stops.map((s) => s.kind);
    expect(kinds[0]).toBe('entrance');
    expect(kinds.at(-1)).toBe('exit');
    expect(kinds.filter((k) => k === 'exhibit')).toHaveLength(rooms.reduce((n, r) => n + r.exhibits.length, 0));
    expect(kinds.filter((k) => k === 'centerpiece')).toHaveLength(1);
    for (let i = 2; i < plan.stops.length; i++) expect(plan.stops[i].eye.z).toBeLessThan(plan.stops[i - 1].eye.z);
    const last = plan.rooms[3];
    expect(last.exitPortal!.center.z).toBeLessThan(last.paintings.at(-1)!.center.z);
  });

  it('les arrêts restent dans les salles, à hauteur des yeux', () => {
    for (const stop of plan.stops.slice(1)) {
      expect(roomIndexAt(plan, stop.eye.z)).toBe(stop.roomIndex);
      expect(Math.abs(stop.eye.x)).toBeLessThan(ROOM_WIDTH / 2 - 1);
      expect(stop.eye.y).toBeGreaterThanOrEqual(EYE_HEIGHT);
    }
    expect(roomIndexAt(plan, 5)).toBe(-1);
  });

  it('aucun trajet de la visite ne traverse le socle ni un mur hors embrasure', () => {
    for (let i = 1; i < plan.stops.length; i++) {
      const path = planPath(plan.stops[i - 1].eye, plan.stops[i].eye, plan.doorwayZs, plan.obstacles);
      for (let k = 1; k < path.length; k++) {
        for (const r of plan.obstacles) expect(segmentHitsRect(path[k - 1], path[k], r)).toBe(false);
        for (const z of plan.doorwayZs) {
          const [a, b] = [path[k - 1], path[k]];
          if ((a.z - z) * (b.z - z) < 0) {
            const x = a.x + ((b.x - a.x) * (z - a.z)) / (b.z - a.z);
            expect(Math.abs(x)).toBeLessThan(DOORWAY.width / 2);
          }
        }
      }
      expect(pathLength(path)).toBeGreaterThan(0);
    }
  });
});
