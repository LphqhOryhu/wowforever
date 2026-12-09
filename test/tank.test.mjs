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
