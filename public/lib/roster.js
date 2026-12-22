// « Mes persos » : les personnages du joueur. Ils restent dans son navigateur ; un lien les emmène ailleurs.
// Un personnage : { id, name, cls, spec, race, side, level, professions, ids, slots, worn, stats, at, from, done }.
// at et from : date et origine de l'équipement (« armory » pour l'armurerie de Blizzard, sinon l'import en jeu).
// worn : les objets tels que Blizzard les décrit, avec leur bonus aléatoire (format de data/worn-items.json).
import { GAME_SLOTS, PROFESSION_FR, STAT_LABELS } from './character.js';
import { MAX_SKILL } from './guild-rules.js';
import { clampLevel } from './leveling.js';

/** Races : clé -> [nom français, camp]. Les Éolides choisissent leur camp. */
export const RACES = {
  human: ['Humain', 'a'], dwarf: ['Nain', 'a'], nightelf: ['Elfe de la nuit', 'a'], gnome: ['Gnome', 'a'],
  orc: ['Orc', 'h'], undead: ['Réprouvé', 'h'], tauren: ['Tauren', 'h'], troll: ['Troll', 'h'],
  skyborne: ['Éolide', null],
};
// Noms que le jeu donne à la race, sans accents ni majuscules -> clé.
const GAME_RACES = {
  human: 'human', humain: 'human', humaine: 'human', dwarf: 'dwarf', nain: 'dwarf', naine: 'dwarf',
  'night elf': 'nightelf', nightelf: 'nightelf', 'elfe de la nuit': 'nightelf', gnome: 'gnome', orc: 'orc',
  orque: 'orc', undead: 'undead', scourge: 'undead', 'mort-vivant': 'undead', 'morte-vivante': 'undead', reprouve: 'undead',
  reprouvee: 'undead', tauren: 'tauren', taurene: 'tauren', troll: 'troll', trolle: 'troll', trollesse: 'troll',
  skyborne: 'skyborne', eolide: 'skyborne',
};
/** Clé de la race donnée par le jeu ou l'armurerie (« Mort-vivante », « Night Elf »), ou null. */
export const raceKey = (text) =>
  GAME_RACES[String(text || '').normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase()] || null;

/** Les métiers proposés dans la fiche : fabrication et récolte. */
export const MAIN_PROFESSIONS = ['Leatherworking', 'Blacksmithing', 'Tailoring', 'Engineering', 'Enchanting', 'Alchemy',
  'Skinning', 'Herbalism', 'Mining'];

