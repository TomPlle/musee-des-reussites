import type { Vec2 } from './math';

/**
 * Profil d'aile NACA 4 chiffres (corde unitaire, bord d'attaque en x = 0).
 * Ex. NACA 6412 : camber = 0.06, camberPos = 0.4, thickness = 0.12.
 * Retourne un contour fermé : extrados du bord de fuite au bord d'attaque, puis intrados.
 */
export function nacaAirfoil(camber: number, camberPos: number, thickness: number, samples = 24): Vec2[] {
  const upper: Vec2[] = [];
  const lower: Vec2[] = [];
  for (let i = 0; i <= samples; i++) {
    const beta = (i / samples) * Math.PI;
    const x = 0.5 * (1 - Math.cos(beta)); // espacement cosinus : plus fin au bord d'attaque
    const yt = nacaThickness(x, thickness);
    const { yc, slope } = nacaCamber(x, camber, camberPos);
    const theta = Math.atan(slope);
    upper.push({ x: x - yt * Math.sin(theta), y: yc + yt * Math.cos(theta) });
    lower.push({ x: x + yt * Math.sin(theta), y: yc - yt * Math.cos(theta) });
  }
  return [...upper.reverse(), ...lower.slice(1, -1)];
}

export function nacaThickness(x: number, thickness: number): number {
  return (
    5 *
    thickness *
    (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4)
  );
}

export function nacaCamber(x: number, m: number, p: number): { yc: number; slope: number } {
  if (m === 0 || p === 0) return { yc: 0, slope: 0 };
  if (x < p) {
    return { yc: (m / (p * p)) * (2 * p * x - x * x), slope: ((2 * m) / (p * p)) * (p - x) };
  }
  const q = (1 - p) * (1 - p);
  return { yc: (m / q) * (1 - 2 * p + 2 * p * x - x * x), slope: ((2 * m) / q) * (p - x) };
}
