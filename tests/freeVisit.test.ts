import { describe, expect, it } from 'vitest';
import db from '../src/data/Base_de_donne.json';
import { buildWalkArea, isWalkable, moveWithCollisions, PLAYER_RADIUS, streetObstacles } from '../src/core/collision';
import { lampPlacements } from '../src/core/streetLayout';
import { CLOSE_TRIGGER_Z, DOOR_CLOSE_TIME, DOOR_OPEN_TIME, doorOpenness, doorReducer, entrancePassable, exteriorVisible, initialDoors } from '../src/core/doors';
import { forwardOf, inputFromKeys, lookFrom, lookTarget, turn, walk, WALK_SPEED, type FreeState } from '../src/core/freeWalk';
import { DOORWAY, exhibitKeyOf, FACADE, planMuseum, ROOM_WIDTH } from '../src/core/layout';
import { buildMuseum, type MuseumDb } from '../src/core/museumData';
import { nearestTarget, promptFor, targetsFromPlan } from '../src/core/proximity';
import { nearestStopIndex, tourReducer, initialTour, FREE_START } from '../src/core/tour';
import { vec3 } from '../src/core/vec';
import { activateHolo, deactivateHolo, guidedHolo, initialHolo, isHoloActive, modeButtonLabel, toggleMode, TOYOTA_KEY } from '../src/core/visitMode';

const plan = planMuseum(buildMuseum(db as MuseumDb));
const area = buildWalkArea(plan, true);
const closed = buildWalkArea(plan, false);

describe('modes et hologrammes', () => {
  it('bascule guidée ↔ libre', () => {
    expect(toggleMode('guided')).toBe('free');
    expect(toggleMode('free')).toBe('guided');
    expect(modeButtonLabel('guided')).toMatch(/libre/);
    expect(modeButtonLabel('free')).toMatch(/guidée/);
  });

  it('un seul hologramme actif, la Toyota toujours projetée', () => {
    let s = activateHolo(initialHolo, '0:1');
    expect(isHoloActive(s, '0:1')).toBe(true);
    s = activateHolo(s, '1:2');
    expect(isHoloActive(s, '0:1')).toBe(false);
    expect(isHoloActive(s, '1:2')).toBe(true);
    expect(activateHolo(s, '1:2')).toBe(s);
    expect(activateHolo(s, TOYOTA_KEY)).toBe(s);
    expect(isHoloActive(initialHolo, TOYOTA_KEY)).toBe(true);
    expect(isHoloActive(deactivateHolo(s), TOYOTA_KEY)).toBe(true);
    expect(deactivateHolo(initialHolo)).toBe(initialHolo);
  });

  it('visite guidée : actif après la jauge, éteint en quittant l’œuvre', () => {
    expect(guidedHolo('0:0', 0.5).active).toBeNull();
    expect(guidedHolo('0:0', 1).active).toBe('0:0');
    expect(guidedHolo(null, 1).active).toBeNull();
  });
});

