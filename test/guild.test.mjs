import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { canCraft, craftersFor, craftOf, knowsRecipe, memberId, ticketsForMe } from '../public/lib/guild-rules.js';
import {
  createTicket, guildHandler, openStore, setProfessions, setRecipes, updateTicket, upsertMember,
} from '../scripts/lib/guild.mjs';

const sword = { id: 1, name: 'Sword', sources: [{ k: 'd', text: 'Boss' }, { k: 'c', profession: 'Blacksmithing', skill: 200 }] };
const character = (name) => ({ region: 'us', mode: 'normal', name, cls: 'warrior', level: 60, side: 'a', items: [], stats: {} });

function guildWith(...names) {
  const state = { members: [], tickets: [], next: 1 };
  for (const name of names) upsertMember(state, character(name));
  return state;
}

test('guilde : qui peut fabriquer un objet', () => {
  assert.deepEqual(craftOf(sword), { profession: 'Blacksmithing', skill: 200 });
  assert.equal(craftOf({ sources: [{ k: 'd' }] }), undefined);
  const state = guildWith('Forge', 'Novice', 'Cuir');
  setProfessions(state, memberId(character('Forge')), [{ profession: 'Blacksmithing', skill: 300 }]);
  setProfessions(state, memberId(character('Novice')), [{ profession: 'Blacksmithing', skill: 150 }]);
  setProfessions(state, memberId(character('Cuir')), [{ profession: 'Leatherworking', skill: 300 }]);
  assert.deepEqual(craftersFor(state.members, craftOf(sword)).map((m) => m.name), ['Forge']);
  assert.equal(canCraft(state.members[1], craftOf(sword)), false);
  for (const bad of [[{ profession: 'Cooking', skill: 10 }], [{ profession: 'Tailoring', skill: 301 }],
    [{ profession: 'Tailoring', skill: 1.5 }], 'x', [{ profession: 'Tailoring', skill: 5 }, { profession: 'Tailoring', skill: 6 }]]) {
    assert.throws(() => setProfessions(state, memberId(character('Forge')), bad));
  }
});

test('guilde : les recettes déclarées placent l’artisan en premier', () => {
  const state = guildWith('Expert', 'Maitre', 'Demandeur');
  const [expert, maitre] = state.members.map((m) => m.id);
  setProfessions(state, expert, [{ profession: 'Blacksmithing', skill: 225 }]);
  setProfessions(state, maitre, [{ profession: 'Blacksmithing', skill: 300 }]);
  const craft = craftOf(sword);
  // Sans recette déclarée, le métier le plus élevé passe devant.
  assert.deepEqual(craftersFor(state.members, craft, sword.id).map((m) => m.name), ['Maitre', 'Expert']);
  assert.deepEqual(setRecipes(state, expert, [sword.id, sword.id, 7]).recipes, [1, 7]);
  assert.equal(knowsRecipe(state.members[0], sword.id), true);
  assert.deepEqual(craftersFor(state.members, craft, sword.id).map((m) => m.name), ['Expert', 'Maitre']);
  // Sans numéro d'objet, l'ordre ne dépend que du niveau.
  assert.deepEqual(craftersFor(state.members, craft).map((m) => m.name), ['Maitre', 'Expert']);
  for (const bad of ['x', [0], [1.5], ['3'], Array(1001).fill(1).map((_, i) => i + 1)]) {
    assert.throws(() => setRecipes(state, expert, bad), /invalide/);
  }
  assert.throws(() => setRecipes(state, 'inconnu', []), /inconnu/);
  // Actualiser un personnage garde ses recettes.
  assert.equal(upsertMember(state, character('Expert')).recipes.length, 2);
});

