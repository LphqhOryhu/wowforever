// Traduction par modèles des phrases chiffrées de ForeverDB (conseils, enchantements) : leurs nombres changent à
// chaque mise à jour, un dictionnaire ne suivrait pas. Chaque fonction renvoie undefined pour une forme inconnue.
// names : { spell(nomAnglais), zone(nomAnglais), instance(nomAnglais), enchantEffect(texteAnglais) }.
import { CLASS_NAMES, PROFESSIONS } from './i18n.mjs';

const number = (v) => v.replace('.', ',');
const levels = (from, to, only) => (only ? `au niveau ${only}` : `aux niveaux ${from} à ${to}`);
const COOLDOWN = { min: 'min', sec: 's' };
const RESOURCES = { Mana: 'points de mana', Rage: 'points de rage', Energy: 'points d’énergie' };
const DAMAGE = { 'auto attacks': 'attaques automatiques', 'Off hand': 'main gauche', Wand: 'baguette', pet: 'familier' };
const STATS = {
  'hit rating': 'toucher', 'crit rating': 'critique', 'haste rating': 'hâte', 'expertise rating': 'expertise',
  Agility: 'Agilité', Strength: 'Force', Intellect: 'Intelligence', Spirit: 'Esprit', Stamina: 'Endurance',
  'attack power': 'puissance d’attaque', 'ranged attack power': 'puissance d’attaque à distance',
  'spell power': 'puissance des sorts', 'spell damage': 'dégâts des sorts', healing: 'soins',
  'mana per 5 sec': 'mana toutes les 5 s', 'spell penetration': 'pénétration des sorts',
};
const PROC_EFFECTS = {
  'Your next damage spell has its mana cost reduced by 100%.':
    'Le coût en mana de ton prochain sort de dégâts est réduit de 100 %.',
};

// « @L » représente « levels 20-29 » ou « level 60 » (trois groupes).
const pattern = (source) =>
  new RegExp(`^${source.replaceAll('@L', '(?:levels (\\d+)-(\\d+)|level (\\d+))')}$`);

