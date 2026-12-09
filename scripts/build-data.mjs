// Convertit data/raw/ en données PvE (donjons et raids) dans public/data/.
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseValueAt, readAssignment } from './lib/lua.mjs';
import { parseTalentPage } from './lib/talent-page.mjs';
import { CLASSES } from './lib/classes.mjs';
import { loadFrench } from './lib/french.mjs';
import { loadDictionary, PROFESSIONS, rotationName, SPEC_NAMES } from './lib/i18n.mjs';
import { translateEffect, translateEnchantSource, translateTip } from './lib/phrases.mjs';
import { translateTooltip } from './lib/tooltips.mjs';
import { capitalByMap, CITY_DUNGEONS, ITEM_SIDES, vendorSide } from './lib/factions.mjs';
import { checkManual, mergeManual } from './lib/manual.mjs';
import { decodeBuild, encodeBuild, replay, spentIn } from '../public/lib/talents.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(ROOT, 'data', 'raw');
const OUT = path.join(ROOT, 'public', 'data');

const french = await loadFrench(RAW);
const dictionary = await loadDictionary(path.join(ROOT, 'i18n', 'fr'));
const names = {
  spell: french.spellByEnglish,
  zone: french.zoneName,
  instance: french.mapByEnglish,
  enchantEffect: french.enchantEffect,
};
// Phrases dont la forme n'est pas reconnue : elles restent en anglais et sont listées à la fin.
const unrecognized = new Map();
function phrase(translate, text, category) {
  if (!text) return undefined;
  const found = translate(text, names);
  if (!found) {
    if (!unrecognized.has(category)) unrecognized.set(category, new Set());
    unrecognized.get(category).add(text);
  }
  return found;
}

const raw = (rel) => readFile(path.join(RAW, rel), 'utf8');
const lua = Object.fromEntries(await Promise.all(
  ['Gear', 'GearFinder', 'GearSources', 'Talents', 'Spells', 'Coach', 'Rotations', 'Loot', 'Dungeons', 'Raids',
    'Enhance', 'Consumables', 'Meta'].map(async (f) => [f, await raw(`foreverdb/${f}.lua`)]),
));

const meta = readAssignment(lua.Meta, 'ns.meta');
const proficiencies = readAssignment(lua.Gear, 'ns.prof');
const gearStats = readAssignment(lua.Gear, 'ns.gear');
// Objets rangés dans au moins un fichier de classe (voir worn-items.json plus bas).
const inClassData = new Set();
const finder = readAssignment(lua.GearFinder, 'ns.gfClass');
const vendors = readAssignment(lua.GearSources, 'ns.gfVendor');
const extras = readAssignment(lua.GearSources, 'ns.gfExtra');
const instanceNames = readAssignment(lua.GearSources, 'ns.gfInst');
const talentTrees = readAssignment(lua.Talents, 'ns.talentTrees');
const talentLayout = readAssignment(lua.Talents, 'ns.talentLayout');
const recommended = readAssignment(lua.Spells, 'ns.builds');
const lootDB = readAssignment(lua.Loot, 'ns.lootDB');
const dungeonInfo = readAssignment(lua.Dungeons, 'ns.dungeons');
const dungeonItems = readAssignment(lua.Dungeons, 'ns.dgItems');
const raidCover = readAssignment(lua.Raids, 'ns.raidCover');
const enchantLadders = readAssignment(lua.Enhance, 'ns.gfEnh');
const enchantInfo = readAssignment(lua.Enhance, 'ns.gfEnhInfo');
const rotationRefs = {
  T: readAssignment(lua.Rotations, 'local T'),
  I: readAssignment(lua.Rotations, 'local I'),
};
const rotations = readAssignment(lua.Rotations, 'ForeverDB_Rotations', rotationRefs);

const coach = new Map();
for (const m of lua.Coach.matchAll(/^ns\.coachData\.profiles\["([^"]+)"\]\s*=\s*/gm)) {
  coach.set(m[1], parseValueAt(lua.Coach, m.index + m[0].length));
}

const itemLines = new Map();
for (const line of readAssignment(lua.GearSources, 'ns.gfItemText').split('\n')) {
  if (line.includes('|')) itemLines.set(parseInt(line, 36), line.trimEnd().split('|'));
}
const rawSources = (fields) => (fields[7] || '').split('~').filter(Boolean).map((s) => s.split('^'));

// Donjons saisis à la main (manual/dungeons.json) : ceux que ForeverDB ne publie pas encore.
const manualDoc = JSON.parse(await readFile(path.join(ROOT, 'manual', 'dungeons.json'), 'utf8'));
const manualErrors = checkManual(manualDoc);
if (manualErrors.length) throw new Error(`manual/dungeons.json :\n- ${manualErrors.join('\n- ')}`);
const manual = mergeManual(manualDoc, {
  itemLines, dungeonInfo, known: new Set(lootDB.inst.filter((i) => i.kind === 'dungeon').map((i) => i.id)),
});
for (const name of manual.report.skipped) console.log(`manual/dungeons.json : ${name} est publié par ForeverDB, saisie ignorée.`);

