// Range l'addon ForeverGG (dossier addon/) dans public/data/ForeverGG.zip, à télécharger depuis le site.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeZip } from './lib/zip-write.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'addon', 'ForeverGG');
const OUT = path.join(ROOT, 'public', 'data');

const names = (await readdir(SRC)).sort();
const files = await Promise.all(names.map(async (name) => ({
  name: `ForeverGG/${name}`, data: await readFile(path.join(SRC, name)),
})));
await mkdir(OUT, { recursive: true });
await writeFile(path.join(OUT, 'ForeverGG.zip'), writeZip(files));
console.log(`public/data/ForeverGG.zip : ${names.join(', ')}`);
