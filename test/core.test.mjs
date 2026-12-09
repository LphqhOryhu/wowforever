import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { parseValueAt, readAssignment } from '../scripts/lib/lua.mjs';
import { parseTalentPage } from '../scripts/lib/talent-page.mjs';
import { CLASSES } from '../scripts/lib/classes.mjs';
import {
  farmPlan, rankIndex, rankSlot, scoreItem, SLOTS, sourcesFor, weightsProfile,
} from '../public/lib/gear.js';
import {
  blockedReason, bracketOf, BRACKETS, decodeBuild, encodeBuild, orderFromRanks, pointsAt, replay, totalPoints,
} from '../public/lib/talents.js';
import { itemUrl } from '../public/ui.js';
import { characterUrl, isChallenge, parseCharacterPage } from '../scripts/lib/armory.mjs';
import { addWornItems, assign, MACROS, parseIds, parseStats, upgradePlan } from '../public/lib/character.js';
import { parseCsv } from '../scripts/lib/csv.mjs';
import { hashText, rotationName } from '../scripts/lib/i18n.mjs';
import { translateEffect, translateEnchantSource, translateTip } from '../scripts/lib/phrases.mjs';
import { translateTooltip } from '../scripts/lib/tooltips.mjs';

test('lecteur Lua : tables, clés, chaînes longues, échappements, références', () => {
  assert.deepEqual(parseValueAt('{a=1,[2]="x\\"y",b={3,4},c={}}', 0), { 2: 'x"y', a: 1, b: [3, 4], c: [] });
  assert.equal(parseValueAt('[==[\nligne]]==]', 0), 'ligne]');
  assert.equal(parseValueAt('"caf\\195\\169"', 0), 'café');
  assert.deepEqual(readAssignment('-- x\nns.a = {-1.5, true, nil}\n', 'ns.a'), [-1.5, true, null]);
  assert.deepEqual(parseValueAt('{n=T[2]}', 0, { T: ['a', 'b'] }), { n: 'b' });
  assert.throws(() => parseValueAt('{os.exit()}', 0));
  assert.throws(() => parseValueAt('{n=T[3]}', 0, { T: ['a'] }));
});