test('guilde : les demandes qui attendent un membre', () => {
  const state = guildWith('Demandeur', 'Forge', 'Cuir');
  const [asker, forge, leather] = state.members;
  setProfessions(state, forge.id, [{ profession: 'Blacksmithing', skill: 250 }]);
  setProfessions(state, leather.id, [{ profession: 'Leatherworking', skill: 300 }]);
  const item = { id: 1, name: 'Sword', ...craftOf(sword) };
  const open = createTicket(state, { requester: asker.id, item });
  const mine = createTicket(state, { requester: forge.id, item });
  const names = (m) => ticketsForMe(state.tickets, m).map((t) => t.id);
  // La demande ouverte à tous attend Forge, pas Cuir (autre métier) ni son propre demandeur.
  assert.deepEqual([names(forge), names(leather), names(asker)], [[open.id], [], []]);
  updateTicket(state, { id: open.id, actor: forge.id, status: 'accepted' });
  assert.deepEqual(names(forge), [open.id]); // acceptée : elle reste à lui jusqu'à la livraison
  assert.deepEqual(names(asker), []); // sans métier, il n'a rien à traiter ; la demande de Forge n'est pas pour lui
  assert.equal(mine.status, 'open');
  updateTicket(state, { id: open.id, actor: forge.id, status: 'done' });
  assert.deepEqual(names(forge), []);
});

test('guilde : une demande passe de l’ouverture à la livraison, avec les bons droits', () => {
  const state = guildWith('Demandeur', 'Forge', 'Cuir');
  const [asker, forge, leather] = state.members.map((m) => m.id);
  setProfessions(state, forge, [{ profession: 'Blacksmithing', skill: 250 }]);
  setProfessions(state, leather, [{ profession: 'Leatherworking', skill: 300 }]);
  const item = { id: 1, name: 'Sword', ...craftOf(sword) };

  assert.throws(() => createTicket(state, { requester: 'inconnu', item }), /Demandeur/);
  assert.throws(() => createTicket(state, { requester: asker, item, crafter: leather }), /métier/);
  assert.throws(() => createTicket(state, { requester: asker, item, materials: 'x'.repeat(201) }), /Matériaux/);
  assert.throws(() => createTicket(state, { requester: asker, item, tip: 'x'.repeat(61) }), /Pourboire/);
  const ticket = createTicket(state, {
    requester: asker, item, crafter: forge, note: 'merci', materials: ' 12 barres de fer ', tip: '5 po',
  });
  assert.equal([ticket.materials, ticket.tip].join('|'), '12 barres de fer|5 po');
  assert.equal(createTicket(state, { requester: asker, item }).materials, ''); // facultatifs
  assert.equal(ticket.status, 'open');
  assert.equal(ticket.target, forge);

  assert.throws(() => updateTicket(state, { id: ticket.id, actor: leather, status: 'accepted' }), /adressée/);
  assert.throws(() => updateTicket(state, { id: ticket.id, actor: asker, status: 'accepted' }), /adressée/);
  assert.equal(updateTicket(state, { id: ticket.id, actor: forge, status: 'accepted' }).crafter, forge);
  assert.throws(() => updateTicket(state, { id: ticket.id, actor: asker, status: 'done' }), /artisan/);
  assert.equal(updateTicket(state, { id: ticket.id, actor: forge, status: 'open' }).crafter, null);
  updateTicket(state, { id: ticket.id, actor: forge, status: 'accepted' });
  assert.equal(updateTicket(state, { id: ticket.id, actor: forge, status: 'done' }).status, 'done');
  assert.throws(() => updateTicket(state, { id: ticket.id, actor: asker, status: 'cancelled' }), /terminée/);

  const other = createTicket(state, { requester: asker, item });
  assert.throws(() => updateTicket(state, { id: other.id, actor: leather, status: 'accepted' }), /métier/);
  assert.throws(() => updateTicket(state, { id: other.id, actor: leather, status: 'cancelled' }), /demandeur/);
  assert.equal(updateTicket(state, { id: other.id, actor: asker, status: 'cancelled' }).status, 'cancelled');
});

