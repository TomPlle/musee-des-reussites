import * as THREE from 'three';

/**
 * Matériau holographique lisible : base lumineuse ombrée (silhouette nette), liseré de Fresnel
 * et scanlines discrètes. Rendu en mélange normal (pas additif) pour garder le contraste
 * même devant les murs clairs des salles futuristes.
 */
export function holoSurfaceMaterial(color: THREE.Color, strength = 1): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uColor: { value: color },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
      uStrength: { value: strength }
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      varying float vHeight;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        vHeight = position.y;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      uniform float uStrength;
      varying vec3 vNormal;
      varying vec3 vView;
      varying float vHeight;
      void main() {
        vec3 n = normalize(vNormal);
        float facing = abs(dot(n, normalize(vView)));
        float fresnel = pow(1.0 - facing, 2.4);
        float shade = 0.42 + 0.58 * max(dot(n, normalize(vec3(0.35, 0.85, 0.45))), 0.0);
        float scan = 0.9 + 0.1 * step(0.5, fract(vHeight * 42.0 - uTime * 0.9));
        float sweep = pow(fract(vHeight * 0.7 - uTime * 0.32), 26.0) * 0.8;
        vec3 col = uColor * (shade * 0.62 * uStrength + fresnel * 1.5 + sweep) * scan;
        gl_FragColor = vec4(col, uOpacity * (0.78 + 0.22 * fresnel));
      }
    `
  });
}

const edgeCache = new WeakMap<THREE.BufferGeometry, THREE.EdgesGeometry>();

/** Arêtes vives d'un maillage (calculées une seule fois par géométrie partagée). */
export function sharedEdges(geometry: THREE.BufferGeometry): THREE.EdgesGeometry {
  let edges = edgeCache.get(geometry);
  if (!edges) {
    edges = new THREE.EdgesGeometry(geometry, 28);
    edgeCache.set(geometry, edges);
  }
  return edges;
}
