import { describe, expect, it } from 'vitest';
import db from '../src/data/Base_de_donne.json';
import { doorReducer, exteriorVisible, initialDoors } from '../src/core/doors';
import { EYE_HEIGHT, planMuseum } from '../src/core/layout';
import { buildMuseum, type MuseumDb } from '../src/core/museumData';
import {
  firstStopOfRoom,
  followPose,
  menuTree,
  navigationUnlocked,
  previousStop,
  ROOM_ENTRY_DEPTH,
  roomEntryPose,
  SNAP_DISTANCE,
  teleportTour,
  visibleRooms
} from '../src/core/navigation';
import { initialTour } from '../src/core/tour';
import { vec3 } from '../src/core/vec';

const rooms = buildMuseum(db as MuseumDb);
const plan = planMuseum(rooms);

describe('menu Échap', () => {
  const tree = menuTree(rooms, plan);

  it('liste chaque salle avec sa période', () => {
    expect(tree).toHaveLength(rooms.length);
    expect(tree[0].label).toBe(`Salle 1 (${rooms[0].periodLabel})`);
    expect(tree[0].label).toMatch(/^Salle 1 \(2006 – 2016\)$/);
  });

  it('couvre tous les arrêts sauf l’entrée, chacun une seule fois', () => {
    const indices = tree.flatMap((r) => r.entries.map((e) => e.stopIndex));
    expect(indices).toEqual(plan.stops.map((_, i) => i).slice(1));
  });

  it('nomme les œuvres, la Toyota et le portail', () => {
    const labels = tree.flatMap((r) => r.entries.map((e) => e.label));
    expect(labels).toContain(rooms[0].exhibits[0].title);
    const toyota = plan.stops.findIndex((s) => s.kind === 'centerpiece');
    expect(tree[plan.stops[toyota].roomIndex].entries.find((e) => e.stopIndex === toyota)?.label).toBe(rooms[plan.stops[toyota].roomIndex].centerpiece?.title);
    expect(labels.at(-1)).toBe('Portail de retour');
  });

  it('se rabat sur un libellé générique sans fiche de pièce maîtresse', () => {
    const r = rooms.map((room) => ({ ...room, centerpiece: null }));
    const toyota = plan.stops.findIndex((s) => s.kind === 'centerpiece');
    const room = menuTree(r, plan)[plan.stops[toyota].roomIndex];
    expect(room.entries.find((e) => e.stopIndex === toyota)?.label).toBe('Pièce maîtresse');
  });
});

describe('téléportation', () => {
  it('arrive juste après le seuil de la salle, regard dans l’axe', () => {
    const pose = roomEntryPose(plan, 2);
    expect(pose.eye).toEqual(vec3(0, EYE_HEIGHT, plan.rooms[2].zStart - ROOM_ENTRY_DEPTH));
    expect(pose.look.z).toBeLessThan(pose.eye.z);
  });

  it('mène au premier arrêt de la salle', () => {
    rooms.forEach((_, r) => {
      const i = firstStopOfRoom(plan, r);
      expect(plan.stops[i].roomIndex).toBe(r);
      expect(plan.stops[i - 1].roomIndex).toBe(r - 1);
    });
  });

  it('place la visite à l’arrêt, portes franchies', () => {
    expect(teleportTour(5, 12)).toEqual({ index: 5, phase: 'viewing', since: 12, from: 5, doorOpen: true });
  });

  it('scelle les portes derrière le visiteur téléporté', () => {
    const sealed = doorReducer(initialDoors, { type: 'seal', now: 3 });
    expect(sealed).toEqual({ phase: 'sealed', since: 3 });
    expect(exteriorVisible(sealed)).toBe(false);
    expect(doorReducer(sealed, { type: 'seal', now: 9 })).toBe(sealed);
  });
});

describe('déblocage du menu et de la visite libre', () => {
  it('attend l’arrivée devant l’iPhone, puis reste acquis', () => {
    expect(plan.stops[1].exhibitIndex).toBe(0);
    expect(rooms[0].exhibits[0].id).toContain('iphone');
    expect(navigationUnlocked(initialTour(), false)).toBe(false);
    expect(navigationUnlocked({ ...teleportTour(1, 0), phase: 'walking' }, false)).toBe(false);
    expect(navigationUnlocked(teleportTour(1, 0), false)).toBe(true);
    expect(navigationUnlocked(initialTour(), true)).toBe(true);
  });
});

describe('œuvre précédente', () => {
  it('recule d’un arrêt à l’arrêt, jamais vers l’entrée', () => {
    expect(previousStop(teleportTour(4, 0))).toBe(3);
    expect(previousStop(teleportTour(1, 0))).toBeNull();
    expect(previousStop(initialTour())).toBeNull();
    expect(previousStop({ ...teleportTour(4, 0), phase: 'walking' })).toBeNull();
  });
});

describe('salles rendues', () => {
  it('garde la salle courante et ses voisines', () => {
    expect(visibleRooms(0, 4)).toEqual([true, true, false, false]);
    expect(visibleRooms(2, 4)).toEqual([false, true, true, true]);
    expect(visibleRooms(3, 4)).toEqual([false, false, true, true]);
  });

  it('dehors, seule la première salle compte', () => {
    expect(visibleRooms(-1, 4)).toEqual([true, true, false, false]);
  });
});

describe('lissage de la caméra', () => {
  const a = { eye: vec3(0, 1.6, 0), look: vec3(0, 1.6, -5) };
  const b = { eye: vec3(1, 1.6, 0), look: vec3(1, 1.6, -5) };

  it('reprend la cible sans pose précédente', () => {
    expect(followPose(null, b, 0.016, 10)).toBe(b);
  });

  it('glisse vers la cible, plus vite avec un pas plus long', () => {
    const slow = followPose(a, b, 0.01, 10);
    const fast = followPose(a, b, 0.05, 10);
    expect(slow.eye.x).toBeGreaterThan(0);
    expect(fast.eye.x).toBeGreaterThan(slow.eye.x);
    expect(fast.eye.x).toBeLessThan(1);
    expect(fast.look.x).toBeCloseTo(fast.eye.x);
  });

  it('saute directement après une téléportation', () => {
    const far = { eye: vec3(0, 1.6, -(SNAP_DISTANCE + 1)), look: vec3(0, 1.6, -20) };
    expect(followPose(a, far, 0.016, 10)).toBe(far);
  });
});
