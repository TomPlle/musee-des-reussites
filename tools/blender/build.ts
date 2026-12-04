/**
 * Modèles 3D des inventions, modélisés par Blender en mode console puis exportés en .glb Draco.
 *   npm run models
 * Blender est cherché dans BLENDER_PATH, puis aux emplacements d'installation courants.
 * Le script Python (tools/blender/museum_models.py) construit chaque forme avec bpy : primitives,
 * modificateurs Screw / Bevel, courbes à profil, déformations ; il nomme les maillages « body » et « accent ».
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import db from '../../src/data/Base_de_donne.json';
import { holoKindFor } from '../../src/core/holoShapes';
import { assetPath, PORTAL_EXHIBIT, type MuseumDb } from '../../src/core/museumData';

interface Entry {
  readonly id: string;
  readonly kind: string;
  readonly out: string;
}

const CANDIDATES = [
  process.env.BLENDER_PATH,
  'C:/Program Files (x86)/Steam/steamapps/common/Blender/blender.exe',
  'C:/Program Files/Blender Foundation/Blender/blender.exe',
  '/Applications/Blender.app/Contents/MacOS/Blender',
  '/usr/bin/blender',
  '/snap/bin/blender'
];

function findBlender(): string {
  const found = CANDIDATES.find((p): p is string => Boolean(p && existsSync(p)));
  if (!found) throw new Error('Blender introuvable : définir BLENDER_PATH (chemin de l’exécutable).');
  return found;
}

function manifest(): Entry[] {
  const inventions = (db as MuseumDb).rooms.flatMap((r) => r.inventions).filter((i) => !i.id.includes('toyota'));
  const entries = inventions.map((i) => ({ id: i.id, url: i.hologramDisplay.model3DUrl }));
  entries.push({ id: PORTAL_EXHIBIT.id, url: PORTAL_EXHIBIT.modelUrl });
  return entries.map(({ id, url }) => {
    const out = resolve('public', assetPath(url));
    mkdirSync(dirname(out), { recursive: true });
    return { id, kind: holoKindFor(id), out };
  });
}

const file = join(mkdtempSync(join(tmpdir(), 'musee-models-')), 'manifest.json');
writeFileSync(file, JSON.stringify(manifest(), null, 2));
const result = spawnSync(findBlender(), ['-b', '--factory-startup', '--python-exit-code', '1', '--python', resolve('tools/blender/museum_models.py'), '--', file], {
  stdio: 'inherit'
});
process.exit(result.status ?? 1);