const TIPS = [
  [
    pattern("(.+?) \\((\\d+) (min|sec) cooldown\\): the simulator uses it on the pull; it's worth ([\\d.]+)% of your DPS at @L\\."),
    (n, [spell, cd, unit, share, ...l]) =>
      `${n.spell(spell)} (recharge de ${cd} ${COOLDOWN[unit]}) : le simulateur l’utilise à l’engagement ; ` +
      `ce sort apporte ${number(share)} % de ton DPS ${levels(...l)}.`,
  ],
  [
    pattern('(.+?) \\((\\d+) (min|sec) cooldown\\): the simulator uses it on the pull at @L\\.'),
    (n, [spell, cd, unit, ...l]) =>
      `${n.spell(spell)} (recharge de ${cd} ${COOLDOWN[unit]}) : le simulateur l’utilise à l’engagement ${levels(...l)}.`,
  ],
  [
    pattern("(.+?) \\((\\d+) (min|sec) cooldown\\): the simulator uses it right before (.+?); it's worth ([\\d.]+)% of your DPS at @L\\."),
    (n, [spell, cd, unit, next, share, ...l]) =>
      `${n.spell(spell)} (recharge de ${cd} ${COOLDOWN[unit]}) : le simulateur l’utilise juste avant ` +
      `${n.spell(next)} ; ce sort apporte ${number(share)} % de ton DPS ${levels(...l)}.`,
  ],
  [
    pattern('(.+?) \\((\\d+) (min|sec) cooldown\\): the simulator uses it right before (.+?) at @L\\.'),
    (n, [spell, cd, unit, next, ...l]) =>
      `${n.spell(spell)} (recharge de ${cd} ${COOLDOWN[unit]}) : le simulateur l’utilise juste avant ` +
      `${n.spell(next)} ${levels(...l)}.`,
  ],
  [
    pattern('The party buff that helps you most at @L is (.+?) from an? (.+?): \\+([\\d.]+)% DPS in the simulator\\.'),
    (n, [from, to, only, spell, cls, gain]) =>
      `Le buff de groupe le plus utile ${levels(from, to, only)} est ${n.spell(spell)} ` +
      `(${CLASS_NAMES[cls] || cls}) : +${number(gain)} % de DPS dans le simulateur.`,
  ],
  [
    pattern('Where your damage comes from at @L: (.+) \\(simulator: recommended build, best gear for the level, (\\d+) s single-target fight\\)\\.'),
    (n, [from, to, only, list, seconds]) => {
      const parts = list.split(', ').map((part) => {
        const m = /^(.+) (\d+)%$/.exec(part);
        return m && `${DAMAGE[m[1]] || n.spell(m[1])} ${m[2]} %`;
      });
      return parts.every(Boolean) &&
        `Origine de tes dégâts ${levels(from, to, only)} : ${parts.join(', ')} (simulateur : build conseillé, ` +
        `meilleur équipement du niveau, combat de ${seconds} s sur une cible).`;
    },
  ],
  [
    pattern("(.+?) is worth ([\\d.]+)% of your DPS at @L: the simulator's fight without it did that much less damage\\.(?: It kept it on the target (\\d+)% of the time\\.)?"),
    (n, [spell, share, from, to, only, uptime]) =>
      `${DAMAGE[spell] || n.spell(spell)} représente ${number(share)} % de ton DPS ${levels(from, to, only)} : ` +
      'sans ce sort, le combat simulé fait d’autant moins de dégâts.' +
      (uptime ? ` Il est resté actif sur la cible ${uptime} % du temps.` : ''),
  ],
  [
    pattern("Leave (.+?) out of single-target fights at @L: the simulator's (\\d+) s fight did ([\\d.]+)% more damage without it\\."),
    (n, [spell, from, to, only, seconds, gain]) =>
      `N’utilise pas ${n.spell(spell)} sur une cible unique ${levels(from, to, only)} : le combat simulé de ` +
      `${seconds} s fait ${number(gain)} % de dégâts en plus sans ce sort.`,
  ],
  [
    pattern("No simulation for this spec yet: the order here is the site's rotation card for @L, with cooldowns and costs from the Forever client\\."),
    (n, l) =>
      `Pas encore de simulation pour cette spécialisation : l’ordre est celui de la fiche de rotation ${levels(...l)}, ` +
      'avec les recharges et les coûts du client Forever.',
  ],
  [
    pattern('(.+?) has a (\\d+) (min|sec) cooldown(?: and costs (\\d+) (Mana|Rage|Energy))? at @L \\(client data\\): (about once every second or third pull|plan on once per dungeon wing, not per pull)\\.'),
    (n, [spell, cd, unit, cost, resource, from, to, only, advice]) =>
      `${n.spell(spell)} a ${cd} ${COOLDOWN[unit]} de recharge` +
      (cost ? ` et coûte ${cost} ${RESOURCES[resource]}` : '') +
      ` ${levels(from, to, only)} (données du client) : ` +
      (advice.startsWith('about') ? 'environ une fois tous les deux ou trois groupes.' :
        'prévois-le une fois par aile de donjon, pas à chaque groupe.'),
  ],
  [
    pattern("Keep your (.+?) out: without it the simulator's fight does ([\\d.]+)% less damage at @L\\."),
    (n, [pet, loss, ...l]) =>
      `Garde ton ${pet === 'pet' ? 'familier' : n.spell(pet)} invoqué : sans lui, le combat simulé fait ` +
      `${number(loss)} % de dégâts en moins ${levels(...l)}.`,
  ],
  [
    pattern("Mana runs short at @L: in the simulator's (\\d+) s fight you spend ([\\d.]+) s unable to cast\\. Drink between pulls and start full\\."),
    (n, [from, to, only, seconds, idle]) =>
      `Le mana manque ${levels(from, to, only)} : sur les ${seconds} s du combat simulé, tu passes ` +
      `${number(idle)} s sans pouvoir lancer de sort. Bois entre les groupes et commence avec le plein.`,
  ],
  [
    pattern('Use (.+?) when your mana drops under (\\d+)%: that is where the simulator uses it at @L\\.'),
    (n, [spell, share, ...l]) =>
      `Utilise ${n.spell(spell)} quand ton mana passe sous ${share} % : c’est le seuil du simulateur ${levels(...l)}.`,
  ],
  [
    pattern('(.+?) \\(from (.+?)\\): (.+?) Cast (.+?) within (\\d+) sec, before it fades\\. In the simulator it comes ([\\d.]+) times a (\\d+) s fight\\.'),
    (n, [proc, talent, effect, spell, window, times, seconds]) =>
      PROC_EFFECTS[effect] &&
      `${n.spell(proc)} (${n.spell(talent)}) : ${PROC_EFFECTS[effect]} Lance ${n.spell(spell)} dans les ` +
      `${window} s, avant la fin de l’effet. Le simulateur le déclenche ${number(times)} fois par combat de ${seconds} s.`,
  ],
  [
    pattern('(.+?)(?: \\(from (.+?)\\))?: Cast (.+?) within (\\d+) sec, before it fades\\. In the simulator it comes ([\\d.]+) times a (\\d+) s fight\\.'),
    (n, [proc, talent, spell, window, times, seconds]) =>
      `${n.spell(proc)}${talent ? ` (${n.spell(talent)})` : ''} : lance ${n.spell(spell)} dans les ${window} s, ` +
      `avant la fin de l’effet. Le simulateur le déclenche ${number(times)} fois par combat de ${seconds} s.`,
  ],
  [
    pattern('Stat values at level (\\d+) \\(simulator, 1 (.+?) = 1\\): (.+)\\.'),
    (n, [level, unit, list]) => {
      const parts = list.split(', ').map((part) => {
        const m = /^(.+) ([\d.]+)$/.exec(part);
        return m && `${STATS[m[1]] || m[1]} ${number(m[2])}`;
      });
      return parts.every(Boolean) &&
        `Valeur des statistiques au niveau ${level} (simulateur, 1 de ${STATS[unit] || unit} = 1) : ${parts.join(', ')}.`;
    },
  ],
];

