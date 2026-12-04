import { describe, expect, it } from 'vitest';
import { CREDITS, crawlBlocks, LEGAL_NOTICE, crawlY, CRAWL_DURATION, CRAWL_DURATION_REDUCED } from '../src/core/credits';

describe('générique de l’équipe', () => {
  it('cite l’établissement et tous les participants, MMI 2 puis MMI 1', () => {
    const blocks = crawlBlocks();
    const text = blocks.map((b) => b.text).join('\n');
    expect(text).toContain('IUT de Marne-la-Vallée');
    expect(text).toContain('Site de Meaux');
    expect(text).toContain(`Équipe n° ${CREDITS.team}`);
    const names = blocks.filter((b) => b.kind === 'name').map((b) => b.text);
    expect(names).toEqual([...CREDITS.mmi2, ...CREDITS.mmi1]);
    expect(names).toHaveLength(7);
    expect(text.indexOf('MMI 2')).toBeLessThan(text.indexOf('MMI 1'));
  });

  it('se termine par les mentions légales', () => {
    const blocks = crawlBlocks();
    const start = blocks.findIndex((b) => b.text === 'Mentions légales');
    expect(blocks.slice(start).some((b) => b.kind === 'name')).toBe(false);
    expect(start).toBeGreaterThan(0);
    expect(blocks.slice(start + 1).map((b) => b.text)).toEqual([...LEGAL_NOTICE]);
    const legal = LEGAL_NOTICE.join(' ');
    expect(legal).toContain('GitHub, Inc.');
    expect(legal).toContain('cookie');
    expect(legal).toContain('CC0');
    expect(legal).toContain(`équipe n° ${CREDITS.team}`);
  });

  it('le texte entre par le bas et sort entièrement par le haut', () => {
    expect(crawlY(0, 800, 1200)).toBe(800);
    expect(crawlY(1, 800, 1200)).toBe(-1200);
    expect(crawlY(0.5, 800, 1200)).toBe(-200);
    expect(crawlY(-1, 800, 1200)).toBe(800);
    expect(crawlY(2, 800, 1200)).toBe(-1200);
    expect(CRAWL_DURATION_REDUCED).toBeLessThan(CRAWL_DURATION);
  });
});
