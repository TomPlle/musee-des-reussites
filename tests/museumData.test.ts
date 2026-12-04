import { describe, expect, it } from 'vitest';
import db from '../src/data/Base_de_donne.json';
import {
  assetPath,
  buildMuseum,
  formatDate,
  PORTAL_EXHIBIT,
  ROOM_PERIODS,
  roomIndexForYear,
  toyotaCenterpiece,
  TOYOTA_ROOM_INDEX,
  type MuseumDb
} from '../src/core/museumData';

const museumDb = db as MuseumDb;
const rooms = buildMuseum(museumDb);

describe('base de données → salles', () => {
  it('quatre salles, une par décennie', () => {
    expect(rooms).toHaveLength(4);
    expect(rooms.map((r) => r.periodLabel)).toEqual(['2006 – 2016', '2017 – 2026', '2027 – 2036', '2037 – 2046']);
    expect(rooms.map((r) => r.name)).toEqual(['Salle 1', 'Salle 2', 'Salle 3', 'Salle 4']);
  });

  it('chaque invention est dans la salle de sa période, triée par date', () => {
    rooms.forEach((room, i) => {
      const [start, end] = ROOM_PERIODS[i];
      for (const e of room.exhibits) {
        expect(e.year).toBeGreaterThanOrEqual(start);
        expect(e.year).toBeLessThanOrEqual(end);
      }
      const years = room.exhibits.map((e) => e.year);
      expect([...years].sort((a, b) => a - b)).toEqual(years);
    });
  });

  it('les cartels viennent de la base (titre, inventeurs, entreprise)', () => {
    const iphone = rooms[0].exhibits[0];
    expect(iphone.title).toContain('iPhone');
    expect(iphone.credits).toContain('Steve Jobs');
    expect(iphone.credits).toContain('Apple');
    expect(iphone.dateLabel).toBe('9 janvier 2007');
    expect(iphone.beamColor).toBe('#FFFFFF');
  });

  it('la 3e salle accueille la Toyota et les jalons du pavillon Toyota', () => {
    expect(TOYOTA_ROOM_INDEX).toBe(2);
    const cp = rooms[2].centerpiece!;
    expect(cp.title).toContain('Toyota');
    expect(cp.milestones.map((m) => m.year)).toEqual([2014, 2021, 2030, 2042]);
    expect(rooms.filter((r) => r.centerpiece)).toHaveLength(1);
  });

  it('la dernière œuvre de la dernière salle est le portail de téléportation', () => {
    expect(rooms[3].exhibits.at(-1)).toBe(PORTAL_EXHIBIT);
    expect(rooms[3].exhibits.at(-1)!.kind).toBe('portal');
    expect(rooms.slice(0, 3).every((r) => r.exhibits.every((e) => e.kind === 'painting'))).toBe(true);
  });

  it('les inventions du pavillon Toyota ne sont pas dupliquées en tableaux', () => {
    const ids = rooms.flatMap((r) => r.exhibits.map((e) => e.id));
    expect(ids.some((id) => id.includes('toyota'))).toBe(false);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('range une invention mal classée dans la salle de sa décennie', () => {
    const moved: MuseumDb = {
      ...museumDb,
      rooms: museumDb.rooms.map((r) =>
        r.roomNumber === 1 ? { ...r, inventions: [...r.inventions, { ...museumDb.rooms[3].inventions[0], id: 'x_fusion_reseau_bis' }] } : r
      )
    };
    expect(buildMuseum(moved)[3].exhibits.some((e) => e.id === 'x_fusion_reseau_bis')).toBe(true);
  });

  it('signale une salle manquante', () => {
    expect(() => buildMuseum({ ...museumDb, rooms: museumDb.rooms.slice(0, 2) })).toThrow(/Salle 3/);
  });
});

describe('utilitaires de données', () => {
  it('années hors musée', () => {
    expect(roomIndexForYear(2006)).toBe(0);
    expect(roomIndexForYear(2026)).toBe(1);
    expect(roomIndexForYear(2046)).toBe(3);
    expect(roomIndexForYear(2050)).toBe(-1);
  });

  it('formate les dates en français', () => {
    expect(formatDate('2045-09-21')).toBe('21 septembre 2045');
    expect(formatDate('2045-13-01')).toBe('2045-13-01');
    expect(formatDate('bientôt')).toBe('bientôt');
  });

  it('chemins de modèles relatifs', () => {
    expect(assetPath('/models/a/b.glb')).toBe('models/a/b.glb');
    expect(assetPath('models/x.glb')).toBe('models/x.glb');
    expect(rooms[0].exhibits[0].modelUrl).toBe('/models/2006_2016/iphone_2007.glb');
    expect(PORTAL_EXHIBIT.modelUrl).toMatch(/\.glb$/);
  });

  it('pièce maîtresse sans pavillon Toyota', () => {
    const cp = toyotaCenterpiece({ ...museumDb, rooms: [] });
    expect(cp.milestones).toEqual([]);
    expect(cp.subtitle).toBe('Partenaire Toyota');
  });

  it('crédits partiels', () => {
    const lone: MuseumDb = {
      ...museumDb,
      rooms: museumDb.rooms.map((r) => ({ ...r, inventions: r.inventions.map((i) => ({ ...i, companyId: null, inventorIds: ['inconnu'] })) }))
    };
    expect(buildMuseum(lone)[0].exhibits[0].credits).toBe('');
  });
});