// Un nom complet de Forever, prénom et nom de famille, tient dans 32 caractères.
const NAME = /^\p{L}[\p{L} '’-]{1,31}$/u;
const ID = /^[a-z0-9]{4,12}$/;
const SLOT_KEYS = new Set(Object.values(GAME_SLOTS));
const MAX_ITEMS = 17;
const matches = (text, pattern) => typeof text === 'string' && pattern.test(text);
const newId = () => Math.random().toString(36).slice(2, 10).padEnd(6, '0');

const itemId = (id) => Number.isInteger(id) && id > 0 && id < 10_000_000;

/** Les objets portés décrits par Blizzard, réduits à ce que le site utilise, ou null. */
export function cleanWorn(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const items = Object.entries(raw).filter(([id, w]) => itemId(Number(id)) && typeof w?.n === 'string' && w.i > 0)
    .slice(0, MAX_ITEMS).map(([id, w]) => [id, {
      n: w.n.slice(0, 120), i: Number(w.i),
      ...(w.s && { s: Object.fromEntries(Object.entries(w.s).filter(([k, v]) => k > 0 && Number.isFinite(v))) }),
      ...(w.a > 0 && { a: Number(w.a) }), ...(w.d > 0 && { d: Number(w.d) }), ...(w.w && { w: true }),
    }]);
  return items.length ? Object.fromEntries(items) : null;
}

/**
 * Un personnage sûr à partir de données venues du navigateur, d'un lien ou d'un import, ou null si sa classe est
 * inconnue. classes : la liste des classes de data/index.json.
 */
export function cleanChar(raw, classes) {
  const cls = classes.find((c) => c.slug === raw?.cls);
  if (!cls) return null;
  const race = Object.hasOwn(RACES, raw.race) ? raw.race : null;
  const professions = [];
  for (const p of Array.isArray(raw.professions) ? raw.professions : []) {
    if (!Object.hasOwn(PROFESSION_FR, p?.profession)) continue;
    if (professions.some((x) => x.profession === p.profession)) continue;
    const skill = Number(p.skill);
    professions.push({
      profession: p.profession, skill: Number.isInteger(skill) && skill >= 1 && skill <= MAX_SKILL ? skill : null,
    });
  }
  const slots = (Array.isArray(raw.slots) ? raw.slots : [])
    .filter((x) => Array.isArray(x) && itemId(x[0]) && SLOT_KEYS.has(x[1])).slice(0, MAX_ITEMS);
  const ids = slots.length ? slots.map(([id]) => id)
    : (Array.isArray(raw.ids) ? raw.ids : []).filter(itemId).slice(0, MAX_ITEMS);
  const stats = Array.isArray(raw.stats) && raw.stats.length === STAT_LABELS.length && raw.stats.every(Number.isFinite);
  return {
    id: matches(raw.id, ID) ? raw.id : newId(),
    name: matches(raw.name, NAME) ? raw.name : '',
    cls: cls.slug,
    spec: (cls.specs.find((s) => s.name === raw.spec) || cls.specs[0]).name,
    race,
    side: RACES[race]?.[1] || (raw.side === 'a' ? 'a' : 'h'),
    level: clampLevel(raw.level),
    professions,
    ids,
    slots: slots.length ? slots : null,
    worn: cleanWorn(raw.worn),
    stats: stats ? raw.stats : null,
    at: Number.isFinite(raw.at) ? raw.at : null,
    from: raw.from === 'armory' ? 'armory' : null,
    done: (Array.isArray(raw.done) ? raw.done : []).filter((id) => typeof id === 'string').slice(0, 500),
  };
}

/** Le personnage mis à jour avec un export du jeu (parseExport). Refuse le texte d'une autre classe. */
export function withImport(char, got, at) {
  if (!got.ids.length) throw new Error('Aucun objet trouvé dans le texte collé.');
  if (got.cls && got.cls !== char.cls) throw new Error('Ce texte vient d\'un personnage d\'une autre classe.');
  const race = raceKey(got.race) || char.race;
  return {
    ...char,
    name: got.name || char.name,
    level: got.level || char.level,
    race,
    side: RACES[race]?.[1] || got.side || char.side,
    professions: got.professions.length ? got.professions : char.professions,
    ids: got.ids,
    slots: got.placed ? [...got.placed].map(([id, p]) => [id, p.key]) : null,
    worn: null,
    stats: got.stats,
    at,
    from: null,
  };
}

// Un personnage dans une adresse : champs séparés par « ~ », listes par « _ », paires par « . ».
// classe ~ spécialisation ~ race ~ camp ~ niveau ~ métiers (nom.compétence) ~ nom ~ objets (emplacement.numéro)
export function encodeChar(c) {
  const professions = c.professions.map((p) => (p.skill ? `${p.profession}.${p.skill}` : p.profession)).join('_');
  const items = (c.slots || c.ids.map((id) => [id, ''])).map(([id, key]) => `${key}.${id}`).join('_');
  return [c.cls, c.spec, c.race || '', c.side, c.level, professions, c.name, items].join('~').replace(/~+$/, '');
}

export function decodeChar(text, classes) {
  const [cls, spec, race, side, level, professions = '', name = '', items = ''] = String(text).split('~');
  const pairs = (list) => list.split('_').filter(Boolean).map((x) => x.split('.'));
  const worn = pairs(items).map(([key, id]) => [Number(id), key]);
  return cleanChar({
    cls, spec, race, side, level, name,
    professions: pairs(professions).map(([profession, skill]) => ({ profession, skill })),
    slots: worn, ids: worn.map(([id]) => id),
  }, classes);
}

/**
 * La liste avec ces personnages en plus. Même classe, même race et même nom (ou un nom encore vide) : c'est le même
 * personnage, il est mis à jour en gardant ses cases cochées, et ce que le nouveau ne dit pas (métiers, équipement).
 */
export function mergeChars(chars, incoming) {
  const list = [...chars];
  for (const c of incoming) {
    const at = list.findIndex((x) => x.cls === c.cls && x.race === c.race && (x.name === c.name || !x.name || !c.name));
    if (at < 0) {
      list.push(c);
      continue;
    }
    const old = list[at];
    const { ids, slots, worn, stats, at: date, from } = c.ids.length ? c : old;
    const skillOf = (p) => p.skill ?? old.professions.find((x) => x.profession === p.profession)?.skill ?? null;
    list[at] = {
      ...c, id: old.id, name: c.name || old.name, done: old.done, ids, slots, worn, stats, at: date, from,
      professions: c.professions.length ? c.professions.map((p) => ({ ...p, skill: skillOf(p) })) : old.professions,
    };
  }
  return list;
}

/** L'ancre qui recrée ces personnages ailleurs. Les cases cochées et les statistiques n'y sont pas. */
export const shareHash = (chars) => `#/perso/importer?${new URLSearchParams(chars.map((c) => ['p', encodeChar(c)]))}`;