describe('collisions', () => {
  it('on circule dans les salles et par les embrasures, pas à travers les murs', () => {
    expect(isWalkable({ x: 0, z: -5 }, area)).toBe(true);
    expect(isWalkable({ x: ROOM_WIDTH / 2 - 0.1, z: -5 }, area)).toBe(false);
    const wallZ = plan.rooms[1].zStart;
    expect(isWalkable({ x: 0, z: wallZ }, area)).toBe(true);
    expect(isWalkable({ x: DOORWAY.width / 2 + 0.2, z: wallZ }, area)).toBe(false);
  });

  it('socle de la Toyota, colonnes et pylônes du portail sont des obstacles', () => {
    const car = plan.rooms[2].centerpiece!.center;
    expect(isWalkable({ x: 0, z: car.z }, area)).toBe(false);
    expect(isWalkable({ x: FACADE.columnXs[0], z: FACADE.columnZ }, area)).toBe(false);
    const portal = plan.rooms[3].exitPortal!.center;
    expect(isWalkable({ x: 2.7, z: portal.z }, area)).toBe(false);
  });

  it('porte d’entrée fermée : on reste dehors', () => {
    expect(isWalkable({ x: 0, z: 0 }, closed)).toBe(false);
    expect(isWalkable({ x: 0, z: 0 }, area)).toBe(true);
    expect(isWalkable({ x: 0, z: 8 }, closed)).toBe(true);
  });

  it('glisse le long des murs', () => {
    const x = ROOM_WIDTH / 2 - PLAYER_RADIUS - 0.05;
    const p = moveWithCollisions({ x, z: -5 }, 0.3, -0.2, area);
    expect(p.x).toBe(x);
    expect(p.z).toBeCloseTo(-5.2);
    const q = moveWithCollisions({ x: 0, z: -5 }, 0, 0.1, area);
    expect(q.z).toBeCloseTo(-4.9);
    const corner = { x, z: plan.rooms[0].zStart - PLAYER_RADIUS - 0.01 };
    expect(moveWithCollisions(corner, 0.3, 0.3, area)).toBe(corner);
    const slideX = moveWithCollisions({ x: 0, z: -PLAYER_RADIUS - 0.6 }, 0.2, 2, buildWalkArea(plan, false));
    expect(slideX.x).toBeCloseTo(0.2);
  });
});

describe('déplacement libre (ZQSD)', () => {
  const start: FreeState = { x: 0, z: -5, yaw: 0, pitch: 0 };

  it('codes physiques : ZQSD (AZERTY) = WASD (QWERTY), flèches', () => {
    expect(inputFromKeys(new Set(['KeyW']))).toEqual({ forward: 1, strafe: 0 });
    expect(inputFromKeys(new Set(['KeyA', 'ArrowDown']))).toEqual({ forward: -1, strafe: -1 });
    expect(inputFromKeys(new Set(['KeyD', 'ArrowUp']))).toEqual({ forward: 1, strafe: 1 });
    expect(inputFromKeys(new Set())).toEqual({ forward: 0, strafe: 0 });
  });

  it('avance vers -Z, se décale à droite, vitesse constante en diagonale', () => {
    expect(walk(start, { forward: 1, strafe: 0 }, 1, area).z).toBeCloseTo(-5 - WALK_SPEED);
    expect(walk(start, { forward: 0, strafe: 1 }, 1, area).x).toBeCloseTo(WALK_SPEED);
    const diag = walk(start, { forward: 1, strafe: 1 }, 0.5, area);
    expect(Math.hypot(diag.x, diag.z + 5)).toBeCloseTo(WALK_SPEED * 0.5);
    expect(walk(start, { forward: 0, strafe: 0 }, 1, area)).toBe(start);
  });

  it('souris : lacet libre, tangage borné ; regard cohérent', () => {
    const s = turn(start, 100, -10000);
    expect(s.yaw).toBeLessThan(0);
    expect(s.pitch).toBeCloseTo(1.2);
    expect(forwardOf(0).z).toBe(-1);
    const look = lookTarget(start, 1.65);
    expect(look.x).toBeCloseTo(0);
    expect(look.z).toBeCloseTo(-6);
    const back = lookFrom(vec3(0, 1.65, 0), vec3(3, 1.65, -3));
    expect(lookTarget({ x: 0, z: 0, ...back }, 1.65).x).toBeCloseTo(Math.SQRT1_2);
  });
});

describe('proximité (touche E)', () => {
  const targets = targetsFromPlan(plan);

  it('une cible par tableau, plus la porte et le portail', () => {
    expect(targets.filter((t) => t.kind === 'exhibit')).toHaveLength(plan.rooms.reduce((n, r) => n + r.paintings.length, 0));
    expect(targets.some((t) => t.kind === 'portal')).toBe(true);
    expect(targets[0].kind).toBe('door');
  });

  it('cible devant soi, à portée', () => {
    const p = plan.rooms[0].paintings[0];
    const x = p.holoTarget.x - p.side * 1.5;
    const facing = p.side < 0 ? Math.PI / 2 : -Math.PI / 2;
    expect(nearestTarget(x, p.center.z, facing, targets)?.key).toBe(exhibitKeyOf(0, 0));
    expect(nearestTarget(x, p.center.z, facing + Math.PI, targets)).toBeNull();
    expect(nearestTarget(0, -400, 0, targets)).toBeNull();
    expect(nearestTarget(p.holoTarget.x, p.center.z, 0, targets)?.key).toBe(exhibitKeyOf(0, 0));
  });

  it('invites contextuelles', () => {
    expect(promptFor(targets[0], false)).toMatch(/E/);
    expect(promptFor(targets[0], true)).toBeNull();
    expect(promptFor(targets[1], false)).toMatch(/hologramme/);
    expect(promptFor(targets.find((t) => t.kind === 'portal')!, false)).toMatch(/portail/);
  });
});