// Quand plusieurs sorts partagent un nom, celui de la classe (rang 1) puis celui des rotations l'emporte.
for (const spells of Object.values(readAssignment(lua.Spells, 'ns.classSpells'))) {
  for (const [, name, , id] of spells) french.prefer(name, id);
}
for (const cls of Object.values(rotations)) {
  for (const spec of cls.specs) {
    for (const card of spec.cards) {
      for (const step of [...card.single, ...(card.aoe || [])]) if (step.ids?.[0]) french.prefer(step.a, step.ids[0]);
    }
  }
}

// ---------------------------------------------------------------- instances et filtre PvE

const dungeons = [...lootDB.inst.filter((i) => i.kind === 'dungeon' && i.open), ...manual.instances];
const dungeonQuests = new Map();
for (const { id } of dungeons) {
  for (const quest of (dungeonInfo[id]?.q || '').split(' ').filter(Boolean)) {
    if (!dungeonQuests.has(Number(quest))) dungeonQuests.set(Number(quest), id);
  }
}

const PVP_FACTIONS = new Set([
  'The League of Arathor', 'The Defilers', 'Stormpike Guard', 'Frostwolf Clan', 'Silverwing Sentinels',
  'Warsong Outriders', 'Theramore Expeditionary Force', 'Darkspear Raiders',
]);
const pvpVendorItems = new Set(
  lootDB.vend.filter((v) => v.kind === 'pvp').flatMap((v) => v.items.split(';').map((e) => parseInt(e, 10))),
);
const PVE_KINDS = new Set(['d', 'q', 'c', 'R', 'm', 'w', 'o', 'x']);

/** Provenances PvE d'un objet, ou null s'il ne s'obtient qu'en JcJ. */
function pveSources(id, fields) {
  const all = rawSources(fields);
  const isPvp = (p) => p[0] === 'p' || (p[0] === 'r' && PVP_FACTIONS.has(p[3]));
  const pvpReward = pvpVendorItems.has(id) || all.some(isPvp);
  const groups = (fields[2] || '').replace(/p/g, '');
  if (!pvpReward) return { sources: all, groups };
  const sources = all.filter((p) => PVE_KINDS.has(p[0]));
  return sources.length ? { sources, groups: groups.replace(/[ve]/g, '') } : null;
}

const STANDING = ['Haï', 'Hostile', 'Inamical', 'Neutre', 'Amical', 'Honoré', 'Révéré', 'Exalté'];
const SIDES = { a: 'Alliance', h: 'Horde' };
const pct = (v) => (Number(v) > 0 ? ` (${Number(v).toLocaleString('fr-FR')} %)` : '');
// La source nomme « NPC 247231 » les créatures qu'elle n'a pas identifiées.
const creature = (name) => (/^NPC \d+$/.test(name || '') ? 'une créature non identifiée' : name);
const instanceName = (id) =>
  french.mapName(Number(id)) || instanceNames[id]?.split('^')[0] || dungeonInfo[id]?.n || `instance ${id}`;
const bossName = (name) => french.encounterName(name) || creature(name);
// Dernier champ de chaque provenance : sa fiabilité.
const LABELS = { s: 'seen', c: 'clue', f: 'client', k: 'classic', g: 'guide' };

// Champ qui donne la faction (a ou h) des provenances réservées à un camp.
const SIDE_FIELD = { q: 4, V: 3, v: 7 };

function describeSource(p) {
  const source = { k: p[0] === 'V' ? 'v' : p[0], label: LABELS[p.at(-1)] };
  const faction = p[SIDE_FIELD[p[0]]];
  if (SIDES[faction]) source.side = faction;
  switch (p[0]) {
    case 'q': {
      const inst = dungeonQuests.get(Number(p[1]));
      if (inst) Object.assign(source, { k: 'Q', inst });
      const side = SIDES[p[4]] ? ` (${SIDES[p[4]]})` : '';
      const from = Number(p[3]) > 0 ? ` dès le niveau ${p[3]}` : '';
      source.text = `${inst ? `Quête de donjon, ${instanceName(inst)}` : 'Quête'} : ${p[2] || p[1]}${from}${side}`;
      break;
    }
    case 'V': source.text = `Vendu par ${vendors[p[1]]?.split('^')[0] || 'un marchand'}`; break;
    case 'v': source.text = `Vendu par ${p[2] || 'un marchand'}`; break;
    case 'd':
      Object.assign(source, { inst: Number(p[1]), k: p[4] === '1' ? 'r' : 'd' });
      source.text = `${p[2] ? `${bossName(p[2])}, ` : ''}${instanceName(p[1])}${pct(p[3])}`;
      break;
    case 'R': source.text = `Rare : ${creature(p[2])}${pct(p[3])}`; break;
    case 'm': source.text = `Butin sur ${creature(p[2])}${pct(p[3])}`; break;
    case 'c':
      Object.assign(source, { profession: p[1], skill: Number(p[2]) || 1, mats: french.reagents(p[3]) });
      source.text = `Fabriqué : ${PROFESSIONS[p[1]] || p[1]}${Number(p[2]) > 1 ? ` ${p[2]}` : ''}`; break;
    case 'w': source.text = `Butin mondial${Number(p[1]) > 0 ? ` (monstres ${p[1]}-${p[2] || p[1]})` : ''}`; break;
    case 'o': source.text = `Trouvé dans : ${p[1]}`; break;
    case 'x': source.text = `Contenu dans : ${p[2]}`; break;
    case 'r': source.text = `Réputation ${STANDING[p[2]] || ''} : ${french.factionName(p[3]) || p[3]}`; break;
    default: source.text = 'Provenance inconnue';
  }
  // Quand la source ne le dit pas : marchand d'une capitale, ou donjon dont l'entrée est dans une capitale.
  source.side ||= (p[0] === 'V' && capitalByMap.get(Number(vendors[p[1]]?.split('^')[1]))) ||
    CITY_DUNGEONS[source.inst];
  return source;
}

