/** Modèle du musée construit à partir de la base JSON fournie (aucune donnée en dur hors portail). */

export interface DbCompany {
  readonly id: string;
  readonly name: string;
  readonly country: string;
}

export interface DbInventor {
  readonly id: string;
  readonly fullName: string;
  readonly role: string;
}

export interface DbInvention {
  readonly id: string;
  readonly date: string;
  readonly year: number;
  readonly title: string;
  readonly category: string;
  readonly summary: string;
  readonly inventorIds: readonly string[];
  readonly companyId: string | null;
  readonly hologramDisplay: { readonly wallCanvasId: string; readonly model3DUrl: string; readonly projectionBeamColor: string };
}

export interface DbRoom {
  readonly roomId: string;
  readonly roomNumber: number;
  readonly name: string;
  readonly period: { readonly startYear: number; readonly endYear: number };
  readonly theme: { readonly architectureStyle: string; readonly hologramColor: string };
  readonly inventions: readonly DbInvention[];
}

export interface MuseumDb {
  readonly museum: { readonly title: string; readonly partner: string };
  readonly companies: readonly DbCompany[];
  readonly inventors: readonly DbInventor[];
  readonly rooms: readonly DbRoom[];
}

export type ExhibitKind = 'painting' | 'portal';

export interface Exhibit {
  readonly id: string;
  readonly kind: ExhibitKind;
  readonly year: number;
  readonly dateLabel: string;
  readonly title: string;
  readonly category: string;
  readonly summary: string;
  readonly credits: string;
  readonly beamColor: string;
  /** Modèle 3D (glTF binaire Draco), chemin relatif à la racine publique. */
  readonly modelUrl: string;
}

export interface Milestone {
  readonly year: number;
  readonly title: string;
}

export interface Centerpiece {
  readonly title: string;
  readonly subtitle: string;
  readonly summary: string;
  readonly milestones: readonly Milestone[];
}

export interface RoomModel {
  readonly id: string;
  readonly index: number;
  readonly name: string;
  readonly periodLabel: string;
  readonly architecture: string;
  readonly holoColor: string;
  readonly exhibits: readonly Exhibit[];
  readonly centerpiece: Centerpiece | null;
}

/** Découpage chronologique imposé : une salle par décennie. */
export const ROOM_PERIODS: readonly (readonly [number, number])[] = [
  [2006, 2016],
  [2017, 2026],
  [2027, 2036],
  [2037, 2046]
];

/** Index (0-3) de la salle dont la période contient l'année, -1 sinon. */
export function roomIndexForYear(year: number): number {
  return ROOM_PERIODS.findIndex(([start, end]) => year >= start && year <= end);
}

/** Salle dont l'œuvre principale est la Toyota AE2500 GTV (3e salle). */
export const TOYOTA_ROOM_INDEX = 2;
const TOYOTA_PAVILION_ID = 'salle_toyota';

/** Dernière œuvre de la dernière salle : le portail de téléportation. */
export const PORTAL_EXHIBIT: Exhibit = Object.freeze({
  id: 'oeuvre_2046_portail',
  kind: 'portal',
  year: 2046,
  dateLabel: '3 décembre 2046',
  title: 'Le portail de téléportation',
  category: 'Voyage temporel',
  summary:
    "Dernière œuvre du musée : l'anneau de transfert qui a permis à l'archiviste #402 de remonter le temps jusqu'en 2026. Son portique de sortie, au fond de la salle, ramène chaque visiteur au tout début de l'expérience.",
  credits: 'Archiviste #402 · Chronos-OS',
  beamColor: '#38BDF8',
  modelUrl: '/models/2037_2046/teleport_portal.glb'
});

/** « /models/a.glb » → « models/a.glb » : chemins relatifs, compatibles avec un déploiement en sous-dossier. */
export function assetPath(url: string): string {
  return url.replace(/^\/+/, '');
}

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** « 2007-01-09 » → « 9 janvier 2007 » (repli sur la chaîne d'origine si invalide). */
export function formatDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const month = MONTHS[Number(match[2]) - 1];
  return month ? `${Number(match[3])} ${month} ${match[1]}` : iso;
}

/** « Salle 1 : 2006 – 2016 » → « Salle 1 » ; repli sur le numéro. */
function shortRoomName(room: DbRoom): string {
  return room.name.split(':')[0]?.trim() || `Salle ${room.roomNumber}`;
}

function creditsFor(invention: DbInvention, db: MuseumDb): string {
  const names = invention.inventorIds
    .map((id) => db.inventors.find((p) => p.id === id)?.fullName)
    .filter((n): n is string => Boolean(n));
  const company = db.companies.find((c) => c.id === invention.companyId)?.name;
  return [names.join(', '), company].filter(Boolean).join(' · ');
}

export function toExhibit(invention: DbInvention, db: MuseumDb): Exhibit {
  return {
    id: invention.id,
    kind: 'painting',
    year: invention.year,
    dateLabel: formatDate(invention.date),
    title: invention.title,
    category: invention.category,
    summary: invention.summary,
    credits: creditsFor(invention, db),
    beamColor: invention.hologramDisplay.projectionBeamColor,
    modelUrl: invention.hologramDisplay.model3DUrl
  };
}

const byDate = (a: DbInvention, b: DbInvention): number => a.date.localeCompare(b.date);

/** Pièce maîtresse de la salle Toyota, nourrie par le pavillon Toyota de la base. */
export function toyotaCenterpiece(db: MuseumDb): Centerpiece {
  const pavilion = db.rooms.find((r) => r.roomId === TOYOTA_PAVILION_ID);
  const inventions = [...(pavilion?.inventions ?? [])].sort(byDate);
  return {
    title: 'Toyota AE2500 GTV',
    subtitle: pavilion?.name ?? `Partenaire ${db.museum.partner}`,
    summary: `Hologramme procédural sur socle rectangulaire. ${pavilion?.theme.architectureStyle ?? ''}`.trim(),
    milestones: inventions.map((i) => ({ year: i.year, title: i.title }))
  };
}

function roomFromDb(room: DbRoom, index: number, inventions: readonly DbInvention[], db: MuseumDb): RoomModel {
  const [start, end] = ROOM_PERIODS[index];
  const exhibits = [...inventions].sort(byDate).map((i) => toExhibit(i, db));
  const isLast = index === ROOM_PERIODS.length - 1;
  return {
    id: room.roomId,
    index,
    name: shortRoomName(room),
    periodLabel: `${start} – ${end}`,
    architecture: room.theme.architectureStyle,
    holoColor: room.theme.hologramColor,
    exhibits: isLast ? [...exhibits, PORTAL_EXHIBIT] : exhibits,
    centerpiece: index === TOYOTA_ROOM_INDEX ? toyotaCenterpiece(db) : null
  };
}

/**
 * Construit les 4 salles : chaque invention (hors pavillon Toyota, réservé à la voiture)
 * est rangée dans la salle de sa décennie, quelle que soit la salle où la base l'a classée.
 */
export function buildMuseum(db: MuseumDb): RoomModel[] {
  const decadeRooms = db.rooms.filter((r) => r.roomId !== TOYOTA_PAVILION_ID).sort((a, b) => a.roomNumber - b.roomNumber);
  const pool = decadeRooms.flatMap((r) => r.inventions);
  return ROOM_PERIODS.map((_, index) => {
    const room = decadeRooms[index];
    if (!room) throw new Error(`Salle ${index + 1} absente de la base de données`);
    return roomFromDb(room, index, pool.filter((i) => roomIndexForYear(i.year) === index), db);
  });
}
