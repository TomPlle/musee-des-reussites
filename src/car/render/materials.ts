import * as THREE from 'three';
import { GLASS } from '../core/glass';
import {
  BEAM_FRAGMENT,
  DECAL_FRAGMENT,
  EMISSIVE_FRAGMENT,
  LINE_FRAGMENT,
  LINE_VERTEX,
  OCCLUDER_FRAGMENT,
  PAINT_FRAGMENT,
  SURFACE_VERTEX
} from './shaders';

export const PALETTE = Object.freeze({
  cyan: 0x00f3ff,
  ruby: 0xff1e42,
  gold: 0xffc46b,
  deepBlue: 0x06345c,
  ice: 0xd8fbff,
  rubber: 0x02131f,
  taillight: 0xff2238
});

/** Uniformes partagés par tous les matériaux : un seul point de pilotage depuis le HUD. */
export function createGlobalUniforms() {
  return {
    uTime: { value: 0 },
    uBrightness: { value: 1 },
    uWire: { value: 1 },
    uRuby: { value: 1 },
    uFloorY: { value: 0 },
    uCyan: { value: new THREE.Color(PALETTE.cyan) },
    uRubyColor: { value: new THREE.Color(PALETTE.ruby) }
  };
}

export type GlobalUniforms = ReturnType<typeof createGlobalUniforms>;

function glassUniforms() {
  const s = GLASS.side;
  return {
    uSideWin: { value: new THREE.Vector4(s.frontBottomZ, s.frontTopZ, s.rearBottomZ, s.rearTopZ) },
    uSideT: { value: new THREE.Vector2(s.tBottom, s.tTop) },
    uWindshield: { value: new THREE.Vector3(GLASS.windshield.tStart, GLASS.windshield.zFront, GLASS.windshield.zRear) },
    uRearWin: { value: new THREE.Vector3(GLASS.rear.tStart, GLASS.rear.zFront, GLASS.rear.zRear) },
    uGlassEdge: { value: GLASS.edge }
  };
}

const HOLO_BLEND = {
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending
} as const;

export interface PaintOptions {
  readonly color: number;
  readonly opacity?: number;
  readonly reflect?: number;
  readonly withGlass?: boolean;
}

export interface LineOptions {
  readonly color: number;
  readonly opacity: number;
  /** Intensité pilotée par le curseur « Maillage ». */
  readonly wire?: boolean;
  /** Bascule vers le rubis avec le bouton « Accents Rubis ». */
  readonly accent?: boolean;
}

export interface EmissiveOptions {
  readonly color: number;
  readonly intensity: number;
  readonly accent?: boolean;
}

/**
 * Fabrique de matériaux avec cache : chaque combinaison n'est compilée qu'une fois
 * (moins de programmes GPU, moins de duplication).
 */
export function createMaterialKit(globals: GlobalUniforms) {
  const cache = new Map<string, THREE.Material>();
  const cached = <M extends THREE.Material>(key: string, make: () => M): M => {
    const hit = cache.get(key);
    if (hit) return hit as M;
    const created = make();
    cache.set(key, created);
    return created;
  };

  const paint = (o: PaintOptions): THREE.ShaderMaterial =>
    cached(`paint:${o.color}:${o.opacity ?? 1}:${o.reflect ?? 1}:${o.withGlass ?? false}`, () =>
      new THREE.ShaderMaterial({
        ...HOLO_BLEND,
        side: THREE.DoubleSide,
        defines: o.withGlass ? { USE_PARAM: '' } : {},
        uniforms: {
          ...globals,
          ...(o.withGlass ? glassUniforms() : {}),
          uPaint: { value: new THREE.Color(o.color) },
          uOpacity: { value: o.opacity ?? 1 },
          uReflect: { value: o.reflect ?? 1 }
        },
        vertexShader: SURFACE_VERTEX,
        fragmentShader: PAINT_FRAGMENT
      })
    );

  const occluder = (withGlass: boolean): THREE.ShaderMaterial =>
    cached(`occluder:${withGlass}`, () =>
      new THREE.ShaderMaterial({
        defines: withGlass ? { USE_PARAM: '' } : {},
        uniforms: withGlass ? glassUniforms() : {},
        vertexShader: SURFACE_VERTEX,
        fragmentShader: OCCLUDER_FRAGMENT,
        colorWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 2
      })
    );

  const line = (o: LineOptions): THREE.ShaderMaterial =>
    cached(`line:${o.color}:${o.opacity}:${o.wire ?? false}:${o.accent ?? false}`, () =>
      new THREE.ShaderMaterial({
        ...HOLO_BLEND,
        uniforms: {
          ...globals,
          uColor: { value: new THREE.Color(o.color) },
          uOpacity: { value: o.opacity },
          uUseWire: { value: o.wire ? 1 : 0 },
          uAccent: { value: o.accent ? 1 : 0 }
        },
        vertexShader: LINE_VERTEX,
        fragmentShader: LINE_FRAGMENT
      })
    );

  const emissive = (o: EmissiveOptions): THREE.ShaderMaterial =>
    cached(`emissive:${o.color}:${o.intensity}:${o.accent ?? false}`, () =>
      new THREE.ShaderMaterial({
        ...HOLO_BLEND,
        side: THREE.DoubleSide,
        uniforms: {
          ...globals,
          uColor: { value: new THREE.Color(o.color) },
          uIntensity: { value: o.intensity },
          uAccent: { value: o.accent ? 1 : 0 }
        },
        vertexShader: SURFACE_VERTEX,
        fragmentShader: EMISSIVE_FRAGMENT
      })
    );

  const decal = (map: THREE.Texture, opacity: number): THREE.ShaderMaterial =>
    new THREE.ShaderMaterial({
      ...HOLO_BLEND,
      side: THREE.DoubleSide,
      defines: { USE_VUV: '' },
      uniforms: { ...globals, uMap: { value: map }, uOpacity: { value: opacity } },
      vertexShader: SURFACE_VERTEX,
      fragmentShader: DECAL_FRAGMENT
    });

  const beam = (): THREE.ShaderMaterial =>
    cached('beam', () =>
      new THREE.ShaderMaterial({
        ...HOLO_BLEND,
        side: THREE.DoubleSide,
        defines: { USE_VUV: '' },
        uniforms: { ...globals },
        vertexShader: SURFACE_VERTEX,
        fragmentShader: BEAM_FRAGMENT
      })
    );

  return { paint, occluder, line, emissive, decal, beam };
}

export type MaterialKit = ReturnType<typeof createMaterialKit>;
