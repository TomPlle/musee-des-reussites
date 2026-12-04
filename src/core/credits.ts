/** Générique de l'équipe, défilant en perspective après la traversée du portail de fin (retour 2026 → 2046). */

/** Numéro officiel de l'équipe Nuit de l'Info. */
export const TEAM_NUMBER = '4';

export interface Credits {
  readonly event: string;
  readonly team: string;
  readonly school: string;
  readonly campus: string;
  readonly mmi2: readonly string[];
  readonly mmi1: readonly string[];
}

export const CREDITS: Credits = Object.freeze({
  event: "Nuit de l'Info 2026",
  team: TEAM_NUMBER,
  school: 'IUT de Marne-la-Vallée',
  campus: 'Site de Meaux',
  mmi2: ['Tom Pelloile', 'Jérémy Joffin', 'Sarah Thierry', 'Maé Nony', 'Mathias Bara'],
  mmi1: ['Hugo Poupart-Millet', 'Jade Da Costa Moura']
});

/** Mentions légales, en fin de générique. */
export const LEGAL_NOTICE: readonly string[] = Object.freeze([
  "Éditeur : équipe n° " + TEAM_NUMBER + " de la Nuit de l'Info 2026, étudiants MMI de l'IUT de Marne-la-Vallée, site de Meaux. Projet étudiant non commercial, réalisé dans le cadre du concours.",
  'Hébergement : GitHub Pages, GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.',
  "Données personnelles : le site ne collecte ni ne conserve aucune donnée et ne dépose aucun cookie. Les champs de connexion de l'introduction sont fictifs : rien n'y est enregistré. L'hébergeur peut tenir des journaux techniques (adresse IP) nécessaires au service.",
  "Propriété intellectuelle : textes, code et modèles 3D sont l'œuvre de l'équipe. Textures et éclairage d'ambiance : Poly Haven, licence CC0.",
  'Les marques et noms cités (Apple, iPhone, OpenAI, SpaceX, Toyota…) appartiennent à leurs propriétaires ; ils sont mentionnés à titre informatif, sans lien ni partenariat avec eux. Les inventions présentées de 2027 à 2046 sont imaginaires.'
]);

export type CrawlKind = 'kicker' | 'title' | 'heading' | 'paragraph' | 'name' | 'legal';

export interface CrawlBlock {
  readonly kind: CrawlKind;
  readonly text: string;
}

/** Blocs du générique, dans l'ordre d'apparition. */
export function crawlBlocks(c: Credits = CREDITS): CrawlBlock[] {
  return [
    { kind: 'kicker', text: `${c.event} — Équipe n° ${c.team}` },
    { kind: 'title', text: 'LE MUSÉE DES RÉUSSITES' },
    {
      kind: 'paragraph',
      text: "3 décembre 2046. Un archiviste déclenche un paradoxe et remonte vingt ans en arrière pour sauver la mémoire des plus belles réussites de l'humanité…"
    },
    { kind: 'heading', text: c.school },
    { kind: 'paragraph', text: c.campus },
    { kind: 'heading', text: 'MMI 2' },
    ...c.mmi2.map((text) => ({ kind: 'name' as const, text })),
    { kind: 'heading', text: 'MMI 1' },
    ...c.mmi1.map((text) => ({ kind: 'name' as const, text })),
    { kind: 'heading', text: 'Mentions légales' },
    ...LEGAL_NOTICE.map((text) => ({ kind: 'legal' as const, text }))
  ];
}

/** Durée du générique (s) ; version courte si l'utilisateur réduit les animations. */
export const CRAWL_DURATION = 34;
export const CRAWL_DURATION_REDUCED = 14;

/**
 * Position verticale du texte (px, avant la mise en perspective) : il entre par le bas de l'écran
 * et disparaît entièrement vers le haut à la fin.
 */
export function crawlY(progress: number, viewportHeight: number, textHeight: number): number {
  const t = Math.min(Math.max(progress, 0), 1);
  return viewportHeight + (-textHeight - viewportHeight) * t;
}
