import * as THREE from 'three';
import type { Placement } from '../../core/streetLayout';

/** Maillage instancié : une géométrie, un matériau, N exemplaires (un seul appel de dessin). */
export function instanced(geometry: THREE.BufferGeometry, material: THREE.Material, matrices: readonly THREE.Matrix4[], shadows = true): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.castShadow = shadows;
  mesh.receiveShadow = true;
  return mesh;
}

const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();

export function matrixAt(x: number, y: number, z: number, rotY = 0, scale: THREE.Vector3Like = { x: 1, y: 1, z: 1 }, rotX = 0, rotZ = 0): THREE.Matrix4 {
  tmpQ.setFromEuler(tmpE.set(rotX, rotY, rotZ, 'YXZ'));
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), tmpQ, new THREE.Vector3(scale.x, scale.y, scale.z));
}

/** Matrices d'un objet posé au sol à chaque emplacement, avec un décalage local optionnel. */
export function placed(places: readonly Placement[], y: number, local = new THREE.Vector3()): THREE.Matrix4[] {
  return places.map((p) => {
    const offset = local.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), p.rotation);
    return matrixAt(p.x + offset.x, y + offset.y, p.z + offset.z, p.rotation);
  });
}

/** Boîte dont les UV sont en mètres / tuile (texture homogène quelle que soit la taille). */
export function metricBox(w: number, h: number, d: number, tile = 1): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const faceSize: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) {
    const [su, sv] = faceSize[Math.floor(i / 4)];
    uv.setXY(i, (uv.getX(i) * su) / tile, (uv.getY(i) * sv) / tile);
  }
  return g;
}

/** Profil de moulure (YZ) extrudé le long de X, centré. */
export function moulding(profile: readonly [number, number][], length: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape(profile.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false, curveSegments: 10 });
  g.rotateY(Math.PI / 2);
  g.translate(-length / 2, 0, 0);
  g.computeVertexNormals();
  return g;
}

/** Profil de corniche classique : listel, doucine, larmier, talon (en mètres, saillie vers +Z). */
export function corniceProfile(height: number, projection: number): [number, number][] {
  const pts: [number, number][] = [[0, 0], [projection * 0.25, 0], [projection * 0.25, height * 0.18]];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const s = Math.sin((t - 0.5) * Math.PI) * 0.5 + 0.5; // doucine en S
    pts.push([projection * (0.25 + 0.5 * s), height * (0.18 + 0.42 * t)]);
  }
  pts.push([projection, height * 0.62], [projection, height * 0.92], [projection * 0.92, height], [0, height]);
  return pts;
}

export function enableShadows(object: THREE.Object3D, cast = true): void {
  object.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = cast;
      o.receiveShadow = true;
    }
  });
}
