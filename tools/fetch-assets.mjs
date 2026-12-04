/**
 * Télécharge les textures PBR et l'HDRI (Poly Haven, licence CC0) puis les convertit en .webp.
 * Exécuté une seule fois par un développeur : les fichiers produits sont versionnés dans public/.
 *   node tools/fetch-assets.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

/** Matériau du musée → asset Poly Haven. */
export const TEXTURES = {
  hinoki: 'hinoki_planks',
  concrete: 'concrete_panels',
  granite: 'granite_tile',
  asphalt: 'asphalt_02',
  sidewalk: 'concrete_pavement',
  plaza: 'large_grey_tiles',
  plaster: 'plastered_wall',
  stoneBlocks: 'marble_01'
};
export const HDRI = 'modern_buildings_night';

const MAPS = { albedo: 'Diffuse', normal: 'nor_gl', roughness: 'Rough' };
const OUT = new URL('../public/', import.meta.url);

async function download(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

async function fetchTexture(key, asset) {
  const files = await (await fetch(`https://api.polyhaven.com/files/${asset}`)).json();
  const dir = new URL(`textures/${key}/`, OUT);
  await mkdir(dir, { recursive: true });
  for (const [map, field] of Object.entries(MAPS)) {
    const url = files[field]['1k'].jpg.url;
    const webp = await sharp(await download(url)).webp({ quality: map === 'normal' ? 90 : 82 }).toBuffer();
    await writeFile(new URL(`${map}.webp`, dir), webp);
    console.log(`${key}/${map}.webp  ${(webp.length / 1024).toFixed(0)} Ko  ← ${asset}`);
  }
}

async function fetchHdri() {
  const files = await (await fetch(`https://api.polyhaven.com/files/${HDRI}`)).json();
  const hdr = await download(files.hdri['1k'].hdr.url);
  await mkdir(new URL('env/', OUT), { recursive: true });
  await writeFile(new URL('env/night_city_1k.hdr', OUT), hdr);
  console.log(`env/night_city_1k.hdr  ${(hdr.length / 1024).toFixed(0)} Ko  ← ${HDRI}`);
}

const only = process.argv.slice(2);
for (const [key, asset] of Object.entries(TEXTURES)) if (!only.length || only.includes(key)) await fetchTexture(key, asset);
if (!only.length) await fetchHdri();
await writeFile(
  new URL('textures/CREDITS.md', OUT),
  `# Crédits\n\nTextures et HDRI : [Poly Haven](https://polyhaven.com), licence CC0 (domaine public).\n\n${Object.entries(TEXTURES)
    .map(([k, a]) => `- ${k} : ${a}`)
    .join('\n')}\n- environnement : ${HDRI}\n`
);
