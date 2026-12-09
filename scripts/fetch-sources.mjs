// Télécharge les sources dans data/raw/.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { readZip } from './lib/zip.mjs';
import { CLASSES } from './lib/classes.mjs';
import { parseTalentPage } from './lib/talent-page.mjs';
import { readAssignment } from './lib/lua.mjs';

const RAW = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'raw');
const FDB = 'https://foreverdb.net/';
const TALENTS = 'https://wowforevertalent.com/';
const WAGO = 'https://wago.tools/';
// Tables du client : en français, et aussi en anglais pour apparier par le nom ou lire les modèles de texte.
const FOREVER_TABLES = {
  ItemSparse: ['enUS', 'frFR'], SpellName: ['enUS', 'frFR'], Spell: ['enUS', 'frFR'], TraitNodeEntry: ['frFR'],
  TraitDefinition: ['frFR'], DungeonEncounter: ['enUS', 'frFR'], Map: ['enUS', 'frFR'], UiMap: ['enUS', 'frFR'],
  Faction: ['enUS', 'frFR'], SpellItemEnchantment: ['enUS', 'frFR'], AreaTable: ['enUS', 'frFR'],
  // Matériaux des recettes : sans texte, une seule langue suffit.
  SpellReagents: ['enUS'],
};
// Noms d'objets que les tables de Forever ne contiennent pas.
const CLASSIC_ERA_TABLES = { ItemSparse: ['enUS', 'frFR'] };
const HELPER = 'https://raw.githubusercontent.com/alsh0083/wowforever-helper/main/';
const FDB_FILES = [
  'Gear', 'GearFinder', 'GearSources', 'Talents', 'Spells', 'Coach', 'Rotations', 'Loot', 'Dungeons', 'Raids',
  'Enhance', 'Consumables', 'Meta',
];

async function get(url, attempt = 1) {
  const res = await fetch(url, { headers: { 'User-Agent': 'forever-gg-importer/0.3' } });
  // Une erreur du serveur est souvent passagère : deux nouveaux essais, de plus en plus espacés.
  if (res.status >= 500 && attempt < 3) {
    await res.body?.cancel();
    await sleep(attempt * 10_000);
    return get(url, attempt + 1);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} sur ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

function verify(buf, sha256, label) {
  const actual = createHash('sha256').update(buf).digest('hex');
  if (actual !== sha256) throw new Error(`Empreinte SHA-256 incorrecte pour ${label} (relancez dans quelques minutes)`);
}

async function save(rel, buf) {
  const file = path.join(RAW, rel);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, buf);
  console.log(`  ${rel} (${Math.round(buf.length / 1024)} Ko)`);
}

console.log('ForeverDB (fichiers de données de l’addon, GPL-3.0 avec attribution)');
const manifestBuf = await get(`${FDB}downloads/addon-manifest.json`);
const manifest = JSON.parse(manifestBuf);
await save('foreverdb/manifest.json', manifestBuf);
for (const name of FDB_FILES) {
  const entry = manifest.data.files.find((f) => f.path === `Data/${name}.lua`);
  if (!entry) throw new Error(`Data/${name}.lua absent du manifeste ForeverDB`);
  const buf = await get(FDB + entry.url);
  verify(buf, entry.sha256, entry.path);
  await save(`foreverdb/${name}.lua`, buf);
}
const zip = await get(FDB + manifest.addon.url);
verify(zip, manifest.addon.sha256, 'ForeverDB.zip');
const files = readZip(zip);
for (const name of ['LICENSE.txt', 'NOTICE.txt', 'COPYING.txt']) {
  const read = files.get(`ForeverDB/${name}`);
  if (!read) throw new Error(`${name} absent de ForeverDB.zip`);
  await save(`foreverdb/${name}`, read());
}

console.log('wowforevertalent.com (descriptions et icônes des talents)');
for (const cls of CLASSES) {
  const buf = await get(`${TALENTS}${cls}/`);
  parseTalentPage(buf.toString('utf8')); // échoue tout de suite si la page a changé de forme
  await save(`talents/${cls}.html`, buf);
  await sleep(1000); // une page par seconde, pour ne pas charger le site
}

console.log('wago.tools (noms et textes du client en français)');

const latestBuild = async (product) => JSON.parse(await get(`${WAGO}api/builds/${product}/latest`)).version;

/** Exports CSV, la voie prévue par wago.tools pour les programmes. Une version déjà téléchargée est réutilisée. */
async function clientTables(version, tables) {
  for (const [table, locales] of Object.entries(tables)) {
    for (const locale of locales) {
      const rel = `wago/${version}/${table}.${locale}.csv`;
      if (existsSync(path.join(RAW, rel))) continue;
      const buf = await get(`${WAGO}db2/${table}/csv?version=${version}&locale=${locale}`);
      if (!/\bID\b/.test(buf.subarray(0, 2000).toString('utf8'))) throw new Error(`${rel} : réponse inattendue`);
      await save(rel, buf);
      await sleep(1000);
    }
  }
}

let forever = readAssignment((await readFile(path.join(RAW, 'foreverdb/Meta.lua'))).toString('utf8'), 'ns.meta').build;
try {
  await clientTables(forever, FOREVER_TABLES);
} catch (e) {
  const latest = await latestBuild('wowf');
  if (latest === forever) throw e;
  console.warn(`  ${e.message} : version ${forever} indisponible, on prend ${latest}`);
  forever = latest;
  await clientTables(forever, FOREVER_TABLES);
}
const classicEra = await latestBuild('wow_classic_era');
await clientTables(classicEra, CLASSIC_ERA_TABLES);
await save('wago/versions.json', Buffer.from(JSON.stringify({ forever, classicEra })));

console.log('wowforever-helper (variantes de builds, MIT)');
await save('helper/LICENSE', await get(`${HELPER}LICENSE`));
for (const cls of CLASSES) {
  // Le rapport du mage s'appelle report.json, les autres report-<classe>.json.
  const remote = cls === 'mage' ? 'report.json' : `report-${cls}.json`;
  await save(`helper/${cls}.json`, await get(`${HELPER}data/${remote}`));
}
console.log('Terminé. Lancez « npm run build ».');
