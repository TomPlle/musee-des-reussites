import * as THREE from 'three';
import {
  DOOR_HANDLE,
  FENDER_VENT_BLADES,
  FUEL_DOOR,
  HOOD_VENT,
  LIVERY_ZONE,
  PANEL_PATHS,
  SHOULDER_PINSTRIPE,
  SIDE_INTAKE_OUTLINE,
  SIDE_INTAKE_SLATS,
  SIDE_WINDOW_TRIM,
  SKIRT_ACCENT
} from '../core/bodyDesign';
import { buildSurfacePatch, offsetPoint, projectParamPath, type ParamPoint } from '../core/bodyMesh';
import type { BodySurface, Side } from '../core/bodySurface';
import { glowTube, holoPart, polyline, toGeometry, toVector3 } from './geometry';
import { PALETTE, type MaterialKit } from './materials';

const sides: readonly Side[] = [1, -1];

/** Lignes d'ouvrants, cadres de vitres, liserés et décors latéraux posés sur la carrosserie. */
export function buildSideTrim(surface: BodySurface, kit: MaterialKit): THREE.Group {
  const group = new THREE.Group();
  group.name = 'trim';
  const panel = kit.line({ color: PALETTE.cyan, opacity: 0.55 });
  const chrome = kit.line({ color: PALETTE.ice, opacity: 0.85 });
  const gold = kit.emissive({ color: PALETTE.gold, intensity: 0.75 });
  const accent = kit.emissive({ color: PALETTE.cyan, intensity: 1.15, accent: true });
  const path = (p: readonly ParamPoint[], side: Side, offset = 0.004) => projectParamPath(surface, p, side, offset);

  for (const side of sides) {
    for (const p of Object.values(PANEL_PATHS)) group.add(polyline(path(p, side), panel));
    group.add(polyline(path(SIDE_WINDOW_TRIM, side, 0.005), chrome));
    group.add(glowTube(path(SHOULDER_PINSTRIPE, side, 0.006), 0.0035, gold));
    group.add(glowTube(path(SKIRT_ACCENT, side, 0.008), 0.0055, accent));
    for (const blade of FENDER_VENT_BLADES) group.add(glowTube(path(blade, side, 0.006), 0.005, accent));
    group.add(polyline(path(SIDE_INTAKE_OUTLINE, side, 0.005), chrome));
    for (const slat of SIDE_INTAKE_SLATS) group.add(polyline(path(slat, side, 0.005), panel));
    group.add(glowTube(path(DOOR_HANDLE, side, 0.007), 0.006, accent));
    group.add(buildHoodVent(surface, kit, side));
    group.add(buildMirror(surface, kit, side));
  }
  group.add(polyline(path(FUEL_DOOR, 1), panel));
  group.add(buildLivery(surface, kit));
  return group;
}

function buildHoodVent(surface: BodySurface, kit: MaterialKit, side: Side): THREE.Group {
  const group = new THREE.Group();
  const patch = buildSurfacePatch(surface, HOOD_VENT, side, [6, 8], 0.003);
  group.add(new THREE.Mesh(toGeometry(patch), kit.paint({ color: PALETTE.rubber, opacity: 0.9, reflect: 0.3 })));
  const slat = kit.line({ color: PALETTE.cyan, opacity: 0.6 });
  const [c00, c10, c01, c11] = HOOD_VENT;
  for (let k = 0; k <= 6; k++) {
    const v = k / 6;
    const a: ParamPoint = [c00[0] + (c01[0] - c00[0]) * v, c00[1] + (c01[1] - c00[1]) * v];
    const b: ParamPoint = [c10[0] + (c11[0] - c10[0]) * v, c10[1] + (c11[1] - c10[1]) * v];
    group.add(polyline(projectParamPath(surface, [a, b], side, 0.005), slat));
  }
  return group;
}

