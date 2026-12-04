import * as THREE from 'three';
import { adaptExposure, averageLuminance, EXPOSURE, targetExposure } from '../core/exposure';
import type { Stage } from './stage';

const SIZE = { width: 32, height: 20 };
/** Intervalle entre deux mesures de la luminance (s). */
const PERIOD = 0.12;

/**
 * Mesure la luminance de la vue sur une image minuscule (rendu linéaire, avant tonemapping),
 * puis adapte l'exposition du tonemapping. Désactivée si la lecture de pixels flottants est impossible.
 */
export function createAutoExposure(stage: Stage) {
  const target = new THREE.WebGLRenderTarget(SIZE.width, SIZE.height, { type: THREE.FloatType, depthBuffer: true });
  const pixels = new Float32Array(SIZE.width * SIZE.height * 4);
  let goal: number = EXPOSURE.base;
  let average: number = EXPOSURE.key;
  let since = PERIOD;
  let pending = false;
  let enabled = true;

  function sample(): void {
    const { renderer, scene, camera } = stage;
    const shadows = renderer.shadowMap.needsUpdate;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.shadowMap.needsUpdate = shadows;
    pending = true;
    renderer
      .readRenderTargetPixelsAsync(target, 0, 0, SIZE.width, SIZE.height, pixels)
      .then(() => {
        average = averageLuminance(pixels);
        goal = targetExposure(average);
      })
      .catch(() => (enabled = false))
      .finally(() => (pending = false));
  }

  return {
    /** Remet l'exposition de référence (arrivée devant le musée). */
    reset(): void {
      goal = EXPOSURE.base;
      stage.renderer.toneMappingExposure = EXPOSURE.base;
    },
    update(dt: number): void {
      if (!enabled) return;
      since += dt;
      if (since >= PERIOD && !pending) {
        since = 0;
        sample();
      }
      stage.renderer.toneMappingExposure = adaptExposure(stage.renderer.toneMappingExposure, goal, dt);
    },
    /** Dernière mesure : luminance moyenne et exposition visée (recette). */
    measure: () => ({ average, goal })
  };
}

export type AutoExposure = ReturnType<typeof createAutoExposure>;
