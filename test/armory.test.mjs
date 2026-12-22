// Équipement lu sur l'armurerie de Blizzard : lecture de l'API (réponses factices) et mise à jour des persos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { adopt, syncChars, unlinked, withArmory } from '../public/lib/armory.js';
import { cleanChar } from '../public/lib/roster.js';
import { assign, dress } from '../public/lib/character.js';
import { accessToken, profileUrl, readCharacter, unreadItems, wornItems } from '../scripts/lib/blizzard.mjs';

const { classes } = JSON.parse(readFileSync(new URL('../public/data/index.json', import.meta.url), 'utf8'));
const item = (id, slot, inventory = 'FINGER', more = {}) =>
  ({ item: { id }, slot: { type: slot, name: slot }, name: `Objet ${id}`, inventory_type: { type: inventory }, ...more });
const stat = (type, value) => ({ type: { type, name: type }, value });
const REPLIES = {
  '': {
    name: 'Sabot', surname: 'Pröud', level: 33, character_class: { id: 11, name: 'Druid' }, race: { id: 6, name: 'Tauren' },
    faction: { type: 'HORDE' }, last_login_timestamp: 1_797_900_000_000,
  },
  '/equipment': { equipped_items: [
    item(3235, 'FINGER_1', 'FINGER', { stats: [stat('STAMINA', 4), stat('MYSTERE', 9), { ...stat('SPIRIT', 1), is_negated: true }] }),
    item(12_989, 'MAIN_HAND', 'TWOHWEAPON', { weapon: { dps: { value: 21.456 } }, stats: [stat('AGILITY', 7)] }),
    item(45, 'SHIRT', 'BODY'), item(99, 'AMMO', 'AMMO'),
  ] },
  '/professions': {
    primaries: [
      { profession: { name: 'Leatherworking' }, tiers: [{ skill_points: 160, max_skill_points: 225 }] },
      { profession: { name: 'Skinning' }, tiers: [{ skill_points: 170, max_skill_points: 225 }] },
    ],
    secondaries: [{ profession: { name: 'First Aid' }, skill_points: 90 }, { profession: { name: 'Archaeology' }, skill_points: 5 }],
  },
  '/specializations': {
    specialization_groups: [
      { is_active: false, specializations: [{ specialization_name: 'Balance', spent_points: 40 }] },
      { is_active: true, specializations: [{ specialization_name: 'Balance', spent_points: 1 }, { specialization_name: 'Feral', spent_points: 23 }] },
    ],
  },
};
/** Faux serveur : rend la réponse prévue pour la partie demandée, ou 404. */
const server = (replies, seen = []) => async (url, options) => {
  const { pathname, searchParams, host } = new URL(url);
  const part = pathname.replace(/^\/profile\/wow\/character\/[^/]+/, '');
  seen.push({
    host, pathname, namespace: searchParams.get('namespace'), locale: searchParams.get('locale'),
    auth: options.headers.Authorization,
  });
  const body = replies[part];
  return new Response(JSON.stringify(body ?? {}), { status: body ? 200 : 404 });
};

test('armurerie : adresse d\'un personnage, sans royaume', () => {
  assert.equal(profileUrl('eu', ' Sabot  Pröud '), 'https://eu.api.blizzard.com/profile/wow/character/sabot-pr%C3%B6ud' +
    '?namespace=profile-forever-eu&locale=en_US');
  for (const bad of [['eu', 'Sabot'], ['eu', '../a b'], ['fr', 'Sabot Pröud'], ['eu', '']]) assert.equal(profileUrl(...bad), null);
});

