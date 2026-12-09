import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armorReduction, kpiDelta, tankKpis } from '../public/lib/tank.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

test('tank : réduction par l\'armure selon le niveau de l\'attaquant (formule de Classic)', () => {
  near(armorReduction(0, 60), 0);
  // Niveau 30 : 1000 / (1000 + 400 + 85 × 30)
  near(armorReduction(1000, 30), 1000 / 3950);
  // Boss de niveau 63 : 1000 / (1000 + 467,5 × 63 − 22167,5)
  near(armorReduction(1000, 63), 1000 / (1000 + 467.5 * 63 - 22167.5));
  near(armorReduction(1e9, 63), 0.75);
});

test('tank : KPI d\'un équipement, scores convertis au niveau 60', () => {
  const items = [
    { stats: { 7: 20, 13: 12, 12: 10, 3: 40 }, armor: 300 }, // endurance, esquive, défense, agilité
    { stats: { 4: 15, 31: 10, 32: 14, 37: 5 }, armor: 100 }, // force, toucher, critique, expertise
  ];
  const k = tankKpis(items, { attackerLevel: 30 });
  near(k.hp, 200);
  near(k.armor, 400);
  near(k.dodge, 40 / 20 + 12 / 12 + 10 * 0.04);
  near(k.miss, 0.4);
  near(k.avoidance, 3.4 + 0.4);
  near(k.critTaken, 0.4);
  near(k.ap, 30);
  near(k.hit, 1);
  near(k.crit, 2 + 1);
  near(k.expertise, 2);
  const reduction = 400 / (400 + 400 + 85 * 30);
  near(k.reduction, 100 * reduction);
  near(k.ehp, 200 / (1 - reduction));
  near(k.taken, 100 * (1 - 0.038) * (1 - reduction));
});

test('tank : la base nue s\'ajoute, et une variation se lit objet contre objet', () => {
  const base = { hp: 1000, armor: 50, dodge: 5 };
  const helm = { stats: { 7: 10 }, armor: 100 };
  const better = { stats: { 7: 15, 13: 24 }, armor: 120 };
  const k = tankKpis([helm], { attackerLevel: 40, base });
  near(k.hp, 1100);
  near(k.armor, 150);
  near(k.dodge, 5);
  const d = kpiDelta([helm], helm, better, { attackerLevel: 40, base });
  near(d.hp, 50);
  near(d.armor, 20);
  near(d.dodge, 2);
  assert.ok(d.taken < 0 && d.ehp > 0);
});

test('tank : menace, temps de survie et régénération face à un ennemi plus fort', async () => {
  const { tankKpis: kpis } = await import('../public/lib/tank.js');
  const gear = [{ stats: { 7: 50, 4: 20, 31: 30, 37: 10, 46: 10 }, armor: 0 }];
  const same = kpis(gear, { attackerLevel: 30, playerLevel: 30, base: { hp: 500, ap: 60 }, dps: 20 });
  near(same.hp, 1000);
  near(same.ap, 100);
  // Même niveau : raté 5 % − 3 % de toucher, esquive et parade 5 % − 4 × 0,25 % d'expertise.
  near(same.landed, 100 - 2 - 4 - 4);
  near(same.dealt, (100 / 14) * 0.9);
  near(same.incoming, 18);
  near(same.regen, 10);
  // Aucun évitement ni armure : 20 dégâts/s, moins 2 PV/s de régénération.
  near(same.survival, 1000 / 18);
  // Boss trois niveaux au-dessus : il touche plus et rate moins nos attaques.
  const boss = kpis(gear, { attackerLevel: 33, playerLevel: 30, base: { hp: 500, ap: 60 }, dps: 20 });
  near(boss.landed, 100 - 5 - 5.5 - 13);
  assert.ok(boss.dealt < same.dealt);
  // Une arme ajoute son DPS ; une arme à distance ne compte pas.
  const armed = kpis([...gear, { inv: 17, dps: 10, stats: {} }, { inv: 15, dps: 50, stats: {} }],
    { attackerLevel: 30, playerLevel: 30, base: { hp: 500, ap: 60 }, dps: 20 });
  near(armed.weaponDps, 10);
  near(armed.dealt, (10 + 100 / 14) * 0.9);
});

