import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkManual, mergeManual } from '../scripts/lib/manual.mjs';

const doc = (over = {}) => ({
  dungeons: [{
    map: 9000, name: 'Test Keep', levels: [30, 35], zone: 'Elwynn Forest', bossOrderKnown: false,
    bosses: [
      { name: 'Boss A', npc: 111, loot: [{ id: 1, name: 'Sword', quality: 3 }, { id: 2, name: 'Ring', quality: 3 }] },
      { name: 'Rare B', optional: true, loot: [{ id: 3, name: 'Cloak', quality: 2 }] },
    ],
    quests: [{ id: 4, name: 'Boots', quality: 2, quest: 'Clear It', side: 'h' }],
    ...over,
  }],
});

test('saisie manuelle : le fichier du dépôt est valide', () => {
  const file = JSON.parse(readFileSync(new URL('../manual/dungeons.json', import.meta.url), 'utf8'));
  assert.deepEqual(checkManual(file), []);
});

test('saisie manuelle : les erreurs de saisie sont signalées', () => {
  assert.deepEqual(checkManual(doc()), []);
  assert.match(checkManual(doc({ levels: [40, 30] })).join(), /levels/);
  assert.match(checkManual(doc({ map: undefined })).join(), /map/);
  const twice = doc();
  twice.dungeons[0].bosses[1].name = 'Boss A';
  assert.match(checkManual(twice).join(), /en double/);
  const badItem = doc();
  badItem.dungeons[0].bosses[0].loot.push({ id: 'x', name: '' });
  assert.equal(checkManual(badItem).length, 2);
  assert.match(checkManual(doc({ quests: [{ id: 5, name: 'Hat', quest: 'Q', side: 'x' }] })).join(), /side/);
});

test('saisie manuelle : le butin de la créature anonyme devient du butin de donjon', () => {
  const itemLines = new Map([
    [1, ['1', 'Sword', 'w', 'sn', '', '', '', 'm^111^NPC 111^12.5^s']],
    [2, ['2', 'Ring', 'wv', 'sn', '', '', '', 'm^111^NPC 111^^s~V^42^s']],
    [4, ['4', 'Boots', 'q', 'sn', '', '', '', 'q^77^Clear It^30^^s']],
  ]);
  const dungeonInfo = {};
  const { instances, qualities, report } = mergeManual(doc(), { itemLines, dungeonInfo });

  // Même taux et même fiabilité ; le groupe « butin mondial » disparaît s'il ne reste aucune autre source mondiale.
  assert.equal(itemLines.get(1)[7], 'd^9000^Boss A^12.5^0^s');
  assert.equal(itemLines.get(1)[2], 'd');
  assert.equal(itemLines.get(2)[7], 'd^9000^Boss A^^0^s~V^42^s');
  assert.equal(itemLines.get(2)[2], 'vd');
  // Objet inconnu de ForeverDB : nouvelle ligne, étiquetée « guide ».
  assert.equal(itemLines.get(3)[7], 'd^9000^Rare B^^0^g');
  assert.deepEqual(report, { replaced: 2, added: 1, skipped: [] });

  // Quête rattachée au donjon, camp ajouté quand ForeverDB ne le donne pas.
  assert.equal(dungeonInfo[9000].q, '77');
  assert.equal(itemLines.get(4)[7], 'q^77^Clear It^30^h^s');

  const [inst] = instances;
  assert.equal(inst.lv, '30-35');
  assert.equal(inst.orderKnown, false);
  assert.equal(inst.bosses[0].loot, '1::f;2::f');
  assert.equal(inst.bosses[1].loot, '3::g');
  assert.equal(inst.bosses[1].optional, true);
  assert.equal(qualities.get(3), 2);
});

test('saisie manuelle : ignorée quand ForeverDB publie le donjon', () => {
  const itemLines = new Map();
  const { instances, report } = mergeManual(doc(), { itemLines, dungeonInfo: {}, known: new Set([9000]) });
  assert.equal(instances.length, 0);
  assert.deepEqual(report.skipped, ['Test Keep']);
  assert.equal(itemLines.size, 0);
});