test('armurerie : une fiche de l\'API devient un perso du site', async () => {
  const seen = [];
  const { char, unread } = await readCharacter('eu', 'Sabot Pröud', { token: 'jeton', classes, get: server(REPLIES, seen) });
  assert.deepEqual(char, {
    name: 'Sabot Pröud', cls: 'druid', spec: 'Feral Combat', race: 'tauren', side: 'h', level: 33,
    professions: [{ profession: 'Leatherworking', skill: 160 }, { profession: 'Skinning', skill: 170 },
      { profession: 'First Aid', skill: 90 }],
    // Ni la chemise ni les munitions.
    slots: [[3235, 'finger'], [12_989, 'mh']], at: 1_797_900_000_000,
    // Une statistique inconnue est ignorée.
    worn: { 3235: { n: 'Objet 3235', i: 11, s: { 7: 4 } }, 12989: { n: 'Objet 12989', i: 17, s: { 3: 7 }, d: 21.5 } },
  });
  assert.deepEqual(unread, []);
  // La même liste d'objets en français, pour leurs noms.
  assert.deepEqual(seen.map((x) => x.locale), ['en_US', 'en_US', 'en_US', 'en_US', 'fr_FR']);
  assert.ok(seen.every((s) => s.host === 'eu.api.blizzard.com' && s.namespace === 'profile-forever-eu' && s.auth === 'Bearer jeton'));
  // Les métiers et les talents peuvent manquer, pas la fiche.
  const { char: partial } = await readCharacter('eu', 'Sabot Pröud', {
    token: 'x', classes, get: server({ '': REPLIES[''], '/equipment': REPLIES['/equipment'] }),
  });
  assert.deepEqual([partial.professions, partial.spec, partial.slots.length], [[], null, 2]);
  await assert.rejects(readCharacter('eu', 'Sabot Pröud', { token: 'x', classes, get: server({}) }), /niveau 10/);
  await assert.rejects(readCharacter('eu', 'Sabot', { token: 'x', classes, get: server(REPLIES) }), /Prénom Nom/);
});

test('armurerie : la clé est échangée contre un jeton, une mauvaise clé est dite clairement', async () => {
  let asked;
  const ok = async (url, options) => {
    asked = { url, ...options };
    return new Response('{"access_token":"abc"}');
  };
  assert.equal(await accessToken('id', 'secret', ok), 'abc');
  assert.equal(asked.headers.Authorization, `Basic ${Buffer.from('id:secret').toString('base64')}`);
  assert.equal(asked.body, 'grant_type=client_credentials');
  await assert.rejects(accessToken('id', 'non', async () => new Response('{}', { status: 401 })), /refuse la clé/);
});

test('armurerie : les persos reliés suivent, les autres attendent un clic', async () => {
  const { char: found } = await readCharacter('eu', 'Sabot Pröud', { token: 'x', classes, get: server(REPLIES) });
  const mine = cleanChar({
    cls: 'druid', spec: 'Restoration', race: 'tauren', level: 32, done: ['h-str1'],
    professions: [{ profession: 'Leatherworking' }, { profession: 'Skinning' }],
  }, classes);
  const mage = cleanChar({ cls: 'mage', race: 'gnome', level: 6 }, classes);
  const chars = [mine, mage];

  // Pas de nom : rien ne change tout seul, le perso est proposé.
  assert.equal(syncChars(chars, [found]), chars);
  assert.deepEqual(unlinked(chars, [found]), [found]);
  const linked = adopt(chars, [found], classes);
  assert.equal(linked.length, 2);
  assert.deepEqual([linked[0].id, linked[0].name, linked[0].spec, linked[0].level, linked[0].done, linked[0].ids, linked[0].from],
    [mine.id, 'Sabot Pröud', 'Restoration', 33, ['h-str1'], [3235, 12_989], 'armory']);
  assert.deepEqual(unlinked(linked, [found]), []);

  // Ensuite il suit, mais seulement ce qui est plus récent. Le niveau monté à la main ne redescend pas.
  assert.equal(syncChars(linked, [found]), linked);
  const later = { ...found, at: found.at + 1000, level: 34, slots: [[3235, 'finger']] };
  assert.deepEqual(syncChars(linked, [later]).map((c) => [c.level, c.ids.length]), [[34, 1], [6, 0]]);
  assert.equal(syncChars([{ ...linked[0], level: 40 }], [later])[0].level, 40);
  const fresh = { ...linked[0], at: found.at + 5000, from: null, ids: [1], slots: null };
  assert.equal(syncChars([fresh], [later])[0], fresh);

  // Un perso inconnu du navigateur est ajouté avec sa spécialisation ; une fiche sans métiers garde les siens.
  const [added] = adopt([], [found], classes);
  assert.deepEqual([added.spec, added.name, added.slots.length, added.from], ['Feral Combat', 'Sabot Pröud', 2, 'armory']);
  assert.equal(withArmory(mine, { ...found, professions: [] }).professions, mine.professions);
});

