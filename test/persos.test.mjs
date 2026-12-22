import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assign, parseExport } from '../public/lib/character.js';
import { CLASS_PATHS } from '../public/lib/class-path.js';
import {
  CRAFT_TASKS, craftPicks, LEATHER_STEPS, materialsFor, rankAt, skillCap, stepsLeft,
} from '../public/lib/crafting.js';
import { aimedSources, dropChance, rankSlot, reachableFor, SLOTS, sourcesFor } from '../public/lib/gear.js';
import { HORDE_DUNGEONS, HORDE_EXTRAS, HORDE_LIBRARY, HORDE_SLEEPING_BAG } from '../public/lib/horde.js';
import {
  cleanChar, decodeChar, encodeChar, mergeChars, raceKey, RACES, shareHash, withImport,
} from '../public/lib/roster.js';
import {
  chainsAt, dungeonsAt, extrasAt, pointOf, routeFor, skinningFor, stepAt, talentPlan, tasksAt,
} from '../public/lib/route.js';
import { encodeBuild, levelingPath, MAX_LEVEL, pointsAt, preferredPurpose, replay } from '../public/lib/talents.js';
import { SCENE_NAMES } from '../public/views/landscape.js';

const json = (name) => JSON.parse(readFileSync(new URL(`../public/data/${name}.json`, import.meta.url), 'utf8'));
const index = json('index');
const char = (fields) => cleanChar(fields, index.classes);
const jobs = (...names) => names.map((profession) => ({ profession }));

const druid = char({
  cls: 'druid', spec: 'Feral Combat', race: 'tauren', level: 32, professions: jobs('Leatherworking', 'Skinning'),
});
const paladin = char({
  cls: 'paladin', spec: 'Protection', race: 'undead', level: 23, professions: jobs('Mining', 'Herbalism'),
});
const shaman = char({
  cls: 'shaman', spec: 'Enhancement', race: 'tauren', level: 16, professions: jobs('Herbalism', 'Skinning'),
});
const hunter = char({
  cls: 'hunter', spec: 'Beast Mastery', race: 'skyborne', side: 'h', level: 12, professions: jobs('Skinning'),
});

test('persos : une fiche sûre à partir de n’importe quelles données', () => {
  assert.equal(char({ cls: 'pirate' }), null);
  assert.equal(char(null), null);
  const c = char({
    cls: 'mage', spec: 'Nope', race: 'gnome', side: 'h', level: 99, name: '<b>x</b>', id: '../x', at: 'hier', stats: [1],
    professions: [{ profession: 'Mining', skill: 999 }, { profession: 'Mining' }, { profession: 'toString' }, null],
    slots: [[11287, 'ranged'], [5, 'poche'], ['5', 'head'], 7], done: ['a', 3],
  });
  assert.equal(c.spec, 'Arcane');
  assert.equal(c.side, 'a'); // un gnome est à l'Alliance
  assert.equal(c.level, 60);
  assert.equal(c.name, '');
  assert.match(c.id, /^[a-z0-9]{4,12}$/);
  assert.deepEqual(c.professions, [{ profession: 'Mining', skill: null }]);
  assert.deepEqual([c.ids, c.slots, c.stats, c.at, c.done], [[11287], [[11287, 'ranged']], null, null, ['a']]);
  assert.deepEqual(['Morte-vivante', 'Réprouvé', 'Night Elf', 'Éolide', 'Taurène', 'Murloc'].map(raceKey),
    ['undead', 'undead', 'nightelf', 'skyborne', 'tauren', null]);
});

test('persos : le lien recrée les mêmes personnages, sans dépasser ce qu’une fiche accepte', () => {
  const worn = { ...druid, name: 'Sabot-Noir', ids: [252455, 3235], slots: [[252455, 'head'], [3235, 'finger']] };
  worn.professions = [{ profession: 'Leatherworking', skill: 163 }, { profession: 'First Aid', skill: 40 }];
  const params = new URLSearchParams(shareHash([worn, hunter]).split('?')[1]);
  const [first, second] = params.getAll('p').map((text) => decodeChar(text, index.classes));
  for (const key of ['name', 'cls', 'spec', 'race', 'side', 'level', 'professions', 'ids', 'slots']) {
    assert.deepEqual(first[key], worn[key], key);
    assert.deepEqual(second[key], hunter[key], key);
  }
  assert.equal(encodeChar(second), encodeChar(hunter));
  assert.equal(decodeChar('n’importe quoi', index.classes), null);
});

