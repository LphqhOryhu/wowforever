// Noms et textes officiels du client en français (tables exportées par wago.tools).
// Les objets absents des tables de Forever sont repris de Classic Era quand leur nom anglais est identique.
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseCsv } from './csv.mjs';
import { expandReferences } from './tooltips.mjs';

export async function loadFrench(rawDir) {
  const versions = JSON.parse(await readFile(path.join(rawDir, 'wago', 'versions.json'), 'utf8'));

  /** Table lue en Map : identifiant -> ligne. */
  async function table(name, locale, columns, version = versions.forever) {
    const file = path.join(rawDir, 'wago', version, `${name}.${locale}.csv`);
    const rows = parseCsv(await readFile(file, 'utf8'), ['ID', ...columns]);
    return new Map(rows.map((r) => [Number(r.ID), r]));
  }

  /** Correspondance nom anglais -> nom français, par identifiant commun. */
  async function byEnglish(name, column) {
    const [en, fr] = await Promise.all([table(name, 'enUS', [column]), table(name, 'frFR', [column])]);
    const map = new Map();
    for (const [id, row] of en) {
      const translated = fr.get(id)?.[column];
      if (!translated) continue;
      // Parmi les homonymes, on préfère le nom sans précision entre parenthèses.
      const known = map.get(row[column]);
      if (known === undefined || (known.includes('(') && !translated.includes('('))) map.set(row[column], translated);
    }
    return map;
  }

  const [items, itemsEnglish, eraItems, eraEnglish] = await Promise.all([
    table('ItemSparse', 'frFR', ['Display_lang']),
    table('ItemSparse', 'enUS', ['Display_lang']),
    table('ItemSparse', 'frFR', ['Display_lang'], versions.classicEra),
    table('ItemSparse', 'enUS', ['Display_lang'], versions.classicEra),
  ]);
  // Un nom français n'est repris que si le nom anglais de la même table est bien celui qu'on traduit : le jeu peut
  // avoir renommé quelque chose depuis ces tables.
  const matching = (englishTable, frenchTable, id, english) => {
    const same = englishTable.get(id)?.Display_lang.toLowerCase() === english?.toLowerCase();
    return (same && frenchTable.get(id)?.Display_lang) || undefined;
  };
  const [spells, spellsEnglish, descriptions, englishDescriptions, entries, definitions] = await Promise.all([
    table('SpellName', 'frFR', ['Name_lang']),
    table('SpellName', 'enUS', ['Name_lang']),
    table('Spell', 'frFR', ['Description_lang']),
    table('Spell', 'enUS', ['Description_lang']),
    table('TraitNodeEntry', 'frFR', ['TraitDefinitionID']),
    table('TraitDefinition', 'frFR', ['SpellID', 'OverrideName_lang', 'OverrideDescription_lang']),
  ]);
  const [encounters, maps, mapNames, zones, areas, factions, enchants] = await Promise.all([
    byEnglish('DungeonEncounter', 'Name_lang'),
    table('Map', 'frFR', ['MapName_lang']),
    byEnglish('Map', 'MapName_lang'),
    byEnglish('UiMap', 'Name_lang'),
    byEnglish('AreaTable', 'AreaName_lang'),
    byEnglish('Faction', 'Name_lang'),
    byEnglish('SpellItemEnchantment', 'Name_lang'),
  ]);

  // Matériaux de chaque recette (sort -> [[objet, quantité]]). Table absente des téléchargements antérieurs : on
  // s'en passe jusqu'au prochain « npm run fetch ».
  const reagents = new Map();
  const reagentFile = path.join(rawDir, 'wago', versions.forever, 'SpellReagents.enUS.csv');
  if (existsSync(reagentFile)) {
    const slots = [0, 1, 2, 3, 4, 5, 6, 7];
    const rows = parseCsv(await readFile(reagentFile, 'utf8'),
      ['SpellID', ...slots.map((n) => `Reagent_${n}`), ...slots.map((n) => `ReagentCount_${n}`)]);
    for (const r of rows) {
      const list = slots.map((n) => [Number(r[`Reagent_${n}`]), Number(r[`ReagentCount_${n}`])])
        .filter(([id, count]) => id > 0 && count > 0);
      if (list.length) reagents.set(Number(r.SpellID), list);
    }
  }

  // Pour un nom anglais sans identifiant : la traduction la plus fréquente parmi les sorts qui le portent.
  const candidates = new Map();
  for (const [id, row] of spellsEnglish) {
    const translated = spells.get(id)?.Name_lang;
    if (!translated) continue;
    const counts = candidates.get(row.Name_lang) || new Map();
    counts.set(translated, (counts.get(translated) || 0) + 1);
    candidates.set(row.Name_lang, counts);
  }
  const preferred = new Map();

  return {
    versions,
    itemName: (id, english) =>
      matching(itemsEnglish, items, id, english) || matching(eraEnglish, eraItems, id, english),
    /** Nom d'un objet d'après son seul identifiant : français si possible, sinon anglais. */
    itemLabel: (id) => {
      const english = itemsEnglish.get(id)?.Display_lang || eraEnglish.get(id)?.Display_lang;
      return english && { name: english, fr: items.get(id)?.Display_lang || eraItems.get(id)?.Display_lang };
    },
    /** Matériaux de la recette (identifiant du sort), ou undefined. */
    reagents: (spell) => reagents.get(Number(spell)),
    hasReagents: reagents.size > 0,
    spellName: (id) => spells.get(id)?.Name_lang || undefined,
    /** Fait passer ce sort devant les homonymes (sorts de classe, rotations). */
    prefer(english, id) {
      const translated = spells.get(id)?.Name_lang;
      if (translated && spellsEnglish.get(id)?.Name_lang === english && !preferred.has(english)) {
        preferred.set(english, translated);
      }
    },
    spellByEnglish(english) {
      if (preferred.has(english)) return preferred.get(english);
      const counts = candidates.get(english);
      return counts && [...counts].sort((a, b) => b[1] - a[1])[0][0];
    },
    /** Nom et modèles de description d'un talent, d'après son entrée dans l'arbre et son nom anglais. */
    talent(entryId, english) {
      const definition = definitions.get(Number(entries.get(entryId)?.TraitDefinitionID));
      if (!definition) return null;
      const id = Number(definition.SpellID);
      // Talent renommé depuis les tables : seul un sort portant le nouveau nom peut donner la traduction.
      if (!definition.OverrideName_lang && spellsEnglish.get(id)?.Name_lang !== english) {
        return { name: this.spellByEnglish(english) };
      }
      const expand = (source) =>
        expandReferences(source.get(id)?.Description_lang || '', (ref) => source.get(ref)?.Description_lang);
      return {
        name: definition.OverrideName_lang || spells.get(id)?.Name_lang,
        englishTemplate: expand(englishDescriptions),
        frenchTemplate: definition.OverrideDescription_lang || expand(descriptions),
      };
    },
    encounterName: (english) => encounters.get(english),
    mapName: (id) => maps.get(id)?.MapName_lang || undefined,
    mapByEnglish: (english) => mapNames.get(english),
    zoneName: (english) => zones.get(english) || areas.get(english),
    factionName: (english) => factions.get(english),
    enchantEffect: (english) => enchants.get(english),
  };
}