test('armurerie : un bonus aléatoire est lu, que Blizzard le range dans les statistiques ou les enchantements', () => {
  const bonus = (text, slot) => ({ display_string: text, enchantment_id: 1, enchantment_slot: slot });
  const shoulder = (more) => ({ equipped_items: [item(15_150, 'SHOULDER', 'SHOULDER', { armor: { value: 77 }, ...more })] });
  const read = (more) => wornItems(shoulder(more))[15_150].s;
  const suffix = [bonus('+7 Stamina', { id: 8 }), bonus('+7 Shadow Resistance', { id: 9 })];
  assert.deepEqual(read({ enchantments: suffix }), { 7: 7 });
  assert.deepEqual(read({ stats: [stat('STAMINA', 7)] }), { 7: 7 });
  assert.deepEqual(read({ stats: [stat('STAMINA', 7)], enchantments: suffix }), { 7: 7 });
  assert.deepEqual(read({ stats: [stat('AGILITY', 5)], enchantments: suffix }), { 3: 5, 7: 7 });
  // Un enchantement posé par un joueur ne compte pas comme une statistique de l'objet.
  assert.equal(read({ enchantments: [bonus('+3 Stamina', { id: 0, type: 'PERMANENT' })] }), undefined);
  // Le nom vient de la réponse en français.
  const french = { equipped_items: [{ ...item(15_150, 'SHOULDER'), name: 'Ailettes d\'âme errante de protection' }] };
  assert.equal(wornItems(shoulder({}), french)[15_150].n, 'Ailettes d\'âme errante de protection');
  const strange = shoulder({ enchantments: [bonus('Bonus mystère', { id: 8 })] });
  assert.match(unreadItems(strange, wornItems(strange))[0], /15150.*Bonus mystère/);
});

test('armurerie : la version portée d’un objet à bonus aléatoire sert aux calculs sans toucher au classement', () => {
  const data = JSON.parse(readFileSync(new URL('../public/data/druid.json', import.meta.url), 'utf8'));
  const base = structuredClone(data.items[15_150]);
  const worn = { 15150: { n: 'Ailettes du test', i: 3, s: { 7: 7 }, a: 77 }, 999_999: { n: 'Inconnu', i: 11, s: { 7: 5 } },
    3230: { n: 'Brassards', i: 9, s: { 7: 99 } } };
  const ids = dress(data, null, [15_150, 999_999, 3230], worn);
  assert.deepEqual(ids, [-15_150, 999_999, 3230]);
  assert.deepEqual([data.items[-15_150].fr, data.items[-15_150].stats, data.items[-15_150].id], ['Ailettes du test', { 7: 7 }, -15_150]);
  assert.deepEqual(data.items[15_150], base);
  assert.notDeepEqual(data.items[3230].stats, { 7: 99 });
  assert.deepEqual(assign(data, ids).slots, { shoulder: [-15_150], finger: [999_999], wrist: [3230] });
  assert.deepEqual(dress(data, null, [15_150], null), [15_150]);
});

test('armurerie : la même déconnexion, lue plus en détail, complète un perso déjà relié', () => {
  const found = { name: 'Sabot Pröud', cls: 'druid', race: 'tauren', side: 'h', level: 33, professions: [], at: 5000,
    slots: [[15_150, 'shoulder']], worn: { 15150: { n: 'Ailettes du test', i: 3, s: { 7: 7 } } } };
  const before = cleanChar({ ...found, worn: null, from: 'armory' }, classes);
  const [after] = syncChars([before], [found]);
  assert.deepEqual(after.worn, found.worn);
  const list = [after];
  assert.equal(syncChars(list, [found]), list);
  // Un import en jeu fait à la même date n'est pas remplacé, et des données abîmées sont écartées.
  const game = [{ ...before, from: null }];
  assert.equal(syncChars(game, [found]), game);
  assert.equal(cleanChar({ ...found, worn: { x: { n: 'a', i: 1 }, 5: 'non', 6: { n: 3, i: 1 } } }, classes).worn, null);
});