test('persos : un personnage déjà connu est mis à jour, les autres s’ajoutent', () => {
  const mine = {
    ...druid, done: ['h-str1'], ids: [3235], slots: [[3235, 'finger']],
    professions: [{ profession: 'Leatherworking', skill: 150 }],
  };
  const fresh = { ...druid, id: 'autre1', name: 'Sabot', level: 34, professions: jobs('Leatherworking') };
  const [updated, added, ...rest] = mergeChars([mine], [fresh, paladin]);
  assert.equal(rest.length, 0);
  assert.deepEqual([updated.id, updated.name, updated.level, updated.done, updated.ids],
    [druid.id, 'Sabot', 34, ['h-str1'], [3235]]);
  assert.equal(updated.professions[0].skill, 150);
  assert.equal(added, paladin);
});

test('persos : import en jeu dans une fiche, refusé pour une autre classe', () => {
  const text = '252455 277204 0 0 252450 0 0 0 0 0 3235 0 0 0 0 13045 0 0 0;1,2,3,4,5,6,7,8,9,10;33;' +
    'Travail du cuir=163,Cuisine=80;Sabotdru;DRUID|Horde|Tauren';
  const got = withImport(druid, parseExport(text), 123);
  assert.deepEqual([got.name, got.level, got.race, got.side, got.at, got.id],
    ['Sabotdru', 33, 'tauren', 'h', 123, druid.id]);
  assert.deepEqual(got.professions, [{ profession: 'Leatherworking', skill: 163 }, { profession: 'Cooking', skill: 80 }]);
  assert.deepEqual(got.slots.slice(0, 2), [[252455, 'head'], [277204, 'neck']]);
  assert.deepEqual(char(got).slots, got.slots);
  assert.throws(() => withImport(paladin, parseExport(text), 1), /autre classe/);
  assert.throws(() => withImport(druid, parseExport('rien'), 1), /Aucun objet/);
});

test('route : chaque race a une route complète, du niveau 1 au niveau 60', () => {
  for (const [race, [, side]] of Object.entries(RACES)) {
    for (const camp of side ? [side] : ['a', 'h']) {
      const { steps } = routeFor(char({ cls: 'warrior', race, side: camp }));
      assert.equal(steps[0].from, 1);
      assert.equal(steps.at(-1).to, MAX_LEVEL);
      steps.slice(1).forEach((s, i) => assert.equal(s.from, steps[i].to + 1, `${race} après ${steps[i].to}`));
      for (const s of steps) {
        assert.ok(SCENE_NAMES.includes(s.scene), s.scene);
        assert.ok(s.todo.length, `${race} : ${s.zone}`);
        assert.ok(!s.todo.some(([id]) => id.startsWith('mage') || id === 'robe15'), `${s.zone} : tâche de mage`);
      }
    }
  }
  const zone = (c, level = c.level) => stepAt(routeFor(c), level).zone;
  assert.deepEqual([druid, paladin, shaman, hunter].map((c) => zone(c)),
    ['Vallée de Strangleronce', 'Orneval', 'Forêt des Pins argentés', 'Les Tarides']);
  assert.equal(zone(paladin, 12), 'Forêt des Pins argentés');
  assert.equal(zone(paladin, 17), 'Les Tarides');
});

test('route : identifiants uniques, donjons ouverts à la Horde dans leur tranche', () => {
  const route = routeFor(druid);
  const chains = Object.values(CLASS_PATHS).flatMap((p) => p.chains || []);
  // Les étapes communes à plusieurs races ne comptent qu'une fois.
  const steps = Object.keys(RACES).filter((r) => RACES[r][1] !== 'a')
    .flatMap((race) => routeFor({ ...druid, race }).steps.flatMap((s) => s.todo.map(([id]) => id)));
  const ids = [
    ...new Set(steps),
    ...Object.values(CLASS_PATHS).flatMap((p) => p.tasks || []).map((t) => t.id),
    ...chains.flatMap((c) => c.steps.map(([id]) => id)),
    ...CRAFT_TASKS.map((t) => t.id), ...HORDE_EXTRAS.map((x) => x.id),
    ...HORDE_LIBRARY.books.map((b) => b.id), ...HORDE_SLEEPING_BAG.map(([id]) => id),
  ];
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
  for (const d of HORDE_DUNGEONS) {
    const known = index.dungeons.find((x) => x.id === d.id);
    assert.ok(known, `donjon ${d.id}`);
    assert.notEqual(known.side, 'a', known.name);
    assert.ok(d.from >= known.min && d.to <= known.max, `${known.name} : ${d.from} à ${d.to}`);
  }
  assert.deepEqual(dungeonsAt(route, 32).now.map((d) => d.id), [2959, 47, 90]);
});

