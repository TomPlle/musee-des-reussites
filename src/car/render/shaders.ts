/**
 * Shaders GLSL mutualisés : un seul vertex shader et des « chunks » communs
 * (balayage holographique, reflet au sol, découpe des vitrages) partagés par tous les matériaux.
 */

export const SURFACE_VERTEX = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  #ifdef USE_PARAM
    attribute vec3 aParam;
    varying vec3 vParam;
  #endif
  #ifdef USE_VUV
    varying vec2 vUv;
  #endif
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    #ifdef USE_PARAM
      vParam = aParam;
    #endif
    #ifdef USE_VUV
      vUv = uv;
    #endif
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const LINE_VERTEX = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const HOLO_COMMON = /* glsl */ `
  uniform float uTime;
  uniform float uBrightness;
  uniform float uWire;
  uniform float uRuby;
  uniform vec3 uCyan;
  uniform vec3 uRubyColor;
  // Hauteur du plancher du socle : la voiture peut être exposée à n'importe quelle altitude.
  uniform float uFloorY;

  // Lignes de balayage fines du projecteur.
  float holoScan(vec3 p) {
    return 0.9 + 0.1 * sin(p.y * 170.0 - uTime * 6.0);
  }
  // Faisceau de scan qui remonte le long de la voiture.
  float holoSweep(vec3 p) {
    float y = mod(uTime * 0.5, 2.4) - 0.4;
    float d = (p.y - uFloorY - y) * 7.0;
    return exp(-d * d);
  }
  // La copie miroir (y < 0) forme le reflet sur le socle, atténué avec la profondeur.
  float floorReflection(vec3 p) {
    float h = p.y - uFloorY;
    return h < 0.0 ? 0.16 * exp(h * 2.6) : 1.0;
  }
  vec3 accentColor(vec3 base, float accent) {
    return mix(base, uRubyColor, accent * uRuby);
  }
`;

const GLASS_CHUNK = /* glsl */ `
  uniform vec4 uSideWin;    // zAvantBas, zAvantHaut, zArrièreBas, zArrièreHaut
  uniform vec2 uSideT;      // tBas, tHaut
  uniform vec3 uWindshield; // tDébut, zAvant, zArrière
  uniform vec3 uRearWin;
  uniform float uGlassEdge;

  float band(float x, float lo, float hi, float e) {
    return smoothstep(lo, lo + e, x) * (1.0 - smoothstep(hi - e, hi, x));
  }
  float topWindow(float z, float t, vec3 w) {
    return smoothstep(w.x, w.x + uGlassEdge, t) * band(z, w.z, w.y, uGlassEdge);
  }
  float glassMask(vec3 prm) {
    float z = prm.x;
    float t = prm.y;
    float tn = (t - uSideT.x) / (uSideT.y - uSideT.x);
    float zf = mix(uSideWin.x, uSideWin.y, tn);
    float zr = mix(uSideWin.z, uSideWin.w, tn);
    float side = band(t, uSideT.x, uSideT.y, uGlassEdge) * band(z, zr, zf, uGlassEdge);
    return min(1.0, side + topWindow(z, t, uWindshield) + topWindow(z, t, uRearWin));
  }
`;

/**
 * Peinture holographique : Fresnel + reflets de studio (boîte à lumière zénithale,
 * bandeau horizontal, ligne d'horizon) qui glissent sur les courbes quand la voiture tourne.
 */