/** Lettre de groupe ForeverDB (filtre « provenances prises en compte ») d'une provenance brute. */
function groupOf(p, source) {
  if (p[0] === 'q') return source.k;
  if (p[0] === 'd') return p[4] === '1' ? 'r' : 'd';
  return { V: 'v', m: 'w', o: 'w', r: 'e' }[p[0]] || p[0];
}

/** Groupes encore ouverts à chaque camp, quand des provenances sont réservées à l'un d'eux. */
function sideGroups(groups, raw, sources) {
  if (!sources.some((s) => s.side)) return undefined;
  const letters = raw.map((p, i) => groupOf(p, sources[i]));
  return Object.fromEntries(['a', 'h'].map((side) => [side, [...groups].filter((group) => {
    const own = sources.filter((_, i) => letters[i] === group);
    return !own.length || own.some((s) => !s.side || s.side === side);
  }).join('')]));
}

function parseExtra(text) {
  if (!text) return undefined;
  const x = {};
  for (const tok of text.split(/\s+/)) {
    if (tok[0] === 'h') x.hit = Number(tok.slice(1));
    else if (tok[0] === 'p') {
      const m = /^p(\d+):([\d.]+):([a-z]+)$/.exec(tok);
      if (m) (x.pct ||= []).push([Number(m[1]), Number(m[2]), m[3]]);
    } else if (tok[0] === 's') {
      x.set = Object.fromEntries([...tok.slice(1).matchAll(/(\w+):([\d.]+)/g)].map((m) => [m[1], Number(m[2])]));
    }
  }
  return x;
}

/** Caractéristiques d'un objet équipable, ou null. */
function statsOf(id) {
  const line = gearStats[id];
  if (!line) return null;
  const [inv, cls, sub, , list = '', dps, armor] = line.split(';');
  const stats = {};
  for (const m of list.matchAll(/(\d+):(-?\d+)/g)) stats[m[1]] = (stats[m[1]] || 0) + Number(m[2]);
  return {
    inv: Number(inv),
    stats,
    dps: (Number(dps) || 0) / 10,
    armor: Number(armor) || 0,
    wand: Number(cls) === 2 && Number(sub) === 19 ? true : undefined,
  };
}

const quality = (id) => {
  const q = dungeonItems[id]?.split('|')[1];
  return q === undefined ? manual.qualities.get(id) : Number(q);
};

function buildItem(id) {
  const base = statsOf(id);
  const fields = itemLines.get(id);
  if (!base || !fields) return null;
  const pve = pveSources(id, fields);
  if (!pve) return null;
  const [, name, , flags = '', side = '', twin = ''] = fields;
  const sources = pve.sources.map(describeSource);
  return {
    id,
    name,
    fr: french.itemName(id, name),
    quality: quality(id),
    ...base,
    groups: pve.groups,
    sideGroups: sideGroups(pve.groups, pve.sources, sources),
    seen: flags.includes('s') || undefined,
    isNew: flags.includes('n') || undefined,
    random: flags.includes('r') || undefined,
    side: side || undefined,
    twin: twin ? Number(twin) : undefined,
    extra: parseExtra(extras[id]),
    sources,
  };
}

// ---------------------------------------------------------------- classes

/** Noms des matériaux des objets fabriqués : identifiant -> { name, fr }. */
function reagentNames(items) {
  const names = {};
  for (const item of Object.values(items)) {
    for (const s of item.sources || []) {
      for (const [id] of s.mats || []) names[id] ||= french.itemLabel(id) || { name: `Objet ${id}` };
    }
  }
  return names;
}