test('route : tâches, chaînes et à-côtés selon la classe, la race et les métiers', () => {
  const route = routeFor(paladin);
  assert.deepEqual(chainsAt(route, 23).map((c) => c.id), ['aconit', 'sac-de-couchage']);
  assert.ok(!routeFor({ ...paladin, race: 'human', side: 'a' }).chains.some((c) => c.id === 'aconit'));
  assert.ok(tasksAt(routeFor(druid), 32).some((t) => t.id === 'dr-voyage'));
  assert.ok(tasksAt(routeFor(druid), 36).some((t) => t.id === 'm-artisan'));
  assert.ok(!routeFor(shaman).tasks.some((t) => t.id === 'm-artisan'));
  assert.ok(chainsAt(routeFor(shaman), 16).some((c) => c.id === 'eau'));
  assert.ok(!chainsAt(routeFor({ ...shaman, spec: 'Restoration' }), 32).some((c) => c.id === 'cyclone'));
  const bags = extrasAt(route, 23, new Date(2026, 6, 1)).now.map((x) => x.id);
  assert.ok(bags.includes('hb-soie') && !bags.includes('v-orgri'));
  assert.ok(extrasAt(route, 23, new Date(2026, 11, 22)).now.some((x) => x.id === 'v-orgri'));
  assert.equal(routeFor({ ...druid, professions: [] }).gathering, null);
  assert.equal(routeFor(druid).library, HORDE_LIBRARY);
  // Les étapes qu'un donjon sert existent bien dans une chaîne.
  for (const path of Object.values(CLASS_PATHS)) {
    for (const need of path.needs || []) {
      assert.ok(path.chains.some((c) => c.steps.some(([id]) => id === need.step)), need.step);
      assert.ok(HORDE_DUNGEONS.some((d) => d.id === need.dungeon));
    }
  }
  assert.deepEqual([5, 12, 20, 32].map(skinningFor), [1, 20, 100, 160]);
});

test('route : sorts de chaque classe rangés par niveau', () => {
  for (const [cls, path] of Object.entries(CLASS_PATHS)) {
    const levels = path.spells.map(([level]) => level);
    assert.deepEqual(levels, [...new Set(levels)].sort((a, b) => a - b), cls);
  }
});

test('talents : montée point par point, légale, qui retombe sur le build publié à chaque palier', () => {
  for (const { slug } of index.classes) {
    const data = json(slug);
    for (const spec of data.specs) {
      const builds = spec.builds.filter((b) => b.purpose === preferredPurpose(spec.role));
      const segments = levelingPath(data.trees, data.layout, builds);
      for (const { order } of segments) assert.equal(replay(data.trees, order).error, null, `${slug} ${spec.name}`);
      for (const b of builds) {
        const { order } = segments.findLast((s) => s.from <= b.level);
        const { ranks } = replay(data.trees, order.slice(0, pointsAt(b.level)));
        assert.equal(encodeBuild(data.trees, data.layout, ranks), b.code, `${slug} ${spec.name} ${b.level}`);
      }
      for (const level of [1, 9, 10, 35, 59, 60]) {
        assert.equal(talentPlan(data, spec, level).spent.length, pointsAt(level), `${slug} ${spec.name} ${level}`);
      }
    }
  }
  const data = json('druid');
  const plan = talentPlan(data, data.specs.find((s) => s.name === druid.spec), 32);
  assert.equal(plan.respec, undefined);
  const points = plan.spent.map((_, n) => pointOf(data.trees, plan.order, n));
  assert.deepEqual(points.filter((p) => p.talent.max === 1).map((p) => p.talent.fr),
    ['Charge farouche', 'Lacérer', 'Chef de la meute']);
});