/** Conseil ou mise en garde du simulateur. */
export function translateTip(text, names) {
  const spell = (name) => names.spell(name) || name;
  for (const [regex, build] of TIPS) {
    const m = regex.exec(text);
    if (m) return build({ ...names, spell }, m.slice(1)) || undefined;
  }
  return undefined;
}

/**
 * « Enchanting 210: recipe …, sold by … » : où apprendre un enchantement. Avec noVendorFor (« de la Horde »), le
 * marchand cité est tu : il appartient à l'autre camp.
 */
export function translateEnchantSource(text, names, { noVendorFor } = {}) {
  const m = /^(.+?) (\d+): (.+?)(; or Forever's scroll .+)?$/.exec(text);
  if (!m || !PROFESSIONS[m[1]]) return undefined;
  const [, profession, skill, how, scroll] = m;
  let french;
  if (how === 'from a trainer') french = 'chez un maître de métier';
  else if (how === 'learned with the profession') french = 'apprise avec le métier';
  else {
    const r = /^recipe (?:Formula|Pattern|Plans|Schematic): .+?(?:, sold by (.+?) \((.+?)\)|, drops in (.+)|, from the quest (.+))?$/.exec(how);
    if (!r) return undefined;
    const [, vendor, zone, drop, quest] = r;
    french = 'recette';
    if (vendor && noVendorFor) french += ` (aucun marchand ${noVendorFor} indiqué par la source)`;
    else if (vendor) french += ` vendue par ${vendor} (${names.zone(zone) || zone})`;
    else if (drop) french += ` à obtenir dans : ${names.instance(drop) || drop}`;
    else if (quest) french += ` donnée par la quête « ${quest} »`;
    else french += ' (provenance non précisée)';
  }
  return `${PROFESSIONS[profession]} ${skill} : ${french}${scroll ? ' ; ou parchemin de Forever' : ''}`;
}

const EFFECTS = {
  Stamina: 'Endurance', Armor: 'Armure', 'Attack Power': 'Puissance d’attaque', 'Spell Power': 'Puissance des sorts',
  Defense: 'Défense', Strength: 'Force', Agility: 'Agilité', Intellect: 'Intelligence', Spirit: 'Esprit',
  'Weapon Damage': 'Dégâts de l’arme', 'Holy Damage': 'Dégâts du Sacré', 'Nature Damage': 'Dégâts de Nature',
  'Arcane Damage': 'Dégâts des Arcanes', 'Healing Spells': 'Sorts de soins', 'Damage Spells': 'Sorts offensifs',
  'Critical Strike Chance': 'chances de coup critique',
};

/** Effet d'un enchantement : le texte officiel du client, sinon « Statistique +N » traduit morceau par morceau. */
export function translateEffect(text, names) {
  const official = names.enchantEffect(text);
  if (official) return official;
  const parts = text.split(/ and |, /).map((part) => {
    let m = /^(.+?) \+(\d+)$/.exec(part);
    if (m) return EFFECTS[m[1]] && `${EFFECTS[m[1]]} +${m[2]}`;
    m = /^\+(\d+)(%?) (.+)$/.exec(part);
    return m && EFFECTS[m[3]] && `+${m[1]}${m[2] && ' %'} ${EFFECTS[m[3]]}`;
  });
  return parts.every(Boolean) ? parts.join(' et ') : undefined;
}