export const PAINT_FRAGMENT = /* glsl */ `
  ${HOLO_COMMON}
  #ifdef USE_PARAM
    ${GLASS_CHUNK}
    varying vec3 vParam;
  #endif
  uniform vec3 uPaint;
  uniform float uOpacity;
  uniform float uReflect;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;

  float studio(vec3 r) {
    float softbox = smoothstep(0.6, 0.93, r.y);
    float stripD = (r.y - 0.28) * 14.0;
    float strip = exp(-stripD * stripD) * 0.75;
    float horizon = smoothstep(-0.04, 0.03, r.y) * 0.22;
    float az = atan(r.z, r.x);
    float columns = pow(max(0.0, cos(az * 3.0)), 28.0) * smoothstep(0.0, 0.3, r.y) * (1.0 - softbox) * 0.55;
    return softbox + strip + horizon + columns;
  }

  void main() {
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 N = normalize(vNormalW);
    N = faceforward(N, -V, N);
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fres = pow(1.0 - ndv, 3.0);
    float env = studio(reflect(-V, N)) * uReflect;
    float key = max(dot(N, normalize(vec3(0.3, 1.0, 0.45))), 0.0);

    float glass = 0.0;
    #ifdef USE_PARAM
      glass = glassMask(vParam);
    #endif

    vec3 paint = uPaint * (0.35 + 0.65 * key) + uCyan * fres * 0.85 + vec3(0.62, 0.9, 1.0) * env * 0.42;
    vec3 tinted = uCyan * (0.1 + fres * 0.8) + vec3(0.7, 0.92, 1.0) * env * 0.6;
    vec3 col = mix(paint, tinted, glass);

    float alpha = mix(0.06 + fres * 0.3 + env * 0.13, 0.03 + fres * 0.18 + env * 0.16, glass);
    float sweep = holoSweep(vWorldPos);
    col += uCyan * sweep * 0.4;
    alpha = (alpha + sweep * 0.12) * holoScan(vWorldPos) * floorReflection(vWorldPos) * uOpacity * uBrightness;
    gl_FragColor = vec4(col * uBrightness, clamp(alpha, 0.0, 1.0));
  }
`;

/** Pré-passe de profondeur : masque l'intérieur et la face cachée, sauf à travers les vitres. */
export const OCCLUDER_FRAGMENT = /* glsl */ `
  #ifdef USE_PARAM
    ${GLASS_CHUNK}
    varying vec3 vParam;
  #endif
  void main() {
    #ifdef USE_PARAM
      if (glassMask(vParam) > 0.35) discard;
    #endif
    gl_FragColor = vec4(0.0);
  }
`;

export const LINE_FRAGMENT = /* glsl */ `
  ${HOLO_COMMON}
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uUseWire;
  uniform float uAccent;
  varying vec3 vWorldPos;
  void main() {
    float sweep = holoSweep(vWorldPos);
    vec3 col = accentColor(uColor, uAccent) * (1.0 + sweep * 1.1);
    float wire = mix(1.0, uWire, uUseWire);
    float alpha = uOpacity * wire * holoScan(vWorldPos) * floorReflection(vWorldPos) * uBrightness;
    gl_FragColor = vec4(col * uBrightness, clamp(alpha, 0.0, 1.0));
  }
`;

/** Éléments lumineux (optiques, liserés) : couleur saturée qui déclenche le bloom. */
export const EMISSIVE_FRAGMENT = /* glsl */ `
  ${HOLO_COMMON}
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform float uAccent;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  void main() {
    float pulse = 0.93 + 0.07 * sin(uTime * 4.0 + vWorldPos.z * 3.0);
    vec3 col = accentColor(uColor, uAccent) * uIntensity * pulse;
    gl_FragColor = vec4(col * uBrightness, floorReflection(vWorldPos));
  }
`;

/** Décor appliqué sur la carrosserie (livrée) : texture canvas + effets holographiques. */
export const DECAL_FRAGMENT = /* glsl */ `
  ${HOLO_COMMON}
  uniform sampler2D uMap;
  uniform float uOpacity;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying vec2 vUv;
  void main() {
    vec4 tex = texture2D(uMap, vUv);
    float a = tex.a * uOpacity * holoScan(vWorldPos) * floorReflection(vWorldPos) * uBrightness;
    gl_FragColor = vec4(tex.rgb * uBrightness, a);
  }
`;

/** Rideau lumineux conique émis par le socle. */
export const BEAM_FRAGMENT = /* glsl */ `
  ${HOLO_COMMON}
  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying vec2 vUv;
  void main() {
    float angle = atan(vWorldPos.z, vWorldPos.x);
    float rays = 0.7 + 0.3 * sin(angle * 18.0 + uTime * 1.1);
    float fade = pow(1.0 - vUv.y, 2.4) * 0.11 * uBrightness;
    vec3 col = mix(uCyan, uRubyColor, 0.12 * uRuby);
    gl_FragColor = vec4(col * rays * uBrightness, fade);
  }
`;