test('indice tank : l\'équipement idéal vaut 100 et respecte paires et armes', async () => {
  const { optimizeWeapons, tankIndex, COMPONENTS } = await import('../public/lib/tank.js');
  const it = (id, stats, armor = 0) => ({ id, stats, armor });
  const choices = {
    head: [it(1, { 7: 10 }), it(2, { 7: 20 })],
    finger: [it(3, { 7: 5 }), it(4, { 7: 8 }), it(5, { 7: 1 })],
    '2h': [it(6, { 4: 30 })],
    mh: [it(7, { 4: 10 })],
    oh: [it(8, { 7: 30 })],
  };
  const value = (items) => items.reduce((sum, i) => sum + (i.stats[7] || 0), 0);
  const best = optimizeWeapons(choices, {}, value, 3);
  assert.deepEqual(best.gear.head.map((i) => i.id), [2]);
  assert.deepEqual(best.gear.finger.map((i) => i.id).sort(), [3, 4]);
  // L'endurance est en main gauche : l'ensemble main droite + main gauche l'emporte sur la deux mains.
  assert.equal(best.gear['2h'], undefined);
  assert.deepEqual(best.gear.oh.map((i) => i.id), [8]);

  const weights = Object.fromEntries(COMPONENTS.map(([k, , w]) => [k, w]));
  const options = { attackerLevel: 30, playerLevel: 30, base: { hp: 500, ap: 60 }, dps: 20 };
  const worn = { head: [choices.head[0]] };
  const index = tankIndex(choices, worn, options, weights);
  near(index.scoreOf(Object.values(index.ideal.gear).flat()), 100);
  assert.ok(index.score < 100 && index.score > 0);
});

test('indice tank : les dégâts subis comptent à l\'envers (le minimum vaut 1)', async () => {
  const { componentRatio } = await import('../public/lib/tank.js');
  near(componentRatio('incoming', { incoming: 20 }, 10), 0.5);
  near(componentRatio('incoming', { incoming: 10 }, 10), 1);
  near(componentRatio('dealt', { dealt: 5 }, 10), 0.5);
  assert.equal(componentRatio('dealt', { dealt: 5 }, 0), null);
});

test('bilan tank : note globale de l\'indice et note de chaque emplacement', async () => {
  const { tankIndex, tankReport, COMPONENTS } = await import('../public/lib/tank.js');
  const it = (id, stats) => ({ id, stats, armor: 0 });
  const choices = { head: [it(1, { 7: 10 }), it(2, { 7: 20 })], neck: [it(3, { 7: 5 })], finger: [], '2h': [], mh: [], oh: [] };
  const weights = Object.fromEntries(COMPONENTS.map(([k, , w]) => [k, w]));
  const options = { attackerLevel: 30, playerLevel: 30, base: { hp: 500, ap: 60 }, dps: 20 };
  const worn = { head: [choices.head[0]], neck: [choices.neck[0]] };
  const index = tankIndex(choices, worn, options, weights);
  const report = tankReport(index, worn, index.ideal.gear);
  assert.equal(report.score, Math.round(index.score));
  const head = report.rows.find((r) => r.key === 'head');
  assert.deepEqual(head.targets.map((t) => t.item.id), [2]);
  assert.ok(head.pct > 0 && head.pct < 100);
  const neck = report.rows.find((r) => r.key === 'neck');
  assert.equal(neck.pct, 100);
  assert.deepEqual(neck.targets, []);
  assert.deepEqual(report.weakest.map((r) => r.key), ['head']);
});

test('améliorations tank : un objet par emplacement, du plus gros gain au plus petit', async () => {
  const { tankIndex, tankUpgrades, COMPONENTS } = await import('../public/lib/tank.js');
  const it = (id, stats) => ({ id, stats, armor: 0 });
  const choices = {
    head: [it(1, { 7: 10 }), it(2, { 7: 20 }), it(4, { 7: 15 })], neck: [it(3, { 7: 5 })], finger: [], '2h': [], mh: [], oh: [],
  };
  const weights = Object.fromEntries(COMPONENTS.map(([k, , w]) => [k, w]));
  const options = { attackerLevel: 30, playerLevel: 30, base: { hp: 500, ap: 60 }, dps: 20 };
  const worn = { head: [choices.head[0]] };
  const index = tankIndex(choices, worn, options, weights);
  const ups = tankUpgrades(index, worn, choices);
  const head = ups.find((u) => u.key === 'head');
  assert.equal(head.item.id, 2);
  assert.equal(head.replaces, 1);
  assert.deepEqual(head.alternatives.map((i) => i.id), [4]);
  const neck = ups.find((u) => u.key === 'neck');
  assert.ok(neck.empty);
  assert.ok(ups.every((u, i) => i === 0 || ups[i - 1].gain >= u.gain));
});
