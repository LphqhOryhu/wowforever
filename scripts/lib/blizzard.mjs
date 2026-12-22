// Lecture d'un personnage sur l'API officielle de Blizzard (Battle.net), espace « profile-forever ». Elle demande une
// clé gratuite : https://develop.battle.net/access/clients. Un personnage y apparaît à partir du niveau 10, tel qu'il
// était à sa dernière déconnexion.
import { ARMORY_SLOTS, PROFESSION_FR } from '../../public/lib/character.js';
import { raceKey } from '../../public/lib/roster.js';

export const REGIONS = ['eu', 'us', 'kr', 'tw'];
const TOKEN_URL = 'https://oauth.battle.net/token';
const CLASSES = {
  1: 'warrior', 2: 'paladin', 3: 'hunter', 4: 'rogue', 5: 'priest', 7: 'shaman', 8: 'mage', 9: 'warlock', 11: 'druid',
};
const TIMEOUT = 20_000;

// Types d'emplacement et de statistique de l'API -> numéros du jeu, ceux des données du site.
const INVENTORY = {
  HEAD: 1, NECK: 2, SHOULDER: 3, CHEST: 5, WAIST: 6, LEGS: 7, FEET: 8, WRIST: 9, HAND: 10, HANDS: 10, FINGER: 11,
  TRINKET: 12, WEAPON: 13, SHIELD: 14, RANGED: 15, CLOAK: 16, BACK: 16, TWOHWEAPON: 17, ROBE: 20, WEAPONMAINHAND: 21,
  WEAPONOFFHAND: 22, HOLDABLE: 23, THROWN: 25, RANGEDRIGHT: 26, RELIC: 28,
};
const STATS = {
  AGILITY: 3, STRENGTH: 4, INTELLECT: 5, SPIRIT: 6, STAMINA: 7, DEFENSE_SKILL_RATING: 12, DODGE_RATING: 13,
  PARRY_RATING: 14, BLOCK_RATING: 15, HIT_RATING: 31, CRIT_RATING: 32, HASTE_RATING: 36, EXPERTISE_RATING: 37,
  ATTACK_POWER: 38, RANGED_ATTACK_POWER: 39, MANA_REGENERATION: 43, SPELL_POWER: 45, BLOCK_VALUE: 48, EXTRA_ARMOR: 50,
};
// Classe d'objet « arme » et sa sous-classe « baguette ».
const WEAPON = 2;
const WAND = 19;

/** Prénom et nom de famille, en lettres : « Prénom Nom ». */
const FULL_NAME = /^\p{L}[\p{L}'’]*(?:[ -]\p{L}[\p{L}'’]*)+$/u;

/** Adresse d'un personnage : il n'y a pas de royaume dans Forever, le nom complet suffit. Null si le nom est invalide. */
export function profileUrl(region, fullName, part = '', locale = 'en_US') {
  const name = String(fullName ?? '').trim().replace(/\s+/g, ' ').normalize('NFC');
  if (!REGIONS.includes(region) || !FULL_NAME.test(name)) return null;
  const slug = encodeURIComponent(name.toLowerCase().replaceAll(' ', '-'));
  return `https://${region}.api.blizzard.com/profile/wow/character/${slug}${part}` +
    `?namespace=profile-forever-${region}&locale=${locale}`;
}