function parseFinder(text) {
  const specs = new Map();
  const pools = {};
  const minScore = {};
  for (const line of text.split('\n')) {
    const [kind, a, b = '', c = '', d, e] = line.trimEnd().split('\t');
    if (kind === 'S') specs.set(a, { index: a, name: b, role: c, style: d, slug: e, weights: {} });
    else if (kind === 'W' && b !== 'pvp') {
      specs.get(a).weights[b] = Object.fromEntries(
        [...c.matchAll(/(\w+)=(-?[\d.]+)/g)].map((m) => [m[1], Number(m[2])]),
      );
    } else if (kind === 'M' && a !== 'pvp') minScore[a] = Number(b);
    else if (kind === 'P') {
      pools[a] = [...b.matchAll(/(\w+):(\w+)/g)].map((m) => [parseInt(m[1], 36), parseInt(m[2], 36)]);
    }
  }
  return { specs: [...specs.values()], pools, minScore };
}

/** Arbres actuels (ForeverDB), complétés par les descriptions et icônes de wowforevertalent.com. */
function buildTrees(token, page) {
  const texts = new Map(page.trees.flatMap((t) => t.talents).map((t) => [t.name, t]));
  return talentTrees[token].map((tree) => ({
    name: tree.name,
    fr: SPEC_NAMES[tree.name],
    talents: tree.talents.map(([name, row, col, max, , entry, gate, , any, all]) => {
      const t = texts.get(name);
      const text = t?.text.length === max && t.text.every(Boolean) ? t.text : undefined;
      const client = french.talent(entry, name);
      // Les valeurs de chaque rang viennent du texte anglais, la phrase officielle du client français.
      const textFr = client && text?.map((rank) =>
        translateTooltip(client.englishTemplate, client.frenchTemplate, rank));
      return {
        name, row, col, max,
        fr: client?.name,
        gate: Math.max(gate, 0),
        any: any.map((i) => i - 1),
        all: all.map((i) => i - 1),
        icon: t?.icon,
        text,
        textFr: textFr?.some(Boolean) ? textFr : undefined,
      };
    }),
  }));
}

const mainTree = (trees, ranks) => {
  const points = trees.map((_, t) => spentIn(ranks, t));
  return points.indexOf(Math.max(...points));
};

// « raid » n'existe pas encore dans la source : il sera repris dès qu'elle en publiera.
const PVE_PURPOSES = new Set(['dungeon', 'raid', 'tank', 'healing']);

function foreverdbBuilds(token, spec, trees) {
  return (recommended[token]?.[spec.name] || [])
    .filter((b) => PVE_PURPOSES.has(b.purpose))
    .map((b) => {
      if (!decodeBuild(trees, talentLayout[token], b.code)) {
        throw new Error(`Build ForeverDB injouable : ${token} ${spec.name} ${b.lv} (${b.title})`);
      }
      return {
        id: `${b.purpose}-${b.lv}`, level: b.lv, purpose: b.purpose, title: b.title,
        titleFr: dictionary.translate(b.title, 'builds'), code: b.code, source: 'foreverdb',
      };
    });
}

/** Variantes PvE de la bêta (wowforever-helper) encore entièrement jouables, rangées par arbre principal. */
function helperVariants(token, trees, report) {
  const where = new Map();
  trees.forEach((tree, t) => tree.talents.forEach((talent, i) => where.set(talent.name, [t, i])));
  const variants = [];
  for (const b of report.builds) {
    if (b.origin !== 'community' || b.mode !== 'endgame' || b.variant !== 'PvE') continue;
    const order = b.order.map((id) => where.get(report.talents[id]?.name));
    if (order.includes(undefined)) continue;
    const { ranks, error } = replay(trees, order);
    if (error) continue;
    const title = b.name.replace(/ \(PvE\)$/, '');
    variants.push({
      tree: mainTree(trees, ranks),
      build: {
        id: b.id, level: 9 + order.length, purpose: 'variant', title,
        titleFr: dictionary.translate(title, 'builds'),
        code: encodeBuild(trees, talentLayout[token], ranks), order, source: 'helper',
        note: `Build de la communauté pendant la bêta (client ${report.dataset.version}).`,
      },
    });
  }
  return variants;
}

