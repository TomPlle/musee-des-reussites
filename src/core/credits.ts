/** Générique de l'équipe, défilant en perspective après la traversée du portail de fin (retour 2026 → 2046). */

/** Numéro officiel de l'équipe Nuit de l'Info : à renseigner. */
export const TEAM_NUMBER = 'XX';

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
  school: 'IUT Gustave Eiffel',
  campus: 'Champs-sur-Marne — Antenne de Meaux',
  mmi2: ['Tom Pelloile', 'Jérémy Joffin', 'Sarah Thierry', 'Maé Nony', 'Mathias Bara'],
  mmi1: ['Hugo Poupart-Millet', 'Jade Da Costa Moura']
});

export type CrawlKind = 'kicker' | 'title' | 'heading' | 'paragraph' | 'name';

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
    ...c.mmi1.map((text) => ({ kind: 'name' as const, text }))
  ];
}

/** Durée du générique (s) ; version courte si l'utilisateur réduit les animations. */
export const CRAWL_DURATION = 20;
export const CRAWL_DURATION_REDUCED = 7;

/**
 * Position verticale du texte (px, avant la mise en perspective) : il entre par le bas de l'écran
 * et disparaît entièrement vers le haut à la fin.
 */
export function crawlY(progress: number, viewportHeight: number, textHeight: number): number {
  const t = Math.min(Math.max(progress, 0), 1);
  return viewportHeight + (-textHeight - viewportHeight) * t;
}
