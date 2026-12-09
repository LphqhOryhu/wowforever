import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gearReport, shoppingList } from '../public/lib/character.js';

// Une classe réduite : Force pondérée à 1, quelques objets par emplacement.
const item = (id, inv, str, sources = []) => ({ id, name: `Item ${id}`, inv, stats: { 4: str }, armor: 0, groups: 'dc', sources });
const dungeon = (inst, boss) => [{ k: 'd', inst, text: `${boss}, Donjon ${inst}`, label: 'seen' }];
const craft = (mats) => [{ k: 'c', profession: 'Leatherworking', skill: 100, mats, text: 'Fabriqué', label: 'client' }];
const items = [
  item(1, 1, 10, dungeon(7, 'Boss A')), item(2, 1, 5),
  item(3, 2, 4, craft([[900, 3], [901, 1]])), item(4, 2, 2),
  item(5, 11, 6, dungeon(7, 'Boss B')), item(6, 11, 4, craft([[900, 2]])), item(7, 11, 1),
  item(8, 17, 20, dungeon(8, 'Boss C')), item(9, 17, 10),
  item(10, 12, 0),
];
const data = {
  token: 'WARRIOR',
  specs: [{ name: 'Arms', role: 'Damage', style: '2h', weights: { lvl: { 4: 1 }, raid: { 4: 1 } } }],
  minScore: { lvl: 0.1, raid: 0.1 },
  pools: {
    head: [[1, 10], [2, 10]], neck: [[3, 10], [4, 10]], finger: [[5, 10], [6, 10], [7, 10]],
    '2h': [[8, 10], [9, 10]], trinket: [[10, 10]],
  },
  items: Object.fromEntries(items.map((i) => [i.id, i])),
};
const options = { level: 20, side: 'a', content: 'dungeon' };

test('bilan : note de chaque emplacement et note globale pondérée', () => {
  const slots = { head: [2], neck: [3], finger: [7], '2h': [9] };
  const report = gearReport(data, 'Arms', slots, options);
  const pct = Object.fromEntries(report.rows.map((r) => [`${r.key}${r.pair ?? ''}`, r.pct]));
  // Le bijou sans valeur ne compte pas ; le 2e anneau manquant vaut 0.
  assert.deepEqual(pct, { head: 50, neck: 100, finger0: 17, finger1: 0, weapons: 50 });
  // (5 + 4 + 1 + 0 + 10) / (10 + 4 + 6 + 4 + 20) = 20 / 44
  assert.equal(report.score, 45);
  assert.deepEqual(report.weakest.map((r) => `${r.key}${r.pair ?? ''}`), ['finger1', 'finger0', 'head']);
});

test('bilan : objets à chercher, sans doublon, et matériaux additionnés', () => {
  const report = gearReport(data, 'Arms', { head: [2], neck: [4], finger: [7], '2h': [9] }, options);
  const targets = report.rows.flatMap((r) => r.targets.map((t) => t.item.id));
  assert.deepEqual(targets, [1, 3, 5, 6, 8]);
  const list = shoppingList(report, (it) => it.sources[0]);
  assert.equal(list.count, 5);
  assert.deepEqual(list.instances.map((i) => [i.inst, i.entries.map((e) => e.item.id)]), [[7, [1, 5]], [8, [8]]]);
  assert.deepEqual(list.crafts.map((e) => e.item.id), [3, 6]);
  assert.deepEqual(list.mats, [[900, 5], [901, 1]]);
});

test('bilan : 100 quand on porte le meilleur, et un objet inconnu ne compte pas', () => {
  const full = gearReport(data, 'Arms', { head: [1], neck: [3], finger: [5, 6], '2h': [8] }, options);
  assert.equal(full.score, 100);
  assert.equal(full.rows.every((r) => !r.targets.length), true);
  const opaque = gearReport(data, 'Arms', { head: [1], neck: [3], finger: [5, 6] }, options, { '2h': 1 });
  assert.equal(opaque.rows.find((r) => r.key === 'weapons').unknown, true);
  assert.equal(opaque.score, 100);
});