/** Jeton d'accès, valable un jour. */
export async function accessToken(id, secret, get = fetch) {
  const res = await get(TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (res.status === 400 || res.status === 401) {
    throw new Error('Blizzard refuse la clé : vérifie l\'identifiant et le secret.');
  }
  if (!res.ok) throw new Error(`Blizzard a répondu ${res.status} à la demande d'accès.`);
  const { access_token: token } = await res.json();
  if (!token) throw new Error('Blizzard n\'a pas donné d\'accès.');
  return token;
}

/**
 * Caractéristiques des objets portés, au format de data/worn-items.json : elles servent quand le site ne connaît pas
 * l'objet. Une statistique inconnue est ignorée.
 */
export function wornItems(equipment) {
  const items = {};
  for (const i of equipment?.equipped_items || []) {
    const wand = i?.item_class?.id === WEAPON && i.item_subclass?.id === WAND;
    const inv = wand ? INVENTORY.RANGEDRIGHT : INVENTORY[i?.inventory_type?.type];
    if (!Number.isInteger(i?.item?.id) || !inv || !ARMORY_SLOTS[i.slot?.type] || !i.name) continue;
    const stats = (i.stats || []).filter((s) => STATS[s?.type?.type] && !s.is_negated && Number.isFinite(s.value))
      .map((s) => [STATS[s.type.type], s.value]);
    const dps = Number(i.weapon?.dps?.value) || 0;
    items[i.item.id] = {
      n: i.name, i: inv,
      ...(stats.length && { s: Object.fromEntries(stats) }),
      ...(i.armor?.value > 0 && { a: i.armor.value }),
      ...(dps && { d: Math.round(dps * 10) / 10 }),
      ...(wand && { w: true }),
    };
  }
  return items;
}

const skillOf = (p) => p.skill_points ?? Math.max(0, ...(p.tiers || []).map((t) => t?.skill_points || 0));

/** Spécialisation où le groupe de talents actif a le plus de points, avec le nom qu'elle a sur le site, ou null. */
function specName(specializations, specs) {
  const groups = specializations?.specialization_groups || [];
  const list = (groups.find((g) => g.is_active) || groups[0])?.specializations || [];
  const best = [...list].sort((a, b) => (b.spent_points || 0) - (a.spent_points || 0))[0];
  const name = best?.spent_points > 0 && (best.specialization_name || best.specialization?.name);
  // L'API peut dire « Feral » là où le site dit « Feral Combat ».
  return (name && specs.find((s) => s === name || s.startsWith(name) || name.startsWith(s))) || null;
}

/** Un personnage au format du site (voir public/lib/roster.js), ou null si la classe est inconnue. */
export function toSiteChar({ summary, equipment, professions, specializations }, classes) {
  const cls = classes.find((c) => c.slug === CLASSES[summary?.character_class?.id]);
  if (!cls) return null;
  return {
    name: [summary.name, summary.surname].filter(Boolean).join(' '),
    cls: cls.slug,
    spec: specName(specializations, cls.specs.map((s) => s.name)),
    race: raceKey(summary.race?.name),
    side: summary.faction?.type === 'HORDE' ? 'h' : 'a',
    level: summary.level,
    professions: [...(professions?.primaries || []), ...(professions?.secondaries || [])]
      .map((p) => ({ profession: p.profession?.name, skill: skillOf(p) }))
      .filter((p) => Object.hasOwn(PROFESSION_FR, p.profession) && p.skill > 0),
    slots: (equipment?.equipped_items || [])
      .filter((i) => Number.isInteger(i?.item?.id) && ARMORY_SLOTS[i.slot?.type])
      .map((i) => [i.item.id, ARMORY_SLOTS[i.slot.type]]),
    at: Number(summary.last_login_timestamp) || null,
  };
}

const NOT_FOUND = 'introuvable. Il faut le niveau 10, une déconnexion à ce niveau, et « Community Sites and Apps » ' +
  'autorisé dans la confidentialité du compte Battle.net.';

/** Lit un personnage et ses objets. Les métiers et les talents sont facultatifs : sans eux, le reste est gardé. */
export async function readCharacter(region, fullName, { token, classes, get = fetch }) {
  if (!profileUrl(region, fullName)) throw new Error('nom ou région invalide : écris « Prénom Nom ».');
  const ask = async (part = '', locale = 'en_US') => {
    const res = await get(profileUrl(region, fullName, part, locale), {
      headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(TIMEOUT),
    });
    if (res.status === 404) throw new Error(NOT_FOUND);
    if (!res.ok) throw new Error(`Blizzard a répondu ${res.status}.`);
    return res.json();
  };
  const optional = (part) => ask(part).catch(() => null);
  // L'équipement est demandé en français pour le nom des objets ; le reste se lit sur les noms anglais.
  const equipment = await ask('/equipment', 'fr_FR');
  const char = toSiteChar({
    summary: await ask(),
    equipment,
    professions: await optional('/professions'),
    specializations: await optional('/specializations'),
  }, classes);
  if (!char) throw new Error('classe inconnue du site.');
  return { char, items: wornItems(equipment) };
}
