// Les lignes de la macro d'import, exécutées par Lua 5.1 (celui du jeu) avec une fausse API du jeu, puis lues par
// parseExport. Ignoré si lua5.1 n'est pas installé.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { MACROS, parseExport } from '../public/lib/character.js';

const lua = (() => {
  for (const bin of ['lua5.1', 'luajit']) {
    try {
      execFileSync(bin, ['-v'], { stdio: 'ignore' });
      return bin;
    } catch { /* suivant */ }
  }
  return null;
})();

// Fausse API : objets aux emplacements 1, 4 (chemise), 11, 12, 16, 18 ; compétences avec en-têtes repliés.
const FAKE_API = `
local links = { [1]="|cff1eff00|Hitem:252504:0:0:0|h[Casque]|h|r", [4]="|cffffffff|Hitem:45:0:0:0|h[Chemise]|h|r",
  [11]="|cff1eff00|Hitem:284715:0:0:0|h[Anneau]|h|r", [12]="|cff1eff00|Hitem:285330:0:0:0|h[Anneau]|h|r",
  [16]="|cff1eff00|Hitem:12989:0:0:0|h[Baton]|h|r", [18]="|cff1eff00|Hitem:5600:0:0:0|h[Idole]|h|r" }
function GetInventoryItemLink(u, i) return links[i] end
function UnitStat(u, i) return 20, 40 + i, 0, 0 end
function GetCritChance() return 5.25 end
function GetSpellCritChance() return 3.5 end
function UnitAttackPower() return 100, 20, 0 end
function GetSpellBonusDamage() return 0 end
function GetSpellBonusHealing() return 0 end
local skills = { {"Métiers",true}, {"Travail du cuir",false,0,150}, {"Dépeçage",false,0,140},
  {"Compétences secondaires",true}, {"Cuisine",false,0,75}, {"Armes",true}, {"Bâtons",false,0,140} }
local expanded = false
function ExpandSkillHeader(i) expanded = true end
function GetNumSkillLines() return expanded and #skills or 3 end
function GetSkillLineInfo(i) local s = skills[i] return s[1], s[2], true, s[4] end
function UnitLevel() return 29 end
function UnitName() return "Ragnarok" end
function UnitClass() return "Druide", "DRUID", 11 end
function UnitFactionGroup() return "Horde", "Horde" end
function UnitRace() return "Tauren", "Tauren" end
local out
ChatFrame1EditBox = { Show=function() end, SetMaxLetters=function() end, HighlightText=function() end,
  SetText=function(self, t) out = t end }
`;

test('macro d\'import : exécutée par Lua 5.1, lue par parseExport', { skip: !lua && 'lua5.1 absent' }, () => {
  for (const line of MACROS) assert.ok(line.length <= 255, `ligne trop longue (${line.length}) : ${line}`);
  const body = MACROS.map((line) => line.replace(/^\/run /, '')).join('\n');
  const text = execFileSync(lua, ['-e', `${FAKE_API}\n${body}\nio.write(out)`], { encoding: 'utf8' });
  const got = parseExport(text);
  assert.deepEqual(got.ids, [252504, 284715, 285330, 12989, 5600]);
  assert.equal(got.placed.get(12989).key, 'mh');
  assert.equal(got.placed.get(5600).key, 'ranged');
  assert.deepEqual(got.stats, [41, 42, 43, 44, 45, 5.25, 3.5, 120, 0, 0]);
  assert.equal(got.level, 29);
  assert.equal(got.name, 'Ragnarok');
  assert.equal(got.cls, 'druid');
  assert.equal(got.side, 'h');
  assert.equal(got.race, 'Tauren');
  assert.deepEqual(got.items.find((i) => i.id === 12989), { id: 12989, slot: 'MAIN_HAND' });
  assert.deepEqual(got.professions, [
    { profession: 'Leatherworking', skill: 150 }, { profession: 'Skinning', skill: 140 }, { profession: 'Cooking', skill: 75 },
  ]);
});

test('import collé à la main : liens ou numéros, sans niveau ni métiers', () => {
  const got = parseExport('|Hitem:123:0|h |Hitem:456:1|h');
  assert.deepEqual(got.ids, [123, 456]);
  assert.equal(got.placed, null);
  assert.equal(got.level, null);
  assert.deepEqual(got.professions, []);
  // Ancien export (objets sans emplacement vide) : toujours lu.
  assert.deepEqual(parseExport('12 34;1,2,3,4,5,6,7,8,9,10').ids, [12, 34]);
});

test('addon ForeverGG : /fgg affiche le même texte, lu par parseExport', { skip: !lua && 'lua5.1 absent' }, async () => {
  const { readFileSync } = await import('node:fs');
  const addon = readFileSync(new URL('../addon/ForeverGG/ForeverGG.lua', import.meta.url), 'utf8');
  // Fausse interface : tout objet accepte n'importe quelle méthode ; SetText garde le texte de la zone.
  const ui = `
local shown
local function widget()
  local w = {}
  return setmetatable(w, { __index = function(_, k)
    if k == "SetText" then return function(self, t) shown = t end end
    if k == "CreateFontString" then return function() return widget() end end
    return function() end
  end })
end
function CreateFrame() return widget() end
UIParent, UISpecialFrames, SlashCmdList = widget(), {}, {}
function tinsert(t, v) t[#t + 1] = v end
`;
  const script = `${FAKE_API}\n${ui}\n${addon}\nSlashCmdList.FOREVERGG("")\nassert(SLASH_FOREVERGG1 == "/fgg")\nio.write(shown)`;
  const text = execFileSync(lua, ['-e', script], { encoding: 'utf8' });
  const got = parseExport(text);
  assert.deepEqual(got.ids, [252504, 284715, 285330, 12989, 5600]);
  assert.deepEqual(got.stats, [41, 42, 43, 44, 45, 5.25, 3.5, 120, 0, 0]);
  assert.equal(got.level, 29);
  assert.deepEqual([got.name, got.cls, got.side, got.race], ['Ragnarok', 'druid', 'h', 'Tauren']);
  assert.equal(got.professions.length, 3);
  // La macro en quatre lignes et l'addon donnent exactement le même texte.
  const body = MACROS.map((line) => line.replace(/^\/run /, '')).join('\n');
  assert.equal(execFileSync(lua, ['-e', `${FAKE_API}\n${body}\nio.write(out)`], { encoding: 'utf8' }), text);
});
