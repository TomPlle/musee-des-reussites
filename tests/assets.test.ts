import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import db from '../src/data/Base_de_donne.json';
import { assetPath, buildMuseum, type MuseumDb } from '../src/core/museumData';

const exhibits = buildMuseum(db as MuseumDb).flatMap((r) => r.exhibits);

/** En-tête JSON d'un fichier glTF binaire (.glb). */
function glbJson(file: string): { extensionsRequired?: string[]; meshes: { name: string }[] } {
  const buf = readFileSync(file);
  expect(buf.readUInt32LE(0)).toBe(0x46546c67); // « glTF »
  expect(buf.readUInt32LE(4)).toBe(2);
  const length = buf.readUInt32LE(12);
  return JSON.parse(buf.subarray(20, 20 + length).toString('utf8'));
}

describe('ressources livrées', () => {
  it.each(exhibits.map((e) => [e.id, e.modelUrl]))('%s : modèle glTF 2.0 compressé Draco', (_id, url) => {
    const file = `public/${assetPath(url)}`;
    expect(existsSync(file)).toBe(true);
    const json = glbJson(file);
    expect(json.extensionsRequired).toContain('KHR_draco_mesh_compression');
    expect(json.meshes.map((m) => m.name)).toContain('body');
  });

  it('textures PBR en .webp, HDRI et décodeur Draco présents', () => {
    for (const key of ['hinoki', 'concrete', 'granite', 'asphalt', 'sidewalk', 'plaza', 'plaster', 'stoneBlocks']) {
      for (const map of ['albedo', 'normal', 'roughness']) expect(existsSync(`public/textures/${key}/${map}.webp`)).toBe(true);
    }
    expect(existsSync('public/env/night_city_1k.hdr')).toBe(true);
    expect(existsSync('public/draco/draco_decoder.wasm')).toBe(true);
  });
});

import { manifestSize, modelUrls, PBR_SETS, progressPercent, textureUrl, ENVIRONMENT_URL } from '../src/core/assetManifest';

describe('manifeste de préchargement', () => {
  const rooms = buildMuseum(db as MuseumDb);
  it('liste chaque ressource une fois', () => {
    expect(modelUrls(rooms)).toHaveLength(17);
    expect(modelUrls(rooms).every((u) => !u.startsWith('/'))).toBe(true);
    expect(manifestSize(rooms)).toBe(17 + PBR_SETS.length * 3 + 2);
    expect(existsSync(`public/${textureUrl('hinoki', 'albedo')}`)).toBe(true);
    expect(existsSync(`public/${ENVIRONMENT_URL}`)).toBe(true);
  });

  it('pourcentage de progression', () => {
    expect(progressPercent(0, 0, false)).toBe(0);
    expect(progressPercent(5, 10, false)).toBe(50);
    expect(progressPercent(10, 10, false)).toBe(99);
    expect(progressPercent(3, 10, true)).toBe(100);
  });
});