/** Vos propres builds : builds/<classe>.json, avec le code copié depuis le calculateur du site ou foreverdb.net. */
async function localBuilds(cls, token, trees) {
  let text;
  try {
    text = await readFile(path.join(ROOT, 'builds', `${cls}.json`), 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT') return [];
    throw e;
  }
  return JSON.parse(text).map((b, n) => {
    const ranks = decodeBuild(trees, talentLayout[token], b.code);
    if (!ranks) throw new Error(`builds/${cls}.json : le code du build « ${b.name} » n'est pas valide`);
    const tree = b.spec ? trees.findIndex((t) => t.name === b.spec) : mainTree(trees, ranks);
    if (tree < 0) throw new Error(`builds/${cls}.json : spécialisation « ${b.spec} » inconnue`);
    const points = [...ranks.values()].reduce((a, c) => a + c, 0);
    return {
      tree,
      build: {
        id: `local-${n}`, level: 9 + points, purpose: 'local', title: b.name, code: b.code,
        source: 'local', note: b.summary,
      },
    };
  });
}

/** Les fiches qui s'affichent pour un niveau entre 10 et 60 (même règle que la page de rotation). */
function reachableCards(cards) {
  const shown = new Set();
  for (let level = 10; level <= 60; level++) shown.add(cards.findLast((c) => c.level <= level) || cards[0]);
  return cards.filter((c) => shown.has(c));
}

const specRotations = (token, spec) =>
  (rotations[token]?.specs || [])
    .filter((s) => (s.base || s.name) === spec.name)
    .map((s) => ({
      name: s.name,
      fr: rotationName(s.name),
      alt: s.name !== spec.name,
      cards: reachableCards(s.cards).map((card) => {
        // Les conseils réservés au jeu en solo n'ont pas leur place en donjon ou en raid.
        const steps = (list = []) => list.filter((st) => st.use !== 'solo').map((st) => ({
          name: st.a, fr: french.spellName(st.ids?.[0]), note: st.n,
          noteFr: dictionary.translate(st.n, 'rotation'),
          talent: st.talent || undefined, once: st.once || undefined, use: st.use,
        }));
        return { level: card.level, source: card.src, single: steps(card.single), aoe: steps(card.aoe) };
      }),
    }));

// {objet, nom, type, effet, niveau requis, …}
const consumableLevels = new Map(readAssignment(lua.Consumables, 'ns.consumables').map((c) => [c[0], c[4]]));

function specCoach(cls, spec) {
  const profile = coach.get(`${cls}-${spec.slug}`);
  if (!profile) return null;
  return {
    brackets: profile.brackets.map((b) => ({
      levels: b.levels,
      sim: b.sim && { dps: b.sim.dps, seconds: b.sim.fight_s },
      prepull: (b.prepull || []).map((p) => ({
        kind: p.kind, name: p.name, fr: prepullName(p), from: p.from, value: p.value,
        // Le classement source propose parfois des objets au-dessus du palier : le site les masque.
        level: p.kind === 'consumable' ? consumableLevels.get(p.id) : undefined,
      })),
      avoid: (b.avoid || []).map((a) => ({ name: a.name, text: a.text, fr: phrase(translateTip, a.text, 'conseils') })),
    })),
    // Les conseils « meilleur consommable » ignorent ce niveau requis : l'onglet consommables les remplace.
    tips: (profile.tips || []).filter((t) => !t.id?.endsWith('-consumable'))
      .map((t) => ({ text: t.text, fr: phrase(translateTip, t.text, 'conseils'), levels: t.levels })),
  };
}

function prepullName(p) {
  if (p.kind === 'consumable') return french.itemName(p.id, p.name);
  if (p.kind === 'pet') return p.name === 'pet' ? 'Familier' : french.spellByEnglish(p.name);
  return french.spellName(p.id);
}

function specEnchants(token, spec) {
  const out = { lvl: {}, raid: {} };
  for (const line of (enchantLadders[token] || '').split('\n')) {
    const [kind, index, profile, body = ''] = line.trimEnd().split('\t');
    if (kind !== 'E' || index !== spec.index || !out[profile]) continue;
    for (const m of body.matchAll(/(\w+)=([^;]+)/g)) {
      out[profile][m[1]] = m[2].split(',').flatMap((entry) => {
        const [key, level] = entry.split('.');
        const info = enchantInfo[key]?.split('|');
        if (!info) return [];
        // La clé désigne l'enchantement : « s<sort> » ou « i<objet> » (renfort d'armure, lunette).
        const id = Number(key.slice(1));
        const fr = key[0] === 's' ? french.spellName(id) : french.itemName(id, info[0]);
        const source = info[2] === 'where it comes from isn\'t known yet'
          ? 'Provenance inconnue'
          : phrase(translateEnchantSource, info[2], 'enchantements') || info[2];
        // Marchand d'un seul camp : l'autre camp reçoit un texte qui ne le cite pas.
        const [, vendor, zone] = /, sold by (.+?) \((.+?)\)/.exec(info[2]) || [];
        const side = vendorSide(vendor, zone);
        const noVendorFor = side === 'a' ? 'de la Horde' : 'de l’Alliance';
        return {
          name: info[0], fr, effect: info[1], effectFr: phrase(translateEffect, info[1], 'effets'), source,
          vendorSide: side, otherSource: side && translateEnchantSource(info[2], names, { noVendorFor }),
          label: LABELS[info[3]], level: parseInt(level, 36),
        };
      });
    }
  }
  return out;
}

await mkdir(OUT, { recursive: true });
// Objets fabricables par un métier (tous les équipements de classe confondus) : la page Guilde en tire les recettes.
const crafts = new Map();
const index = {
  build: meta.build, updated: meta.version.slice(0, 10), cap: meta.cap, raidsOpen: raidCover.opens, classes: [],
};

for (const cls of CLASSES) {
  const token = cls.toUpperCase();
  const report = JSON.parse(await raw(`helper/${cls}.json`));
  const page = parseTalentPage(await raw(`talents/${cls}.html`));
  const { specs, pools, minScore } = parseFinder(finder[token]);

  const items = {};
  const queue = Object.values(pools).flatMap((p) => p.map(([id]) => id));
  while (queue.length) {
    const id = queue.pop();
    if (items[id] !== undefined) continue;
    const item = buildItem(id);
    items[id] = item;
    if (item?.twin) queue.push(item.twin);
  }
  for (const id of Object.keys(items)) if (!items[id]) delete items[id];
  for (const name of Object.keys(pools)) pools[name] = pools[name].filter(([id]) => items[id]);

  const trees = buildTrees(token, page);
  const extraBuilds = [...(await localBuilds(cls, token, trees)), ...helperVariants(token, trees, report)];
  for (const [n, spec] of specs.entries()) {
    const published = foreverdbBuilds(token, spec, trees);
    const others = extraBuilds
      .filter((b) => b.tree === n && !published.some((p) => p.code === b.build.code))
      .map((b) => b.build);
    spec.builds = [...published, ...others];
    spec.rotations = specRotations(token, spec);
    spec.coach = specCoach(cls, spec);
    spec.enchants = specEnchants(token, spec);
  }
  specs.forEach((s) => {
    delete s.index;
    s.fr = SPEC_NAMES[s.name];
  });

  const data = {
    token,
    slug: cls,
    layout: talentLayout[token],
    dualWieldAt: proficiencies[token]?.dw,
    shields: Boolean(proficiencies[token]?.armor?.[6]),
    talentTextVersion: page.version,
    specs,
    minScore,
    pools,
    items,
    trees,
    reagents: reagentNames(items),
  };
  await writeFile(path.join(OUT, `${cls}.json`), JSON.stringify(data));
  for (const id of Object.keys(items)) inClassData.add(Number(id));
  for (const item of Object.values(items)) {
    const craft = (item.sources || []).find((s) => s.profession);
    if (!craft) continue;
    // Le même objet figure dans plusieurs classes : on garde la liste de celles qui peuvent le porter.
    if (crafts.has(item.id)) {
      crafts.get(item.id).classes.push(cls);
      continue;
    }
    crafts.set(item.id, {
      id: item.id, name: item.name, fr: item.fr, profession: craft.profession, skill: craft.skill, side: craft.side,
      inv: item.inv, quality: item.quality, armor: item.armor || undefined, dps: item.dps || undefined,
      stats: item.stats && Object.keys(item.stats).length ? item.stats : undefined, classes: [cls],
    });
  }
  index.classes.push({ slug: cls, specs: specs.map((s) => ({ name: s.name, fr: s.fr, role: s.role })) });
  const talents = trees.flatMap((t) => t.talents);
  const all = Object.values(items);
  console.log(
    `${cls.padEnd(8)} ${all.length} objets PvE (${Math.round((100 * all.filter((i) => i.fr).length) / all.length)} % ` +
      `nommés en français), ${talents.filter((t) => !t.textFr?.every(Boolean)).length} talent(s) décrit(s) en ` +
      `anglais, builds : ${specs.map((s) => s.builds.length).join('/')}`,
  );
}

await writeFile(path.join(OUT, 'crafts.json'),
  JSON.stringify([...crafts.values()].sort((a, b) => a.skill - b.skill || a.id - b.id)));

// ---------------------------------------------------------------- donjons

const bossCasts = new Map();
for (const profile of coach.values()) {
  for (const [npc, casts] of Object.entries(profile.bosses || {})) {
    const known = bossCasts.get(Number(npc)) || new Map();
    for (const c of casts) {
      known.set(`${c.name}|${c.cue}`, { name: c.name, fr: french.spellName(c.cast), cue: c.cue, roles: c.roles });
    }
    bossCasts.set(Number(npc), known);
  }
}

/** Fiche d'un objet de butin (équipable ou non). */
function lootItem(id, fallback) {
  const fields = itemLines.get(id);
  const name = dungeonItems[id]?.split('|')[0] || fields?.[1] || fallback?.name;
  if (!name) return null;
  const stats = statsOf(id);
  const equip = stats && stats.inv > 0;
  return {
    id, name, fr: french.itemName(id, name), quality: quality(id) ?? fallback?.quality, ...(equip ? stats : {}),
    equip: equip || undefined, side: ITEM_SIDES[id] || fields?.[4] || undefined,
  };
}

// Format source « objet:taux:origine[:masqué[:butins observés]] » : l'origine dit où l'objet a été vu, et le taux
// n'est mesuré sur Forever que si un nombre de butins l'accompagne. Sinon il vient de WoW Classic.
const parseLoot = (text = '') =>
  text.split(';').filter(Boolean).map((entry) => {
    const [id, chance, src, , kills] = entry.split(':');
    const pct = Number(chance) || undefined;
    return {
      id: Number(id),
      pct,
      label: { f: 'seen', g: 'guide' }[src] || 'classic',
      kills: Number(kills) || undefined,
      classicRate: (pct && !Number(kills)) || undefined,
    };
  });

const dropsHere = (id, inst) =>
  rawSources(itemLines.get(id) || []).some((p) => p[0] === 'd' && Number(p[1]) === inst);

const lootItems = {};
const addItem = (id, fallback) => (lootItems[id] ||= lootItem(id, fallback));

const questRewards = new Map();
for (const [id, fields] of itemLines) {
  if (!pveSources(id, fields)) continue;
  for (const p of rawSources(fields)) {
    const inst = p[0] === 'q' && dungeonQuests.get(Number(p[1]));
    if (!inst || !statsOf(id)) continue;
    const list = questRewards.get(inst) || [];
    list.push({ id, quest: p[2], side: p[4] || undefined, level: Number(p[3]) || undefined });
    questRewards.set(inst, list);
  }
}

const instances = dungeons.map((d) => {
  const [min, max] = d.lv.split('-').map(Number);
  const bosses = d.bosses.map((b) => ({
    npc: b.npc,
    name: b.name,
    fr: french.encounterName(b.encounter || b.name),
    optional: b.optional,
    casts: [...(bossCasts.get(b.npc)?.values() || [])],
    loot: parseLoot(b.loot)
      .filter((l) => addItem(l.id)?.equip)
      // Butin principal : bleu ou mieux, ou objet recensé pour ce donjon qui tombe au moins une fois sur dix.
      .map((l) => ({
        ...l,
        core: lootItems[l.id].quality >= 3 || (l.pct >= 10 && dropsHere(l.id, d.id)) || undefined,
      }))
      .sort((a, b) => Boolean(b.core) - Boolean(a.core) || (b.pct || 0) - (a.pct || 0)),
  }));
  const quests = (questRewards.get(d.id) || []).filter((q) => addItem(q.id)?.equip)
    .sort((a, b) => a.quest.localeCompare(b.quest));
  const zone = dungeonInfo[d.id]?.zone;
  return {
    id: d.id, name: d.name, fr: french.mapName(d.id), min, max, side: CITY_DUNGEONS[d.id],
    zone, zoneFr: french.zoneName(zone), forever: d.forever ? true : undefined, bosses, quests,
    manual: d.manual, orderKnown: d.manual ? d.orderKnown : undefined,
  };
}).sort((a, b) => a.min - b.min || a.max - b.max);

const used = (ids) => Object.fromEntries(ids.map((id) => [id, lootItems[id]]));
const dungeonIds = instances.flatMap((d) => [...d.bosses.flatMap((b) => b.loot), ...d.quests].map((l) => l.id));
await writeFile(path.join(OUT, 'dungeons.json'), JSON.stringify({ instances, items: used([...new Set(dungeonIds)]) }));
index.dungeons = instances.map(({ id, name, fr, min, max, side, zone, zoneFr, forever, bosses }) =>
  ({ id, name, fr, min, max, side, zone, zoneFr, forever, bosses: bosses.length }));

// ---------------------------------------------------------------- raids

const raidIds = [];
const raidText = (text) => dictionary.translate(text, 'raids');
// Capacités dont le nom est partagé par un sort sans rapport (« Breath » désigne aussi la respiration).
const ABILITIES = { Breath: 'Souffle' };
const prepLine = (p) => ({ text: p.t, fr: raidText(p.t), source: p.src });
/** Chaîne de quêtes d'accès : l'objet final et les lieux sont traduits, les titres de quêtes restent tels quels. */
const attunement = (a) => a && {
  ...a,
  fr: french.itemName(a.item, a.n),
  noteFr: raidText(a.note),
  chains: Object.fromEntries(Object.entries(a.chains || {}).map(([side, chain]) => [side, {
    ...chain,
    steps: chain.steps.map((s) => ({ ...s, fr: raidText(s.n), whereFr: raidText(s.where) })),
  }])),
};
const raids = raidCover.raids.map((r) => {
  const classic = lootDB.inst.find((i) => i.id === r.dungeon);
  return {
    key: r.key, name: r.n, fr: french.mapName(r.dungeon) || raidText(r.n), instance: r.dungeon, size: r.size,
    level: r.lv, roles: r.roles, opens: r.opens, lockout: r.lockout, bossNote: r.bossSrc,
    bossNoteFr: raidText(r.bossSrc), attune: attunement(r.attune),
    prep: r.prep.map(prepLine),
    bosses: r.bosses.map((b) => {
      const drops = new Map();
      // Le butin recensé par boss (base Classic) complété par la liste de la page du raid.
      const classicBoss = classic?.bosses.find((c) => c.npc === b.npc || c.name === b.n);
      for (const l of parseLoot(classicBoss?.loot)) if (addItem(l.id)?.equip) drops.set(l.id, l);
      for (const l of b.loot || []) {
        if (addItem(l.id, { name: l.n, quality: l.q })) {
          const classic = l.src === 'classic';
          drops.set(l.id, {
            id: l.id, pct: l.pct, label: classic ? 'classic' : 'seen', classicRate: (classic && l.pct > 0) || undefined,
          });
        }
      }
      // Un objet non équipable peut exister en plusieurs exemplaires : on n'en montre qu'un par camp.
      const names = new Set();
      const loot = [...drops.values()]
        .filter((l) => {
          const item = lootItems[l.id];
          if (item.equip) return true;
          const key = `${item.name}|${item.side || ''}`;
          if (names.has(key)) return false;
          names.add(key);
          return true;
        })
        .sort((a, c) =>
          (lootItems[c.id].quality || 0) - (lootItems[a.id].quality || 0) || (c.pct || 0) - (a.pct || 0));
      raidIds.push(...loot.map((l) => l.id));
      const tips = b.tips && !Array.isArray(b.tips) ? b.tips : undefined;
      return {
        name: b.n, fr: french.encounterName(b.n), npc: b.npc,
        abilities: b.ab?.length ? b.ab.map((a) => ABILITIES[a] || french.spellByEnglish(a) || a) : undefined,
        tips: tips && Object.fromEntries(Object.entries(tips).map(([role, list]) =>
          [role, list.map((text) => raidText(text) || text)])),
        loot,
      };
    }),
  };
});
const generalPrep = raidCover.prep.map(prepLine);
await writeFile(path.join(OUT, 'raids.json'),
  JSON.stringify({ opens: raidCover.opens, prep: generalPrep, raids, items: used([...new Set(raidIds)]) }));
index.raids = raids.map(({ key, name, fr, size, opens, roles, bosses, instance }) =>
  ({ key, name, fr, size, opens, roles, instance, bosses: bosses.length }));

await writeFile(path.join(OUT, 'index.json'), JSON.stringify(index));

// Objets qu'un personnage peut porter sans qu'ils figurent dans les fichiers de classe : sans provenance connue,
// JcJ seulement, ou absents de ForeverDB (manual/worn-items.json). Le bilan les note avec leurs seules
// caractéristiques ; ils ne sont jamais proposés comme amélioration, faute de savoir où les trouver.
const wornDoc = JSON.parse(await readFile(path.join(ROOT, 'manual', 'worn-items.json'), 'utf8'));
const wornItems = {};
for (const key of Object.keys(gearStats)) {
  const id = Number(key);
  const base = statsOf(id);
  // Chemise (4), tabard (19) et objets sans aucune caractéristique ne changent pas le bilan.
  if (inClassData.has(id) || !base || base.inv === 4 || base.inv === 19) continue;
  if (!Object.keys(base.stats).length && !base.armor && !base.dps) continue;
  const label = french.itemLabel(id);
  // Format court : le site complète id, dps, armor et sources (voir addWornItems).
  wornItems[id] = { n: label?.name || `Objet ${id}`, f: label?.fr && label.fr !== label.name ? label.fr : undefined,
    i: base.inv, s: Object.keys(base.stats).length ? base.stats : undefined, d: base.dps || undefined,
    a: base.armor || undefined, w: base.wand };
}
for (const it of wornDoc.items) {
  if (!Number.isInteger(it.id) || !Number.isInteger(it.inv) || !it.name) {
    throw new Error(`manual/worn-items.json : objet ${it.id} incomplet (id, inv et name requis)`);
  }
  if (inClassData.has(it.id) || wornItems[it.id]) continue;
  wornItems[it.id] = { n: it.name, f: it.fr, i: it.inv, s: it.stats, a: it.armor };
}
await writeFile(path.join(OUT, 'worn-items.json'), JSON.stringify(wornItems));
// Les licences et mentions accompagnent les données redistribuées.
for (const [from, to] of [
  ['foreverdb/LICENSE.txt', 'foreverdb-LICENSE.txt'],
  ['foreverdb/NOTICE.txt', 'foreverdb-NOTICE.txt'],
  ['foreverdb/COPYING.txt', 'GPL-3.0.txt'],
  ['helper/LICENSE', 'wowforever-helper-LICENSE.txt'],
]) await copyFile(path.join(RAW, from), path.join(OUT, to));
console.log(
  `${instances.length} donjons, ${raids.length} raids. Données ${meta.build} du ${index.updated} dans public/data/.`,
);

// Ce qui reste en anglais, pour compléter les traductions (voir README).
const missing = dictionary.missing();
for (const [category, texts] of unrecognized) missing[category] = [...texts];
await writeFile(path.join(ROOT, 'data', 'i18n-missing.json'), JSON.stringify(missing, null, 2));
const left = Object.entries(missing).map(([k, v]) => `${k} ${Array.isArray(v) ? v.length : Object.keys(v).length}`);
console.log(left.length
  ? `Textes encore en anglais (data/i18n-missing.json) : ${left.join(', ')}.`
  : 'Tous les textes traduisibles sont en français.');
