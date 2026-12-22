import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  bigGains, clampLevel, DUNGEONS, EXTRAS, GATHERING, isWinterVeil, ITEMS, lastAt, nextAt, SLEEPING_BAG, SPELLS, STEPS,
  talentOrder,
} from '../public/lib/leveling.js';
import { dungeonsAt, extrasAt, itemsAt, pointOf, routeFor, stepAt } from '../public/lib/route.js';
import { sourcesFor } from '../public/lib/gear.js';
import { decodeBuild, encodeBuild, MAX_LEVEL, pointsAt, replay, totalPoints } from '../public/lib/talents.js';
import { SCENE_NAMES } from '../public/views/landscape.js';

const json = (name) => JSON.parse(readFileSync(new URL(`../public/data/${name}.json`, import.meta.url), 'utf8'));
const mage = json('mage');
const index = json('index');
const route = routeFor({
  cls: 'mage', spec: 'Frost', race: 'gnome', side: 'a',
  professions: [{ profession: 'Herbalism' }, { profession: 'Mining' }],
});

/** Une suite d'intervalles couvre les niveaux 1 à 60, sans trou ni recouvrement. */
function covers(list) {
  assert.equal(list[0].from, 1);
  assert.equal(list.at(-1).to, MAX_LEVEL);
  list.slice(1).forEach((x, i) => assert.equal(x.from, list[i].to + 1, `après le niveau ${list[i].to}`));
}

test('leveling : une étape et une récolte pour chaque niveau, chacune avec son décor et ses tâches', () => {
  covers(STEPS);
  covers(GATHERING);
  for (const step of STEPS) {
    assert.ok(SCENE_NAMES.includes(step.scene), step.scene);
    assert.ok(step.todo.length, step.zone);
  }
  assert.equal(stepAt(route, 6).zone, 'Kharanos');
  assert.deepEqual([0, 6.4, 99, 'x', ''].map(clampLevel), [1, 6, 60, 1, 1]);
});

test('leveling : les identifiants de tâches sont uniques', () => {
  // « sac » est la même quête sur les deux premières étapes : une case cochée vaut pour les deux.
  const ids = [...STEPS.flatMap((s) => s.todo.map(([id]) => id)), ...EXTRAS.map((x) => x.id), ...SLEEPING_BAG.map(([id]) => id)];
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), ['sac']);
});

test('leveling : les donjons existent sur le site, ouverts à l’Alliance, dans leur tranche de niveaux', () => {
  for (const d of DUNGEONS) {
    const known = index.dungeons.find((x) => x.id === d.id);
    assert.ok(known, `donjon ${d.id}`);
    assert.notEqual(known.side, 'h', known.name);
    assert.ok(d.from >= known.min && d.to <= known.max, `${known.name} : ${d.from}-${d.to} hors de ${known.min}-${known.max}`);
  }
  assert.equal(dungeonsAt(route, 6).now.length, 0);
  assert.equal(dungeonsAt(route, 6).next.id, 3065);
  assert.deepEqual(dungeonsAt(route, 30).now.map((d) => d.id), [90, 2959]);
  assert.equal(dungeonsAt(route, 38).now.at(-1).optional, true);
});

test('leveling : l’ordre des talents est légal et dépense tous les points', () => {
  const order = talentOrder(mage.trees);
  assert.equal(order.length, pointsAt(MAX_LEVEL));
  const { ranks, error } = replay(mage.trees, order);
  assert.equal(error, null);
  assert.equal(totalPoints(decodeBuild(mage.trees, mage.layout, encodeBuild(mage.trees, mage.layout, ranks))), 51);
  const name = (level) => {
    const { talent, rank } = pointOf(mage.trees, order, pointsAt(level) - 1);
    return `${talent.name} ${rank}`;
  };
  assert.deepEqual([10, 20, 28, 40, 60].map(name),
    ['Improved Frostbolt 1', 'Ice Lance 1', 'Ice Shards 5', 'Ice Barrier 1', 'Arcane Concentration 3']);
});

test('leveling : objets à prévoir, sorts et à-côtés selon le niveau', () => {
  for (const item of ITEMS) assert.ok(mage.items[item.id] || (item.name && item.stats), `objet ${item.id}`);
  assert.deepEqual(itemsAt(route, 6).now.map((i) => i.id), [11287]);
  assert.equal(itemsAt(route, 35).now[0].id, 7514);
  assert.equal(lastAt(SPELLS, 7)[0], 6);
  assert.equal(nextAt(SPELLS, 7)[0], 8);
  assert.equal(nextAt(SPELLS, 60), undefined);
  const winter = new Date(2026, 11, 22);
  const summer = new Date(2026, 6, 1);
  assert.deepEqual([winter, new Date(2027, 0, 2), new Date(2027, 0, 3), summer].map(isWinterVeil), [true, true, false, false]);
  assert.ok(extrasAt(route, 6, winter).now.some((x) => x.veil));
  assert.ok(!extrasAt(route, 6, summer).now.some((x) => x.veil));
});

test('leveling : les plus gros gains, un objet par emplacement, sans raid, camp adverse ni butin introuvable', () => {
  const ids = (level) => bigGains(mage, { level, side: 'a' }).map((x) => x.item.id);
  assert.equal(ids(6)[0], 11287); // première baguette
  assert.equal(ids(13)[0], 271095); // dague de la salle des Thanes
  assert.equal(ids(17)[0], 5201); // bâton des Mortemines
  for (let level = 1; level <= MAX_LEVEL; level++) {
    const gains = bigGains(mage, { level, side: 'a' });
    assert.equal(new Set(gains.map((x) => x.key)).size, gains.length);
    gains.forEach((x, i) => {
      assert.ok(i === 0 || gains[i - 1].gain >= x.gain);
      assert.ok(sourcesFor(x.item, 'a').some((s) => 'dQqcve'.includes(s.k)), x.item.name);
      assert.notEqual(x.item.id, 9484); // jambières à 0,02 %
    });
  }
  assert.ok(!bigGains(mage, { level: 13, side: 'a', sources: new Set(['q']) }).some((x) => x.item.id === 271095));
});