test('métiers : le parcours du travail du cuir s’enchaîne et suit les recettes du site', () => {
  const crafts = new Map(json('crafts').map((c) => [c.id, c]));
  assert.equal(LEATHER_STEPS[0].from, 1);
  assert.equal(LEATHER_STEPS.at(-1).to, 300);
  LEATHER_STEPS.slice(1).forEach((s, i) => assert.equal(s.from, LEATHER_STEPS[i].to));
  const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '');
  const classes = ['druid', 'hunter', 'shaman'].map(json);
  let checked = 0;
  for (const s of LEATHER_STEPS.filter((x) => x.item)) {
    assert.equal(crafts.get(s.item)?.fr, s.makes);
    for (const data of classes) {
      const source = data.items[s.item]?.sources.find((x) => x.profession === 'Leatherworking');
      if (!source) continue;
      const known = source.mats.map(([id, n]) => `${n} ${plain(data.reagents[id].fr)}`).sort();
      assert.deepEqual(s.mats.map(([name, n]) => `${n} ${plain(name)}`).sort(), known, s.makes);
      checked++;
      break;
    }
  }
  assert.ok(checked >= 12, `${checked} recettes comparées`);
  // Ce qu'une étape produit sert aux suivantes : on ne l'achète pas.
  // Une étape à cheval sur le plafond du niveau est coupée en deux, sans trou ni doublon.
  const [before, after] = [stepsLeft(LEATHER_STEPS, 140, 150), stepsLeft(LEATHER_STEPS, 150, 300)];
  assert.deepEqual([before[0].from, before.at(-1).to, after[0].from, after.at(-1).to], [140, 150, 150, 300]);
  const all = new Map(materialsFor(stepsLeft(LEATHER_STEPS, 1, 300)));
  assert.equal(all.get('Cuir lourd'), 250);
  assert.equal(all.has('Peau moyenne traitée'), false);
  assert.deepEqual(materialsFor(stepsLeft(LEATHER_STEPS, 110, 125)).map(([, n]) => n), [30, 15, 15, 15]);
  assert.deepEqual([9, 10, 20, 34, 35].map(skillCap), [75, 150, 225, 225, 300]);
  assert.deepEqual([1, 75, 76, 225, 300].map((skill) => rankAt(skill).name),
    ['Apprenti', 'Apprenti', 'Compagnon', 'Expert', 'Artisan']);
});

test('métiers : pièces à fabriquer, à la portée du métier et du niveau', () => {
  const data = json('druid');
  const options = {
    spec: druid.spec, level: 32, side: 'h', profession: 'Leatherworking', skill: 150, sources: aimedSources(),
    reachable: reachableFor(index, 32),
  };
  const picks = craftPicks(data, options);
  assert.equal(new Set(picks.map((p) => p.key)).size, picks.length);
  assert.ok(picks.some((p) => p.key === 'waist' && p.item.id === 252460 && p.rank === 1));
  for (const p of picks) {
    assert.ok(p.usableAt <= 32 && p.source.skill <= 150 && p.source.profession === 'Leatherworking', p.item.name);
  }
  const smith = craftPicks(data, { ...options, skill: 1, profession: 'Blacksmithing' });
  assert.ok(!smith.some((p) => p.key === 'waist'));
});

test('classement : « reachable » écarte le hasard, les chances infimes et les donjons encore fermés', () => {
  assert.equal(dropChance({ text: 'Var’Taka, La cité Submergée (11,11 %)' }), 11.11);
  assert.equal(dropChance({ text: 'Fabriqué : Travail du cuir 150' }), null);
  const reachable = reachableFor(index, 16);
  assert.equal(reachable({ k: 'd', inst: 43, text: 'x' }), true); // Cavernes des Lamentations, dès 15
  assert.equal(reachable({ k: 'd', inst: 230, text: 'x' }), false);
  assert.equal(reachable({ k: 'd', inst: 43, text: 'x (0,02 %)' }), false);
  assert.equal(reachable({ k: 'm', text: 'x' }), false);
  const data = json('shaman');
  const options = { spec: shaman.spec, side: 'h', level: 16, sources: aimedSources(), reachable };
  let count = 0;
  for (const { key } of SLOTS) {
    for (const { item } of rankSlot(data, key, options)) {
      count++;
      assert.ok(sourcesFor(item, 'h').some(reachable), item.name);
    }
  }
  assert.ok(count > 50);
  // Sans l'option, rien ne change pour les pages de classe.
  const everything = rankSlot(data, 'head', { ...options, sources: null, reachable: undefined });
  assert.ok(everything.length > rankSlot(data, 'head', options).length);
  assert.deepEqual(Object.keys(assign(data, [252434]).slots), ['chest']);
});
