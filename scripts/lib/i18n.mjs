// Traductions maison des textes rédigés en anglais par ForeverDB (le jeu n'en fournit pas de version française).
// Un dictionnaire est un fichier i18n/fr/*.json : { empreinte du texte anglais : texte français }.
// Un texte modifié à la source change d'empreinte : il reste alors en anglais jusqu'à sa nouvelle traduction.
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

export const hashText = (text) => createHash('sha1').update(text).digest('hex').slice(0, 10);

export async function loadDictionary(dir) {
  const entries = new Map();
  let files = [];
  try {
    files = (await readdir(dir)).filter((f) => f.endsWith('.json')).sort();
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  for (const file of files) {
    for (const [key, value] of Object.entries(JSON.parse(await readFile(path.join(dir, file), 'utf8')))) {
      if (entries.has(key) && entries.get(key) !== value) throw new Error(`i18n : ${key} traduit deux fois (${file})`);
      entries.set(key, value);
    }
  }
  const missing = new Map();
  return {
    size: entries.size,
    /** Traduction d'un texte, ou undefined ; les textes sans traduction sont retenus par catégorie. */
    translate(text, category) {
      if (!text) return undefined;
      const found = entries.get(hashText(text));
      if (found === undefined) {
        if (!missing.has(category)) missing.set(category, new Map());
        missing.get(category).set(hashText(text), text);
      }
      return found;
    },
    missing: () => Object.fromEntries([...missing].map(([k, v]) => [k, Object.fromEntries(v)])),
  };
}

// Noms officiels des spécialisations et arbres de talents (client français).
export const SPEC_NAMES = {
  Arms: 'Armes', Fury: 'Fureur', Protection: 'Protection', Holy: 'Sacré', Retribution: 'Vindicte',
  'Beast Mastery': 'Maîtrise des bêtes', Marksmanship: 'Précision', Survival: 'Survie',
  Assassination: 'Assassinat', Combat: 'Combat', Subtlety: 'Finesse', Discipline: 'Discipline', Shadow: 'Ombre',
  Elemental: 'Élémentaire', Enhancement: 'Amélioration', Restoration: 'Restauration', Arcane: 'Arcanes',
  Fire: 'Feu', Frost: 'Givre', Affliction: 'Affliction', Demonology: 'Démonologie', Destruction: 'Destruction',
  Balance: 'Équilibre', 'Feral Combat': 'Combat farouche',
};

/** Variantes de style de jeu des rotations. */
export function rotationName(name) {
  if (name === 'Feral (Cat)') return 'Farouche (félin)';
  const weave = /^(.+) \(melee weave\)$/.exec(name);
  if (weave) return `${SPEC_NAMES[weave[1]] || weave[1]} (avec attaques de mêlée)`;
  return SPEC_NAMES[name];
}

export const PROFESSIONS = {
  Alchemy: 'Alchimie', Blacksmithing: 'Forge', Enchanting: 'Enchantement', Engineering: 'Ingénierie',
  Leatherworking: 'Travail du cuir', Tailoring: 'Couture', Herbalism: 'Herboristerie', Mining: 'Minage',
  Skinning: 'Dépeçage', Cooking: 'Cuisine', 'First Aid': 'Secourisme', Fishing: 'Pêche',
};

export const CLASS_NAMES = {
  Warrior: 'Guerrier', Paladin: 'Paladin', Hunter: 'Chasseur', Rogue: 'Voleur', Priest: 'Prêtre',
  Shaman: 'Chaman', Mage: 'Mage', Warlock: 'Démoniste', Druid: 'Druide',
};