test('page de talents : décodage des propriétés Astro', () => {
  const props = {
    version: [0, 'v1'],
    gameClass: [0, {
      trees: [1, [[0, {
        name: [0, 'Fire'],
        talents: [1, [[0, {
          name: [0, "Mage's Fire"], maxRank: [0, 1], icon: [0, 'x'], ranks: [1, [[0, { text: [0, 'A < B & C'] }]]],
        }]]],
      }]]],
    }],
  };
  const attr = JSON.stringify(props).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
    .replace(/'/g, '&#39;');
  const page = parseTalentPage(`<astro-island uid="a" component-url="/_astro/Calculator.abc.js" props="${attr}">`);
  assert.equal(page.version, 'v1');
  assert.deepEqual(page.trees[0].talents[0],
    { name: "Mage's Fire", maxRank: 1, icon: 'x', text: ['A < B & C'] });
  assert.throws(() => parseTalentPage('<html></html>'));
});

const trees = [{
  name: 'A',
  talents: [
    { name: 'base', row: 0, col: 0, max: 5, gate: 0, any: [], all: [] },
    { name: 'suite', row: 1, col: 0, max: 1, gate: 5, any: [0], all: [] },
  ],
}];

test('talents : points, paliers, prérequis et codes de build', () => {
  assert.equal(pointsAt(9), 0);
  assert.equal(pointsAt(10), 1);
  assert.equal(pointsAt(60), 51);
  assert.deepEqual([12, 29, 30, 59, 60].map(bracketOf), [20, 20, 30, 50, 60]);
  assert.match(blockedReason(trees, new Map(), 0, 1), /5 points requis/);
  assert.equal(replay(trees, [[0, 1]]).error.step, 0);

  const ranks = decodeBuild(trees, 'abc123', 'abc123.51');
  assert.equal(totalPoints(ranks), 6);
  assert.deepEqual(orderFromRanks(trees, ranks).at(-1), [0, 1]);
  assert.equal(encodeBuild(trees, 'abc123', ranks), 'abc123.51');
  assert.equal(encodeBuild(trees, 'abc123', new Map()), 'abc123.');
  assert.equal(totalPoints(decodeBuild(trees, 'abc123', 'abc123.')), 0);
  for (const bad of ['abc123.41', 'abc123.6', 'abc123.511', 'ffffff.5', 'abc123.5-1', '51']) {
    assert.equal(decodeBuild(trees, 'abc123', bad), null, bad);
  }
});

test('liens : la fiche d’un objet est sur Wowhead, section Forever', () => {
  assert.equal(itemUrl(13385), 'https://www.wowhead.com/forever/item=13385');
});

test('score : stats pondérées, DPS d’arme réservé au bon type d’attaque', () => {
  const sword = { inv: 13, stats: { 4: 10 }, dps: 20, armor: 0 };
  assert.equal(scoreItem(sword, { 4: 1, dps: 2 }, 'WARRIOR'), 50);
  assert.equal(scoreItem(sword, { 4: 1, dps: 2 }, 'HUNTER'), 10);
  assert.equal(weightsProfile(59), 'lvl');
  assert.equal(weightsProfile(60), 'raid');
});

test('CSV : guillemets, virgules et retours à la ligne dans un champ', () => {
  const rows = parseCsv('﻿ID,Nom,Texte\r\n1,"a ""b""","x,\ny"\n2,c,\n', ['ID', 'Texte']);
  assert.deepEqual(rows, [{ ID: '1', Texte: 'x,\ny' }, { ID: '2', Texte: '' }]);
  assert.throws(() => parseCsv('ID\n1\n', ['Absente']));
});

test('infobulles : les valeurs du texte anglais sont replacées dans la phrase française', () => {
  assert.equal(
    translateTooltip('Reduces the cost by $/10;s1 Rage.', 'Réduit le coût de $/10;s1 $lpoint:points; de rage.',
      'Reduces the cost by 3 Rage.'),
    'Réduit le coût de 3 points de rage.');
  assert.equal(
    translateTooltip('Cooldown reduced by ${$m1/-1000}.1 sec for $d.', 'Recharge réduite de $/1000;S1 s pendant $d.',
      'Cooldown reduced by 0.5 sec for 8 sec.'),
    'Recharge réduite de 0,5 s pendant 8 s.');
  assert.equal(translateTooltip('Gain $s1 Rage.', 'Gagne $s1 rage.', 'Gain Rage when hit.'), null);
  assert.equal(translateTooltip('$?a1[x][y] $s1', 'x $s1', 'x 1'), null);
});

test('conseils, enchantements et effets traduits par modèles', () => {
  const names = {
    spell: (n) => ({ Rend: 'Pourfendre' })[n], zone: () => 'Les Carmines', instance: () => 'Mortemines',
    enchantEffect: () => undefined,
  };
  assert.equal(
    translateTip("Leave Rend out of single-target fights at level 60: the simulator's 180 s fight did 1.5% more damage without it.", names),
    'N’utilise pas Pourfendre sur une cible unique au niveau 60 : le combat simulé de 180 s fait 1,5 % de dégâts en plus sans ce sort.');
  assert.equal(translateTip('Something new.', names), undefined);
  assert.equal(
    translateEnchantSource("Enchanting 80: recipe Formula: X, drops in Deadmines; or Forever's scroll X", names),
    'Enchantement 80 : recette à obtenir dans : Mortemines ; ou parchemin de Forever');
  assert.equal(
    translateEnchantSource('Enchanting 300: recipe Formula: X, sold by Alynsia (Redridge Mountains)', names,
      { noVendorFor: 'de la Horde' }),
    'Enchantement 300 : recette (aucun marchand de la Horde indiqué par la source)');
  assert.equal(translateEffect('Stamina +5 and Armor +40', names), 'Endurance +5 et Armure +40');
  assert.equal(rotationName('Survival (melee weave)'), 'Survie (avec attaques de mêlée)');
});

test('traductions maison : clés bien formées et textes non vides', () => {
  const dir = new URL('../i18n/fr/', import.meta.url);
  for (const file of readdirSync(dir)) {
    for (const [key, value] of Object.entries(JSON.parse(readFileSync(new URL(file, dir))))) {
      assert.match(key, /^[\da-f]{10}$/, file);
      assert.ok(value.trim(), `${file} ${key}`);
    }
  }
  assert.match(hashText('Dungeon healer'), /^[\da-f]{10}$/);
});

const dataUrl = (name) => new URL(`../public/data/${name}.json`, import.meta.url);
const built = existsSync(dataUrl('index'));
const readData = (name) => JSON.parse(readFileSync(dataUrl(name)));

test('classes : BiS en donjon et en raid pour chaque spécialisation, sans JcJ', { skip: !built }, () => {
  for (const cls of CLASSES) {
    const data = readData(cls);
    assert.equal(data.specs.length, 3, cls);
    for (const item of Object.values(data.items)) {
      assert.ok(!item.groups.includes('p'), `${cls} : objet JcJ ${item.name}`);
      assert.ok(item.sources.every((s) => s.k !== 'p'), item.name);
    }
    for (const spec of data.specs) {
      assert.deepEqual(Object.keys(spec.weights).sort(), ['lvl', 'raid']);
      for (const [level, content] of [[20, 'dungeon'], [40, 'dungeon'], [60, 'dungeon'], [60, 'raid']]) {
        for (const side of ['a', 'h']) {
          const options = { spec: spec.name, level, side, content };
          let filled = 0;
          for (const slot of SLOTS) {
            const ranked = rankSlot(data, slot.key, options);
            if (ranked.length) filled++;
            for (const { item, usableAt } of ranked) {
              assert.ok(usableAt <= level);
              assert.ok(!item.side || item.side === side || item.twin, item.name);
              assert.ok(!item.sources.length || sourcesFor(item, side).length, `${item.name} : autre faction`);
              // Hors raid, rien qui ne tombe qu'en raid.
              if (content === 'dungeon') assert.notEqual(item.groups, 'r', item.name);
            }
          }
          assert.ok(filled >= 8, `${cls} ${spec.name} niv. ${level} : ${filled} emplacements`);
        }
      }
    }
  }
});

test('builds : un build PvE publié et jouable pour chaque spécialisation à chaque palier', { skip: !built }, () => {
  for (const cls of CLASSES) {
    const data = readData(cls);
    for (const spec of data.specs) {
      for (const level of BRACKETS) {
        assert.ok(spec.builds.some((b) => b.source === 'foreverdb' && b.level === level), `${cls} ${spec.name} ${level}`);
      }
      for (const b of spec.builds) {
        assert.ok(['dungeon', 'raid', 'tank', 'healing', 'variant', 'local'].includes(b.purpose), b.purpose);
        const ranks = decodeBuild(data.trees, data.layout, b.code);
        assert.ok(ranks, `${cls} ${spec.name} ${b.title}`);
        if (b.source === 'foreverdb') assert.equal(totalPoints(ranks), pointsAt(b.level), b.title);
        if (b.order) assert.equal(replay(data.trees, b.order).error, null, b.title);
      }
      assert.ok(spec.rotations.some((r) => r.cards.some((c) => c.level === 60 && c.single.length)), spec.name);
    }
    assert.ok(data.trees.every((t) => t.talents.every((x) => x.text?.length === x.max)), `${cls} : descriptions`);
    // Les noms officiels français doivent couvrir tous les talents et presque toutes les descriptions.
    const talents = data.trees.flatMap((tree) => tree.talents);
    // Quelques talents tout juste renommés peuvent rester en anglais.
    assert.ok(talents.filter((x) => x.fr).length >= talents.length * 0.9, `${cls} : talents sans nom français`);
    const described = talents.filter((x) => x.textFr?.every(Boolean)).length;
    assert.ok(described >= talents.length * 0.8, `${cls} : ${described} descriptions françaises`);
    const items = Object.values(data.items);
    assert.ok(items.filter((i) => i.fr).length >= items.length * 0.75, `${cls} : noms d'objets`);
  }
});

test('donjons et raids : butin nommé, conseils « où farmer » cohérents', { skip: !built }, () => {
  const index = readData('index');
  const dungeons = readData('dungeons');
  const raids = readData('raids');
  assert.ok(dungeons.instances.length >= 20);
  for (const d of dungeons.instances) {
    assert.ok(d.min <= d.max && d.bosses.length, d.name);
    for (const l of [...d.bosses.flatMap((b) => b.loot), ...d.quests]) assert.ok(dungeons.items[l.id]?.name, d.name);
    // Un taux n'est présenté comme celui de Forever que s'il a été mesuré sur des butins.
    for (const l of d.bosses.flatMap((b) => b.loot)) {
      if (l.pct) assert.ok(l.kills || l.classicRate, `${d.name} : origine du taux de ${l.id}`);
    }
  }
  assert.equal(raids.raids.length, index.raids.length);
  assert.ok(raids.prep.length);
  for (const r of raids.raids) {
    for (const l of r.bosses.flatMap((b) => b.loot)) assert.ok(raids.items[l.id]?.name, r.name);
  }

  const warrior = readData('warrior');
  const options = { spec: 'Protection', level: 60, side: 'a', content: 'dungeon' };
  const known = new Set(dungeons.instances.map((d) => d.id));
  const plan = farmPlan(warrior, options);
  assert.ok(plan.some((e) => known.has(e.inst)));
  for (const entry of plan) {
    assert.equal(new Set(entry.picks.map((p) => p.item.id)).size, entry.picks.length);
    assert.ok(entry.picks.every((p) => p.rank < 3));
  }
  const ranks = rankIndex(warrior, options);
  assert.ok([...ranks.values()].some((r) => r.rank === 0));
});

test('import : liens ou numéros, puis gains d’amélioration cohérents', { skip: !built }, () => {
  assert.deepEqual(parseIds('|cff|Hitem:123:0:0|h[A]|h|r |Hitem:456:1:2|h'), [123, 456]);
  assert.deepEqual(parseIds('12 0, 34\n56'), [12, 34, 56]);
  assert.deepEqual(parseIds('12 34;1,2,3'), [12, 34]);
  assert.deepEqual(parseStats('12 34;100,90.5,80,70,60,5.2,3,400,0,0'), [100, 90.5, 80, 70, 60, 5.2, 3, 400, 0, 0]);
  assert.equal(parseStats('12 34'), null);
  assert.equal(parseStats('12;1,2'), null);
  assert.ok(MACROS.every((line) => line.length <= 255), 'ligne de macro trop longue');
  const data = readData('warrior');
  const options = { level: 60, side: 'a', content: 'raid' };
  const best = {};
  const weak = {};
  for (const slot of SLOTS) {
    const ranked = rankSlot(data, slot.key, { ...options, spec: 'Fury' });
    if (ranked.length < 6) continue;
    best[slot.key] = ranked.slice(0, 2).map((r) => r.item.id);
    weak[slot.key] = ranked.slice(-2).map((r) => r.item.id);
  }
  const ids = (slots) => Object.values(slots).flat();
  const full = assign(data, ids(best));
  const none = upgradePlan(data, 'Fury', full.slots, { ...options });
  for (const u of none.upgrades) assert.ok(u.pct > 0 && u.item.id !== u.replaces);
  const plan = upgradePlan(data, 'Fury', assign(data, ids(weak)).slots, { ...options });
  assert.ok(plan.upgrades.length > 5 && plan.pct > none.pct);
  assert.deepEqual(plan.upgrades.map((u) => u.gain), plan.upgrades.map((u) => u.gain).sort((a, b) => b - a));
  assert.equal(assign(data, [999999999]).unknown.length, 1);
});

test('armurerie : adresse de la fiche et lecture des données intégrées', () => {
  assert.equal(characterUrl('us', 'pvp', 'Corn Puff'), 'https://armorywowforever.com/c/forever/us/pvp/Corn-Puff');
  assert.equal(characterUrl('eu', 'normal', 'Raìstlìn'), 'https://armorywowforever.com/c/forever/eu/normal/Ra%C3%ACstl%C3%ACn');
  for (const bad of [['xx', 'pvp', 'Abc'], ['us', 'x', 'Abc'], ['us', 'pvp', '../../etc'], ['us', 'pvp', 'a'], ['us', 'pvp', 'Ab?x=1']]) {
    assert.equal(characterUrl(...bad), null, bad.join('/'));
  }
  const json = JSON.stringify({
    name: 'Corn Puff', level: 60, race: 'Human', className: 'Warlock', faction: 'ALLIANCE', guild: null, gearscore: 671,
    items: [{ slot: 'HEAD', id: 16698, name: 'Dreadmist Mask', enchant: null }, { slot: 'X', id: 'non' }],
    stats: { strength: 45, spellCrit: 9.29, powerType: 'Mana' }, fetchedAt: 5,
  }).replace(/</g, '\\u003c');
  const page = parseCharacterPage(`<script type="application/json" id="char-data">${json}</script>`);
  assert.deepEqual(page.items.map((i) => i.id), [16698]);
  assert.deepEqual(page.stats, { strength: 45, spellCrit: 9.29 });
  assert.equal(page.className, 'Warlock');
  assert.equal(parseCharacterPage('<html></html>'), null);
  assert.equal(parseCharacterPage('<script type="application/json" id="char-data">{</script>'), null);
});

test('faction : rien de ce qui est réservé à l’autre camp', { skip: !built }, () => {
  const dungeons = readData('dungeons');
  // Les donjons dont l'entrée est dans une capitale.
  const city = Object.fromEntries(dungeons.instances.filter((d) => d.side).map((d) => [d.id, d.side]));
  assert.deepEqual(city, { 34: 'a', 389: 'h', 3065: 'a' });

  for (const cls of CLASSES) {
    const data = readData(cls);
    for (const item of Object.values(data.items)) {
      for (const s of item.sources) if (city[s.inst]) assert.equal(s.side, city[s.inst], item.name);
      // Un filtre de provenance ne reste pas ouvert quand tout ce qu'il couvre est à l'autre camp.
      for (const side of ['a', 'h']) {
        const drops = item.sources.filter((s) => s.k === 'd');
        if (drops.length && drops.every((s) => s.side && s.side !== side)) {
          assert.ok(!item.sideGroups[side].includes('d'), item.name);
        }
      }
    }
    for (const spec of data.specs) {
      for (const side of ['a', 'h']) {
        for (const level of [18, 28]) {
          const plan = farmPlan(data, { spec: spec.name, level, side, content: 'dungeon' });
          assert.ok(plan.every((e) => !city[e.inst] || city[e.inst] === side), `${cls} ${spec.name} ${side} ${level}`);
        }
      }
      // Un marchand d'un seul camp n'est pas cité à l'autre.
      for (const e of Object.values(spec.enchants).flatMap((ladder) => Object.values(ladder).flat())) {
        if (/vendue par (Alynsia|Daniel Stitchsong|Saenorion)/.test(e.source)) assert.equal(e.vendorSide, 'a', e.name);
        if (e.vendorSide) assert.doesNotMatch(e.otherSource, /vendue par/, e.name);
      }
    }
  }
  // Une tête d'Onyxia par camp.
  const raids = readData('raids');
  const heads = raids.raids.flatMap((r) => r.bosses.flatMap((b) => b.loot)).map((l) => raids.items[l.id])
    .filter((i) => i.name === 'Head of Onyxia').map((i) => i.side);
  assert.deepEqual(heads.sort(), ['a', 'h']);
});

test('armurerie : la page anti-robot de Cloudflare est reconnue', () => {
  const page = '<!DOCTYPE html><html><head><title>Just a moment...</title></head><body></body></html>';
  assert.ok(isChallenge(403, new Headers(), page));
  assert.ok(isChallenge(200, new Headers({ 'cf-mitigated': 'challenge' }), ''));
  assert.ok(!isChallenge(404, new Headers(), '<title>Not found</title>'));
  assert.ok(!isChallenge(200, new Headers(), '<script id="char-data">{}</script>'));
});

test('objets portés absents des données de classe : reconnus, jamais proposés', () => {
  const data = { items: { 1: { id: 1, inv: 1 } }, pools: {} };
  const worn = { 2: { n: 'Casque', f: 'Casque fr', i: 1, s: { 7: 13 }, a: 84 }, 3: { n: 'Idole', i: 28 } };
  assert.equal(addWornItems(data, worn, [1, 2, 3, 4]), 2);
  assert.deepEqual(data.items[2].stats, { 7: 13 });
  assert.equal(data.items[2].armor, 84);
  assert.deepEqual(data.items[3].stats, {});
  assert.equal(addWornItems(data, worn, [2]), 0);
  const { slots, unknown } = assign(data, [2, 3, 4]);
  assert.deepEqual(slots, { head: [2], ranged: [3] });
  assert.deepEqual(unknown, [4]);
  // Le fichier généré est au format court.
  if (existsSync('public/data/worn-items.json')) {
    const file = JSON.parse(readFileSync('public/data/worn-items.json', 'utf8'));
    assert.equal(file[252514].i, 1);
    assert.equal(file[263411].i, 28);
  }
});
