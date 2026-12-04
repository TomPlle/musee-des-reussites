import { describe, expect, it } from 'vitest';
import db from '../src/data/Base_de_donne.json';
import { planMuseum } from '../src/core/layout';
import { buildMuseum, type MuseumDb } from '../src/core/museumData';
import {
  buttonLabel,
  captionFor,
  counterLabel,
  DOOR_OPEN_DURATION,
  doorAngle,
  dwellProgress,
  emergenceVisual,
  flicker,
  hintFor,
  headBob,
  HOLOGRAM_DELAY,
  initialTour,
  pulse,
  stepEmergence,
  tourReducer,
  walkDuration,
  walkProgress,
  WARP_DURATION,
  type TourContext
} from '../src/core/tour';

const rooms = buildMuseum(db as MuseumDb);
const plan = planMuseum(rooms);
const ctx: TourContext = { stopCount: 4, walkTime: () => 3 };

describe('visite guidée', () => {
  it('reprend le délai de 1,5 s de la salle n°1', () => {
    expect(HOLOGRAM_DELAY).toBe(1.5);
    const s = initialTour(10);
    expect(dwellProgress(s, 10.75)).toBeCloseTo(0.5);
    expect(dwellProgress(s, 20)).toBe(1);
    expect(dwellProgress({ ...s, phase: 'walking' }, 20)).toBe(0);
  });

  it('ouvre la porte avant d’entrer, puis marche jusqu’à la première œuvre', () => {
    let s = tourReducer(initialTour(0), { type: 'next', now: 1 }, ctx);
    expect(s.phase).toBe('opening');
    expect(tourReducer(s, { type: 'next', now: 1.5 }, ctx)).toBe(s);
    expect(tourReducer(s, { type: 'tick', now: 2 }, ctx)).toBe(s);
    s = tourReducer(s, { type: 'tick', now: 1 + DOOR_OPEN_DURATION }, ctx);
    expect(s).toMatchObject({ phase: 'walking', index: 1, from: 0, doorOpen: true });
    s = tourReducer(s, { type: 'tick', now: 10 }, ctx);
    expect(s).toMatchObject({ phase: 'viewing', index: 1, since: 10 });
  });

  it('avance d’arrêt en arrêt puis traverse le portail', () => {
    let s = { ...initialTour(0), doorOpen: true, index: 3 };
    s = tourReducer({ ...s, index: 0 }, { type: 'next', now: 0 }, ctx);
    expect(s).toMatchObject({ phase: 'walking', index: 1 });
    s = tourReducer({ ...initialTour(0), index: 3, doorOpen: true }, { type: 'next', now: 5 }, ctx);
    expect(s.phase).toBe('warping');
    expect(tourReducer(s, { type: 'tick', now: 5.01 + WARP_DURATION }, ctx).phase).toBe('finished');
    expect(tourReducer(s, { type: 'tick', now: 6 }, ctx).phase).toBe('warping');
  });

  it('durées et progression de marche', () => {
    expect(walkDuration(1)).toBe(2.6);
    expect(walkDuration(12)).toBe(5);
    expect(walkDuration(100)).toBe(6);
    const s = { ...initialTour(0), phase: 'walking' as const };
    expect(walkProgress(s, 1.5, 3)).toBe(0.5);
    expect(walkProgress(initialTour(0), 1, 3)).toBe(1);
  });
});

describe('sortie des hologrammes', () => {
  it('monte en 2,2 s, redescend en 0,6 s', () => {
    expect(stepEmergence(0, true, 1.1)).toBeCloseTo(0.5);
    expect(stepEmergence(1, false, 0.3)).toBeCloseTo(0.5);
    expect(stepEmergence(0.9, true, 1)).toBe(1);
    expect(stepEmergence(0.1, false, 1)).toBe(0);
  });

  it('le tableau s’assombrit à 40 % quand l’hologramme est sorti', () => {
    const out = emergenceVisual(1, 0, 0);
    expect(out.paintingDim).toBeCloseTo(0.4);
    expect(out.scale).toBeCloseTo(1);
    expect(emergenceVisual(0, 0, 0).opacity).toBe(0);
    for (let t = 0; t < 5; t += 0.37) {
      expect(flicker(t, 3)).toBeGreaterThanOrEqual(0.72);
      expect(flicker(t, 3)).toBeLessThanOrEqual(1);
    }
  });

  it('onde de choc et portes', () => {
    expect(pulse(-1).opacity).toBe(0);
    expect(pulse(0).opacity).toBe(1);
    expect(pulse(1.2).opacity).toBe(0);
    expect(pulse(0.6).radius).toBeCloseTo(1);
    expect(doorAngle(0)).toBe(0);
    expect(doorAngle(1)).toBeCloseTo((105 * Math.PI) / 180);
    expect(headBob(0, 4)).toBe(0);
    expect(Math.abs(headBob(0.37, 4))).toBeLessThanOrEqual(0.028);
  });
});

describe('textes du HUD', () => {
  it('compteur par salle', () => {
    const labels = plan.stops.map((s) => counterLabel(s, rooms));
    expect(labels[0]).toBe('ENTRÉE');
    expect(labels[1]).toBe('01 / 04');
    expect(labels).toContain('TOYOTA');
    expect(labels).toContain('05 / 05');
    expect(labels.at(-1)).toBe('SORTIE');
  });

  it('bouton principal', () => {
    const labels = plan.stops.map((_, i) => buttonLabel(plan, i));
    expect(labels[0]).toMatch(/Entrer/);
    expect(labels[1]).toBe('Œuvre suivante ▸');
    expect(labels[4]).toBe('Salle suivante ▸');
    expect(labels.at(-2)).toBe('Vers le portail ▸');
    expect(labels.at(-1)).toMatch(/Traverser/);
  });

  it('consignes', () => {
    expect(hintFor('exhibit')).toMatch(/hologramme/);
    expect(hintFor('centerpiece')).toMatch(/voiture/);
    expect(hintFor('entrance')).toBeNull();
    expect(hintFor('exit')).toBeNull();
  });

  it('cartels', () => {
    const captions = plan.stops.map((s) => captionFor(s, rooms, 'Musée'));
    expect(captions[0].title).toBe('Musée');
    expect(captions[1].title).toBe(rooms[0].exhibits[0].title);
    expect(captions[1].credits).toContain('Apple');
    const toyota = captions[plan.stops.findIndex((s) => s.kind === 'centerpiece')];
    expect(toyota.title).toContain('Toyota');
    expect(toyota.credits).toContain('2014');
    expect(captions.at(-1)!.title).toBe('Portail de retour');
    expect(captions.at(-2)!.title).toBe('Le portail de téléportation');
  });
});