test('guilde : le serveur exige le code et garde les données dans le fichier', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'guild-'));
  const file = path.join(dir, 'guild.json');
  const store = await openStore(file);
  const page = (name) => ({
    name, level: 60, race: 'Dwarf', className: 'Warrior', faction: 'ALLIANCE', guild: null, gearscore: 1,
    items: [{ id: 5, slot: 'HEAD', name: 'Helm' }], stats: {}, fetchedAt: 1, region: 'us', mode: 'normal',
  });
  const handle = guildHandler({ store, code: 'secret', lookup: async (r, m, n) => page(n), name: 'Test' });
  const server = createServer(async (req, res) => {
    if (!(await handle(req, res, new URL(req.url, 'http://x')))) res.end('autre');
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (route, body, code = 'secret') => {
    const res = await fetch(base + route, {
      method: body ? 'POST' : 'GET', headers: { 'x-guild-code': code, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    return [res.status, await res.json()];
  };
  try {
    assert.equal((await call('/guild/state', null, 'faux'))[0], 401);
    const [, empty] = await call('/guild/state');
    assert.deepEqual([empty.name, empty.members.length], ['Test', 0]);
    const [status, member] = await call('/guild/members', { region: 'us', mode: 'normal', name: 'Forge Master' });
    assert.equal(status, 200);
    assert.equal(member.id, 'us~normal~Forge-Master');
    assert.equal((await call('/guild/professions', { id: member.id, professions: [{ profession: 'Blacksmithing', skill: 300 }] }))[0], 200);
    assert.equal((await call('/guild/professions', { id: member.id, professions: [{ profession: 'x', skill: 3 }] }))[0], 400);
    assert.deepEqual((await call('/guild/recipes', { id: member.id, recipes: [9, 4] }))[1].recipes, [4, 9]);
    // Ajout depuis l'import en jeu : données vérifiées, métiers d'artisanat repris.
    const game = {
      name: 'Ragnarok', cls: 'druid', race: 'Tauren', level: 29, side: 'h',
      items: [{ id: 12989, slot: 'MAIN_HAND' }],
      professions: [{ profession: 'Leatherworking', skill: 150 }, { profession: 'Skinning', skill: 140 }],
    };
    const [okStatus, added] = await call('/guild/members/game', { region: 'eu', mode: 'normal', character: game });
    assert.equal(okStatus, 200);
    assert.equal(added.id, 'eu~normal~Ragnarok');
    assert.equal(added.source, 'game');
    const [, after] = await call('/guild/state');
    assert.deepEqual(after.members.find((m) => m.id === added.id).professions, [{ profession: 'Leatherworking', skill: 150 }]);
    for (const bad of [{ ...game, cls: 'x' }, { ...game, level: 70 }, { ...game, name: 'a<b' }, { ...game, items: [{ id: 1, slot: 'SHIRT' }] }]) {
      assert.equal((await call('/guild/members/game', { region: 'eu', mode: 'normal', character: bad }))[0], 400);
    }
    assert.equal((await call('/guild/members/game', { region: 'xx', mode: 'normal', character: game }))[0], 400);
    assert.equal((await call('/guild/recipes', { id: member.id, recipes: ['x'] }))[0], 400);
    const item = { id: 1, name: 'Sword', profession: 'Blacksmithing', skill: 200 };
    const [, ticket] = await call('/guild/tickets', { requester: member.id, item });
    assert.equal((await call('/guild/tickets/update', { id: ticket.id, actor: member.id, status: 'cancelled' }))[1].status, 'cancelled');
    assert.equal((await call('/guild/nimporte', {}))[0], 404);
    // Les données sont écrites dans le fichier.
    const saved = JSON.parse(await readFile(file, 'utf8'));
    assert.equal(saved.members[0].professions[0].skill, 300);
    assert.deepEqual(saved.members[0].recipes, [4, 9]);
    assert.equal(saved.tickets[0].status, 'cancelled');
  } finally {
    server.close();
  }
});