describe('portes monumentales', () => {
  it('s’ouvrent, puis se referment derrière le visiteur et libèrent l’extérieur', () => {
    let s = doorReducer(initialDoors, { type: 'open', now: 1 });
    expect(s.phase).toBe('opening');
    expect(doorReducer(s, { type: 'open', now: 1.5 })).toBe(s);
    expect(doorOpenness(s, 1 + DOOR_OPEN_TIME / 2)).toBeCloseTo(0.5);
    expect(entrancePassable(s)).toBe(true);
    s = doorReducer(s, { type: 'tick', now: 1 + DOOR_OPEN_TIME, visitorZ: 10 });
    expect(s.phase).toBe('open');
    expect(doorOpenness(s, 99)).toBe(1);
    expect(doorReducer(s, { type: 'tick', now: 9, visitorZ: 0 })).toBe(s);
    s = doorReducer(s, { type: 'tick', now: 10, visitorZ: CLOSE_TRIGGER_Z - 0.1 });
    expect(s.phase).toBe('closing');
    expect(doorOpenness(s, 10 + DOOR_CLOSE_TIME / 2)).toBeCloseTo(0.5);
    expect(exteriorVisible(s)).toBe(true);
    s = doorReducer(s, { type: 'tick', now: 10 + DOOR_CLOSE_TIME, visitorZ: -20 });
    expect(s.phase).toBe('sealed');
    expect(exteriorVisible(s)).toBe(false);
    expect(doorOpenness(s, 50)).toBe(0);
    expect(entrancePassable(s)).toBe(false);
    expect(doorOpenness(initialDoors, 3)).toBe(0);
  });
});

describe('reprise de la visite guidée', () => {
  it('repart vers l’arrêt le plus proche', () => {
    const s = tourReducer(initialTour(0), { type: 'resume', now: 2, index: 5 }, { stopCount: plan.stops.length, walkTime: () => 3 });
    expect(s).toMatchObject({ phase: 'walking', index: 5, from: FREE_START, doorOpen: true });
    const clampIdx = tourReducer(initialTour(0), { type: 'resume', now: 2, index: 99 }, { stopCount: 4, walkTime: () => 3 });
    expect(clampIdx.index).toBe(3);
    expect(tourReducer(initialTour(0), { type: 'resume', now: 0, index: 0 }, { stopCount: 4, walkTime: () => 3 }).doorOpen).toBe(false);
    const stop = plan.stops[7];
    expect(nearestStopIndex(plan.stops, stop.eye.x, stop.eye.z, false)).toBe(7);
    expect(nearestStopIndex(plan.stops, 0, 10, true)).toBe(0);
  });
});

describe('visite libre : finitions', () => {
  it('pas d’invite pour l’hologramme déjà projeté', () => {
    const t = { key: '0:1', kind: 'exhibit' as const, x: 0, z: 0 };
    expect(promptFor(t, true, '0:1')).toBeNull();
    expect(promptFor(t, true, '0:2')).toContain('Appuyer sur E');
  });

  it('le mobilier urbain bloque le passage', () => {
    const area = buildWalkArea(planMuseum(buildMuseum(db as MuseumDb)), false);
    const lamp = lampPlacements()[2];
    expect(isWalkable({ x: lamp.x, z: lamp.z }, area)).toBe(false);
    expect(isWalkable({ x: 0, z: 12 }, area)).toBe(true);
    expect(streetObstacles().length).toBeGreaterThan(10);
  });
});
