// Équipement des persos suivis, lu sur l'API de Blizzard et écrit dans public/data/armory.json.
// Les noms sont dans persos.json, la clé dans BLIZZARD_CLIENT_ID et BLIZZARD_CLIENT_SECRET (secrets du dépôt GitHub).
// Ne fait jamais échouer la mise en ligne : sans clé, sans nom ou sans réponse, le site marche comme avant.
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { accessToken, readCharacter } from './lib/blizzard.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const json = async (file) => JSON.parse(await readFile(path.join(ROOT, file), 'utf8'));
const { GITHUB_ACTIONS, GITHUB_OUTPUT, BLIZZARD_CLIENT_ID: id, BLIZZARD_CLIENT_SECRET: secret } = process.env;
// Dans GitHub Actions, le message s'affiche en tête de la page du workflow.
const say = (level, text) => console.log(GITHUB_ACTIONS ? `::${level}::${text}` : text);

const chars = [];
try {
  const { region = 'eu', persos = [] } = await json('persos.json');
  if (!persos.length) say('notice', 'Armurerie : aucun nom dans persos.json.');
  else if (!id || !secret) say('notice', 'Armurerie : pas de clé Blizzard (BLIZZARD_CLIENT_ID, BLIZZARD_CLIENT_SECRET).');
  else {
    const [{ classes }, token] = [await json('public/data/index.json'), await accessToken(id.trim(), secret.trim())];
    for (const name of persos) {
      try {
        const { char, unread } = await readCharacter(region, name, { token, classes });
        chars.push(char);
        for (const { n, s } of Object.values(char.worn)) console.log(`  ${n} ${s ? JSON.stringify(s) : ''}`);
        if (unread.length) console.log(`  Statistiques non reconnues :\n  ${unread.join('\n  ')}`);
        say('notice', `Armurerie : ${char.name}, niveau ${char.level}, ${char.slots.length} objet${char.slots.length > 1 ? 's' : ''}.`);
      } catch (e) {
        say('warning', `Armurerie : ${name}, ${e.message}`);
      }
    }
  }
} catch (e) {
  say('warning', `Armurerie : ${e.message}`);
}

await mkdir(path.join(ROOT, 'public/data'), { recursive: true });
await writeFile(path.join(ROOT, 'public/data/armory.json'), `${JSON.stringify({ readAt: Date.now(), chars })}\n`);
if (GITHUB_OUTPUT) await appendFile(GITHUB_OUTPUT, `read=${chars.length}\n`);
