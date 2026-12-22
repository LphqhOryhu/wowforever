// Équipement des persos lu sur l'armurerie de Blizzard (data/armory.json, écrit par scripts/fetch-armory.mjs).
// Un perso du navigateur suit celui de l'armurerie dès qu'ils ont la même classe et le même nom.
import { cleanChar, cleanWorn, RACES } from './roster.js';

const fold = (name) => String(name || '').normalize('NFC').trim().toLowerCase().replace(/[\s-]+/g, ' ');
const same = (char, found) => char.cls === found.cls && fold(char.name) === fold(found.name);

/** Le perso avec l'équipement, les métiers et le niveau de l'armurerie. Il garde sa spécialisation et ses cases. */
export function withArmory(char, found) {
  const race = found.race || char.race;
  return {
    ...char,
    name: found.name,
    race,
    side: RACES[race]?.[1] || found.side,
    // Le niveau a pu être monté à la main depuis la dernière déconnexion : il ne redescend pas.
    level: Math.max(char.level, found.level),
    professions: found.professions.length ? found.professions : char.professions,
    ids: found.slots.map(([id]) => id),
    slots: found.slots,
    worn: cleanWorn(found.worn),
    stats: null,
    at: found.at,
    from: 'armory',
  };
}

const gearOf = ({ slots, worn }) => JSON.stringify([slots, cleanWorn(worn)]);
/** L'armurerie en sait plus : une déconnexion plus récente, ou la même, lue plus en détail. */
const newer = (found, char) => (found.at ?? 0) > (char.at ?? 0)
  || (found.at === char.at && char.from === 'armory' && gearOf(found) !== gearOf(char));

/** Met à jour les persos déjà reliés, quand l'armurerie en sait plus. Rend la même liste si rien ne change. */
export function syncChars(chars, armory) {
  let changed = false;
  const next = chars.map((char) => {
    const found = armory.find((a) => same(char, a));
    if (!found?.slots.length || !newer(found, char)) return char;
    changed = true;
    return withArmory(char, found);
  });
  return changed ? next : chars;
}

/** Ceux de l'armurerie qu'aucun perso du navigateur ne suit encore. */
export const unlinked = (chars, armory) => armory.filter((a) => !chars.some((c) => same(c, a)));

/** Le perso sans nom qui a la même classe et la même race : c'est lui, il n'est pas encore relié. */
const nameless = (chars, found) =>
  chars.findIndex((c) => !c.name && c.cls === found.cls && (!c.race || !found.race || c.race === found.race));

/** Relie ces persos de l'armurerie : complète celui qui n'a pas de nom, ou en ajoute un nouveau. */
export function adopt(chars, armory, classes) {
  const list = [...chars];
  for (const found of armory) {
    const at = nameless(list, found);
    if (at >= 0) list[at] = withArmory(list[at], found);
    else list.push(cleanChar({ ...found, from: 'armory' }, classes));
  }
  return list.filter(Boolean);
}
