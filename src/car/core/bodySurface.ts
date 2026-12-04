import { CAR, type CarSpec, type EndCapSpec, type WheelSpec } from './carSpec';
import { cross3, dot3, lerp, normalize3, smoothstep, sub3, superellipseFalloff, type Vec2, type Vec3 } from './math';
import { createMonotoneSpline, evalSymmetricSection } from './spline';

/** Cotes de la carrosserie à une abscisse longitudinale donnée. */
export interface StationProfile {
  readonly top: number;
  readonly belt: number;
  readonly bottom: number;
  readonly halfWidth: number;
  readonly waist: number;
  readonly roofHalfWidth: number;
  /** 0 = capot/coffre, 1 = habitacle (bulle vitrée pleinement formée). */
  readonly greenhouse: number;
}

interface CapScale {
  readonly sx: number;
  readonly syTop: number;
  readonly syBottom: number;
  readonly midY: number;
}

/** Côté du véhicule : +1 = droite (x > 0), -1 = gauche. */
export type Side = 1 | -1;

export const SECTION_LAST_T = 10;

/**
 * Surface paramétrique (z, t, côté) de la carrosserie.
 * z parcourt la longueur, t fait le tour d'une demi-section (0 = dessous, 10 = toit).
 * Toute la géométrie (maillage, lignes de carrosserie, vitrages, feux, décors) en dérive :
 * une seule source de vérité, entièrement testable sans WebGL.
 */
export function createBodySurface(spec: CarSpec = CAR) {
  const top = createMonotoneSpline(spec.profile.top);
  const belt = createMonotoneSpline(spec.profile.belt);
  const bottom = createMonotoneSpline(spec.profile.bottom);
  const halfWidth = createMonotoneSpline(spec.profile.halfWidth);
  const waist = createMonotoneSpline(spec.profile.waist);
  const roofHalfWidth = createMonotoneSpline(spec.profile.roofHalfWidth);

  function stationProfile(z: number): StationProfile {
    const t = top(z);
    const b = belt(z);
    return {
      top: t,
      belt: b,
      bottom: bottom(z),
      halfWidth: halfWidth(z),
      waist: waist(z),
      roofHalfWidth: roofHalfWidth(z),
      greenhouse: smoothstep(0.03, 0.2, t - b)
    };
  }

  /** Les 11 points de contrôle d'une demi-section (du soubassement au centre du toit). */
  function sectionControls(z: number): Vec2[] {
    const p = stationProfile(z);
    const w = p.halfWidth;
    const g = p.greenhouse;
    const glassBaseX = lerp(0.78 * w, 0.84 * w, g);
    const glassBaseY = lerp(lerp(p.belt, p.top, 0.3), p.belt + 0.025, g);
    const railX = lerp(0.52 * w, p.roofHalfWidth, g);
    const railY = lerp(lerp(p.belt, p.top, 0.85), p.top - 0.05, g);

    return [
      { x: 0, y: p.bottom },
      { x: 0.6 * w, y: p.bottom },
      { x: 0.86 * w, y: p.bottom + 0.012 },
      { x: 0.955 * w, y: p.bottom + 0.1 },
      { x: w, y: p.waist },
      { x: 0.972 * w, y: lerp(p.waist, p.belt, 0.68) },
      { x: 0.91 * w, y: p.belt },
      { x: glassBaseX, y: glassBaseY },
      { x: railX, y: railY },
      { x: railX * 0.5, y: lerp(p.top, railY, 0.22) },
      { x: 0, y: p.top }
    ];
  }

  function capScale(z: number): CapScale {
    const front = spec.frontZ - z;
    const rear = z - spec.rearZ;
    if (front <= rear) return endCapScale(spec.nose, front);
    return endCapScale(spec.tail, rear);
  }

  function archLimit(z: number, absX: number): number {
    return Math.max(wheelArchY(spec.frontWheel, spec.archGap, z, absX), wheelArchY(spec.rearWheel, spec.archGap, z, absX));
  }

  /** Point de la carrosserie. */
  function point(z: number, t: number, side: Side = 1): Vec3 {
    const raw = evalSymmetricSection(sectionControls(z), t);
    const cap = capScale(z);
    const x = raw.x * cap.sx;
    const sy = raw.y >= cap.midY ? cap.syTop : cap.syBottom;
    const y = Math.max(cap.midY + (raw.y - cap.midY) * sy, archLimit(z, x));
    return { x: x * side, y, z };
  }

  /** Normale extérieure (différences finies sur la surface paramétrique). */
  function normal(z: number, t: number, side: Side = 1): Vec3 {
    const hz = 0.004;
    const ht = 0.01;
    const dz = sub3(point(z - hz, t, side), point(z + hz, t, side));
    const dt = sub3(point(z, Math.min(t + ht, SECTION_LAST_T), side), point(z, Math.max(t - ht, 0), side));
    const n = normalize3(cross3(dz, dt));
    const p = point(z, t, side);
    const p0 = stationProfile(z);
    const outward = { x: p.x, y: p.y - (p0.top + p0.bottom) * 0.5, z: 0 };
    return dot3(n, outward) < 0 ? { x: -n.x, y: -n.y, z: -n.z } : n;
  }

  /** Centre bombé de la face avant (+1) ou arrière (-1). */
  function fasciaCenter(end: 1 | -1): Vec3 {
    const cap = end === 1 ? spec.nose : spec.tail;
    const z = end === 1 ? spec.frontZ + cap.bulge : spec.rearZ - cap.bulge;
    return { x: 0, y: cap.midY, z };
  }

  return { spec, stationProfile, sectionControls, point, normal, fasciaCenter };
}

export type BodySurface = ReturnType<typeof createBodySurface>;

function endCapScale(cap: EndCapSpec, distance: number): CapScale {
  const ux = 1 - distance / cap.lengthX;
  const uy = 1 - distance / cap.lengthY;
  return {
    sx: superellipseFalloff(ux, cap.exponent, cap.endX),
    syTop: superellipseFalloff(uy, cap.exponent, cap.endTop),
    syBottom: superellipseFalloff(uy, cap.exponent, cap.endBottom),
    midY: cap.midY
  };
}

/** Hauteur minimale imposée par le passage de roue (découpe circulaire). */
export function wheelArchY(wheel: WheelSpec, gap: number, z: number, absX: number): number {
  const innerX = wheel.trackX - wheel.width * 0.5 - 0.03;
  if (absX < innerX) return -Infinity;
  const r = wheel.radius + gap;
  const dz = z - wheel.axleZ;
  if (Math.abs(dz) >= r) return -Infinity;
  return wheel.radius + Math.sqrt(r * r - dz * dz);
}
