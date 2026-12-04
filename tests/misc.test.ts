import { describe, expect, it } from 'vitest';
import {
  advanceStar,
  COMMAND_TEXT,
  createIntroMachine,
  createStar,
  FAKE_PASSWORD,
  INTRO_STATES,
  interpolateYear,
  projectStar
} from '../src/core/introFlow';
import { arcVisible, lightningPath, ringPoint, vortexParticle, warpApproach } from '../src/core/portalMath';
import { createRng, hashString, range } from '../src/core/rng';
import { mixColor, OUTSIDE_THEME, parseHexColor, THEMES, themeFor } from '../src/core/themes';
import { add, clamp, damp, distance, easeInOut, length, normalize, smoothstep, vec3 } from '../src/core/vec';

describe('vecteurs', () => {
  it('opérations de base', () => {
    expect(add(vec3(1, 2, 3), vec3(1, 1, 1))).toEqual(vec3(2, 3, 4));
    expect(length(vec3(3, 4, 0))).toBe(5);
    expect(distance(vec3(0, 0, 0), vec3(0, 0, 2))).toBe(2);
    expect(normalize(vec3(0, 0, 0))).toEqual(vec3(0, 0, 0));
    expect(normalize(vec3(0, 3, 0))).toEqual(vec3(0, 1, 0));
    expect(clamp(5, 0, 1)).toBe(1);
    expect(smoothstep(0, 1, 0.5)).toBe(0.5);
    expect(easeInOut(0.25)).toBeCloseTo(0.125);
    expect(easeInOut(0.75)).toBeCloseTo(0.875);
    expect(damp(1000, 1)).toBeCloseTo(1);
  });
});

describe('aléatoire déterministe', () => {
  it('même graine, même suite', () => {
    const a = createRng(42);
    const b = createRng(42);
    for (let i = 0; i < 10; i++) expect(a()).toBe(b());
    const r = range(createRng(1), 2, 3);
    expect(r).toBeGreaterThanOrEqual(2);
    expect(r).toBeLessThan(3);
    expect(hashString('abc')).toBe(hashString('abc'));
    expect(hashString('abc')).not.toBe(hashString('abd'));
  });
});

describe('thèmes des salles', () => {
  it('de plus en plus modernes', () => {
    for (let i = 1; i < THEMES.length; i++) {
      expect(THEMES[i].modernity).toBeGreaterThan(THEMES[i - 1].modernity);
      expect(THEMES[i].floorRoughness).toBeLessThan(THEMES[i - 1].floorRoughness);
      expect(THEMES[i].lightStrips).toBeGreaterThan(THEMES[i - 1].lightStrips);
      expect(THEMES[i].motes).toBeGreaterThanOrEqual(THEMES[i - 1].motes);
    }
    expect(THEMES.map((t) => t.finish)).toEqual(['hinokiConcrete', 'aluminiumCarbon', 'frostedGlass', 'etherealWhite']);
    expect(THEMES[3].animated).toBe(true);
    expect(themeFor(-1)).toBe(THEMES[0]);
    expect(OUTSIDE_THEME.fogDensity).toBeLessThan(THEMES[0].fogDensity);
    expect(themeFor(9)).toBe(THEMES[3]);
  });

  it('couleurs', () => {
    expect(parseHexColor('#E60012')).toBe(0xe60012);
    expect(parseHexColor('nope', 7)).toBe(7);
    expect(mixColor(0x000000, 0xffffff, 0.5)).toBe(0x808080);
    expect(mixColor(0x102030, 0x405060, 2)).toBe(0x405060);
  });
});

describe('portail', () => {
  it('éclairs : extrémités fixes', () => {
    const a = vec3(0, 0, 0);
    const b = vec3(0, 4, 0);
    const pts = lightningPath(a, b, createRng(3), 4);
    expect(pts).toHaveLength(17);
    expect(pts[0]).toBe(a);
    expect(pts.at(-1)).toBe(b);
  });

  it('particules du vortex : dans l’anneau, aspirées vers le fond', () => {
    for (let i = 0; i < 50; i++) {
      const p = vortexParticle(i, 50, 3.3, 1.5, 2);
      expect(Math.hypot(p.position.x, p.position.y)).toBeLessThanOrEqual(1.5 + 1e-9);
      expect(p.position.z).toBeLessThanOrEqual(0);
      expect(p.position.z).toBeGreaterThanOrEqual(-2);
      expect(p.alpha).toBeGreaterThanOrEqual(0);
      expect(p.alpha).toBeLessThanOrEqual(1);
    }
  });

  it('arcs intermittents, anneau et traversée', () => {
    const states = Array.from({ length: 60 }, (_, i) => arcVisible(i * 0.05, 2));
    expect(states).toContain(true);
    expect(states).toContain(false);
    expect(ringPoint(vec3(0, 2, 0), 1, Math.PI / 2).y).toBeCloseTo(3);
    expect(warpApproach(vec3(0, 0, 0), vec3(0, 0, -10), 0.5).z).toBeCloseTo(-2.5);
    expect(warpApproach(vec3(0, 0, 0), vec3(0, 0, -10), 3).z).toBe(-10);
  });
});

describe('introduction', () => {
  it('machine d’états', () => {
    const m = createIntroMachine();
    const seen: string[] = [];
    const off = m.subscribe((s) => seen.push(s));
    expect(m.getState()).toBe('LOGIN');
    expect(m.transitionTo('LOGIN')).toBe(false);
    expect(m.transitionTo('DESKTOP')).toBe(true);
    expect(m.isState('DESKTOP')).toBe(true);
    off();
    m.transitionTo('MUSEUM');
    expect(seen).toEqual(['DESKTOP']);
    expect(INTRO_STATES).toHaveLength(6);
  });

  it('compteur d’années et étoiles', () => {
    expect(interpolateYear(2046, 2026, 0.5)).toBe(2036);
    expect(interpolateYear(2046, 2026, 4)).toBe(2026);
    expect(projectStar({ x: 10, y: -10, z: 100 }, 50, 50)).toEqual({ x: 80, y: 20 });
    const rng = createRng(9);
    const star = createStar(100, 50, rng);
    expect(Math.abs(star.x)).toBeLessThanOrEqual(100);
    expect(advanceStar(star, 0, 100, 50, rng)).toBe(star.z <= 1);
    const close = { x: 0, y: 0, z: 2 };
    expect(advanceStar(close, 5, 100, 50, rng)).toBe(true);
    expect(close.z).toBe(100);
    expect(COMMAND_TEXT).toContain('--target=2026');
    expect(FAKE_PASSWORD.length).toBeGreaterThan(8);
  });
});

import { clampLines, wrapText } from '../src/core/text';

describe('texte des cartels', () => {
  it('coupe aux mots', () => {
    expect(wrapText('un deux trois quatre', 9)).toEqual(['un deux', 'trois', 'quatre']);
    expect(wrapText('  ', 5)).toEqual([]);
    expect(wrapText('anticonstitutionnellement', 5)).toEqual(['anticonstitutionnellement']);
  });

  it('limite le nombre de lignes', () => {
    expect(clampLines(['a', 'b'], 3)).toEqual(['a', 'b']);
    expect(clampLines(['a', 'b,', 'c'], 2)).toEqual(['a', 'b…']);
  });
});
