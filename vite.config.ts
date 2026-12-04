/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // Three.js représente l'essentiel du bundle : limite relevée en connaissance de cause.
  build: { chunkSizeWarningLimit: 900 },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      reportsDirectory: 'coverage',
      // TPS : toute la logique métier pure (musée + voiture) est isolée dans les dossiers core.
      include: ['src/core/**/*.ts', 'src/car/core/**/*.ts'],
      thresholds: { lines: 90, functions: 90, branches: 85, statements: 90 }
    }
  }
});
