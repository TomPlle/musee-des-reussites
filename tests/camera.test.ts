import { describe, expect, it } from 'vitest';
import db from '../src/data/Base_de_donne.json';
import { buildTourPaths, openingPose, stopPose, walkPose, walkTimes, warpPose } from '../src/core/camera';
import { planMuseum, type MuseumPlan } from '../src/core/layout';
import { buildMuseum, type MuseumDb } from '../src/core/museumData';
import { portalArrival } from '../src/core/portalPose';

const plan = planMuseum(buildMuseum(db as MuseumDb));
const paths = buildTourPaths(plan);

describe('caméra de la visite', () => {
  it('un chemin par arrêt, qui relie les arrêts consécutifs', () => {
    expect(paths).toHaveLength(plan.stops.length);
    for (let i = 1; i < paths.length; i++) {
      expect(paths[i][0]).toEqual(plan.stops[i - 1].eye);
      expect(paths[i].at(-1)).toEqual(plan.stops[i].eye);
    }
    const times = walkTimes(paths);
    expect(times[0]).toBe(0);
    expect(times.slice(1).every((t) => t >= 2.6 && t <= 6)).toBe(true);
  });

  it('pose de marche : départ, arrivée, sans balancement à l’arrêt', () => {
    const [from, to] = [plan.stops[1], plan.stops[2]];
    expect(walkPose(paths[2], from, to, 0, 3).eye).toEqual(from.eye);
    const end = walkPose(paths[2], from, to, 1, 3);
    expect(end.eye.x).toBeCloseTo(to.eye.x);
    expect(end.eye.y).toBeCloseTo(to.eye.y);
    expect(end.look).toEqual(to.look);
    expect(walkPose(paths[2], from, to, 0.5, 3, false).eye.y).toBeCloseTo(from.eye.y);
    expect(stopPose(to).eye).toBe(to.eye);
  });

  it('ouverture de porte puis aspiration dans le portail', () => {
    const entrance = plan.stops[0];
    expect(openingPose(entrance, 0).eye).toEqual(entrance.eye);
    expect(openingPose(entrance, 2).eye.z).toBeCloseTo(entrance.eye.z - 2.5);
    const exit = plan.stops.at(-1)!;
    expect(warpPose(exit, plan, 0).eye).toEqual(exit.eye);
    expect(warpPose(exit, plan, 1).eye).toEqual(portalArrival(plan));
  });

  it('point d’arrivée de repli', () => {
    const noPortal: MuseumPlan = { ...plan, rooms: plan.rooms.map((r) => ({ ...r, exitPortal: null })) };
    expect(portalArrival(noPortal).z).toBeCloseTo(plan.rooms[3].zEnd + 1);
    expect(portalArrival({ ...plan, rooms: [] }).z).toBe(-1);
  });
});