/** Rétroviseur aérodynamique sur pied, avec répétiteur lumineux. */
function buildMirror(surface: BodySurface, kit: MaterialKit, side: Side): THREE.Group {
  const group = new THREE.Group();
  const base = offsetPoint(surface, 0.6, 7.0, side, 0);
  const housingPos = new THREE.Vector3(side * (Math.abs(base.x) + 0.16), base.y + 0.08, base.z - 0.04);

  const housing = new THREE.SphereGeometry(1, 28, 16);
  housing.scale(0.105, 0.05, 0.065);
  // Coque effilée vers l'arrière, face miroir plate côté conducteur.
  const pos = housing.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    if (z < 0) pos.setZ(i, z * 0.45);
    else pos.setZ(i, z * 1.25);
  }
  housing.computeVertexNormals();
  housing.translate(housingPos.x, housingPos.y, housingPos.z);
  group.add(
    holoPart(housing, kit, {
      shell: kit.paint({ color: PALETTE.deepBlue, opacity: 1.1 }),
      edges: kit.line({ color: PALETTE.cyan, opacity: 0.6 }),
      edgeAngle: 35,
      occlude: true
    })
  );

  const stalkFrom = toVector3(base);
  const stalkTo = housingPos.clone().add(new THREE.Vector3(-side * 0.06, -0.02, 0));
  const stalk = new THREE.TubeGeometry(new THREE.LineCurve3(stalkFrom, stalkTo), 4, 0.012, 8);
  group.add(holoPart(stalk, kit, { shell: kit.paint({ color: PALETTE.deepBlue, opacity: 1 }) }));

  const signal = [
    housingPos.clone().add(new THREE.Vector3(-side * 0.07, -0.03, 0.05)),
    housingPos.clone().add(new THREE.Vector3(side * 0.02, -0.035, 0.07)),
    housingPos.clone().add(new THREE.Vector3(side * 0.095, -0.02, 0.035))
  ].map((v) => ({ x: v.x, y: v.y, z: v.z }));
  group.add(glowTube(signal, 0.004, kit.emissive({ color: PALETTE.gold, intensity: 1.2, accent: true })));
  return group;
}

/** Livrée « AE2500 GTV » appliquée sur le bas de portière (épouse la carrosserie). */
function buildLivery(surface: BodySurface, kit: MaterialKit): THREE.Group {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const draw = (): void => {
    drawLivery(canvas);
    texture.needsUpdate = true;
  };
  draw();
  void document.fonts?.ready.then(draw);

  const material = kit.decal(texture, 0.95);
  const group = new THREE.Group();
  const z = LIVERY_ZONE;
  for (const side of sides) {
    // Le texte se lit de l'avant vers l'arrière à droite, et inversement à gauche.
    const [zStart, zEnd] = side === 1 ? [z.zFront, z.zRear] : [z.zRear, z.zFront];
    const patch = buildSurfacePatch(
      surface,
      [
        [zStart, z.tBottom],
        [zEnd, z.tBottom],
        [zStart, z.tTop],
        [zEnd, z.tTop]
      ],
      side,
      [32, 6],
      0.006
    );
    const geo = toGeometry(patch);
    geo.setAttribute('uv', new THREE.BufferAttribute(patch.uvs, 2));
    group.add(new THREE.Mesh(geo, material));
  }
  return group;
}

function drawLivery(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.shadowColor = '#00f3ff';
  ctx.shadowBlur = 14;
  ctx.strokeStyle = 'rgba(0, 243, 255, 0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(30, 40);
  ctx.lineTo(990, 40);
  ctx.stroke();

  ctx.fillStyle = '#00f3ff';
  ctx.font = '700 30px Rajdhani, sans-serif';
  ctx.fillText('スポーツカー // HYBRID TWIN-TURBO // 2046', 34, 88);

  ctx.font = '900 104px Orbitron, sans-serif';
  ctx.fillStyle = '#d6fbff';
  ctx.shadowBlur = 18;
  ctx.fillText('AE2500', 30, 210);
  const width = ctx.measureText('AE2500 ').width;
  ctx.fillStyle = '#ff2a4d';
  ctx.shadowColor = '#ff1e42';
  ctx.shadowBlur = 22;
  ctx.fillText('GTV', 30 + width, 210);
}
