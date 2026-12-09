// Données partagées de la guilde : personnages, métiers et demandes de craft, dans un fichier JSON.
// Un code d'accès commun protège tout ; l'identité d'un membre (« je suis ») reste déclarative, sur la confiance.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { CRAFTS, canCraft, MAX_SKILL, memberId, toCharacter } from '../../public/lib/guild-rules.js';
import { MODES, REGIONS } from './armory.mjs';

const MAX_BODY = 64 * 1024;
const MAX_MEMBERS = 300;
const MAX_TICKETS = 2000;
const MAX_RECIPES = 1000;

const fail = (status, message) => Object.assign(new Error(message), { status });
const text = (value, max, what) => {
  const s = String(value ?? '').trim();
  if (s.length > max) throw fail(400, `${what} trop long (${max} caractères au plus).`);
  return s;
};

// ------------------------------------------------------------------ règles (sans entrées-sorties)

export function setProfessions(state, id, list) {
  const member = state.members.find((m) => m.id === id);
  if (!member) throw fail(404, 'Personnage inconnu dans la guilde.');
  if (!Array.isArray(list) || list.length > Object.keys(CRAFTS).length) throw fail(400, 'Liste de métiers invalide.');
  const seen = new Set();
  member.professions = list.map((p) => {
    const skill = Number(p?.skill);
    if (!CRAFTS[p?.profession] || seen.has(p.profession) || !Number.isInteger(skill) || skill < 1 || skill > MAX_SKILL) {
      throw fail(400, `Métier invalide (niveau de 1 à ${MAX_SKILL}).`);
    }
    seen.add(p.profession);
    return { profession: p.profession, skill };
  });
  return member;
}

/** Recettes que le membre dit connaître : des numéros d'objets fabricables. */
export function setRecipes(state, id, list) {
  const member = state.members.find((m) => m.id === id);
  if (!member) throw fail(404, 'Personnage inconnu dans la guilde.');
  if (!Array.isArray(list) || list.length > MAX_RECIPES || !list.every((n) => Number.isInteger(n) && n > 0)) {
    throw fail(400, 'Liste de recettes invalide.');
  }
  member.recipes = [...new Set(list)].sort((a, b) => a - b);
  return member;
}

const CLASSES = ['warrior', 'paladin', 'hunter', 'rogue', 'priest', 'shaman', 'mage', 'warlock', 'druid'];
const ITEM_SLOTS = ['HEAD', 'NECK', 'SHOULDER', 'CHEST', 'WAIST', 'LEGS', 'FEET', 'WRIST', 'HANDS', 'FINGER_1',
  'FINGER_2', 'TRINKET_1', 'TRINKET_2', 'BACK', 'MAIN_HAND', 'OFF_HAND', 'RANGED'];
const GAME_NAME = /^\p{L}[\p{L} '-]{1,23}$/u;

/**
 * Personnage déclaré depuis l'import en jeu (l'armurerie bloque les recherches automatiques). Rien ne vient de
 * l'armurerie : tout est vérifié ici, et marqué « source: game ».
 */
export function fromGame(body) {
  const c = body?.character ?? {};
  if (!REGIONS.includes(body?.region) || !MODES.includes(body?.mode)) throw fail(400, 'Région ou mode invalide.');
  const name = String(c.name ?? '').trim();
  if (!GAME_NAME.test(name)) throw fail(400, 'Nom du personnage absent ou invalide : refais l\'import en jeu.');
  if (!CLASSES.includes(c.cls)) throw fail(400, 'Classe absente : refais l\'import en jeu avec les quatre lignes.');
  const level = Number(c.level);
  if (!Number.isInteger(level) || level < 1 || level > 60) throw fail(400, 'Niveau absent ou invalide.');
  if (c.side !== 'h' && c.side !== 'a') throw fail(400, 'Faction absente ou invalide.');
  const items = Array.isArray(c.items) ? c.items : [];
  if (items.length > ITEM_SLOTS.length
    || !items.every((i) => Number.isInteger(i?.id) && i.id > 0 && ITEM_SLOTS.includes(i.slot))) {
    throw fail(400, 'Liste d\'objets invalide.');
  }
  return {
    region: body.region, mode: body.mode, name, cls: c.cls, race: text(c.race, 24, 'Race'), level, side: c.side,
    guild: null, gearscore: 0, stats: {}, items: items.map(({ id, slot }) => ({ id, slot, name: '' })),
    fetchedAt: Date.now(), spec: null, source: 'game',
  };
}

export function upsertMember(state, character) {
  const id = memberId(character);
  const known = state.members.find((m) => m.id === id);
  if (!known && state.members.length >= MAX_MEMBERS) throw fail(409, 'Le roster est plein.');
  const member = {
    ...character, id, professions: known?.professions ?? [], recipes: known?.recipes ?? [], addedAt: known?.addedAt ?? Date.now(),
  };
  if (known) state.members[state.members.indexOf(known)] = member;
  else state.members.push(member);
  return member;
}

export function removeMember(state, id) {
  if (!state.members.some((m) => m.id === id)) throw fail(404, 'Personnage inconnu dans la guilde.');
  state.members = state.members.filter((m) => m.id !== id);
  // Ses demandes en cours n'ont plus de sens ; l'historique terminé reste.
  for (const t of state.tickets) {
    if ((t.requester === id || t.crafter === id) && ['open', 'accepted'].includes(t.status)) {
      t.status = 'cancelled';
      t.updatedAt = Date.now();
    }
  }
}

const member = (state, id, what) => {
  const found = state.members.find((m) => m.id === id);
  if (!found) throw fail(400, `${what} : personnage inconnu dans la guilde.`);
  return found;
};

/** Ouvre une demande de craft, adressée à un artisan ou à tous ceux qui ont le métier. */
export function createTicket(state, body) {
  if (state.tickets.length >= MAX_TICKETS) throw fail(409, 'Trop de demandes enregistrées.');
  member(state, body?.requester, 'Demandeur');
  const raw = body?.item || {};
  const id = Number(raw.id);
  if (!Number.isInteger(id) || id < 1) throw fail(400, 'Objet invalide.');
  const item = { id, name: text(raw.name, 100, 'Nom'), fr: text(raw.fr, 100, 'Nom') || undefined };
  if (raw.profession) {
    const skill = Number(raw.skill);
    if (!CRAFTS[raw.profession] || !Number.isInteger(skill) || skill < 1 || skill > MAX_SKILL) {
      throw fail(400, 'Métier invalide.');
    }
    Object.assign(item, { profession: raw.profession, skill });
  }
  // Un artisan peut être désigné : la demande lui est alors adressée, et lui seul peut l'accepter.
  let target = null;
  if (body.crafter) {
    const chosen = member(state, body.crafter, 'Artisan');
    if (item.profession && !canCraft(chosen, item)) throw fail(400, 'Cet artisan n\'a pas le métier au niveau demandé.');
    target = chosen.id;
  }
  const now = Date.now();
  const ticket = {
    id: state.next++, requester: body.requester, target, crafter: null, item, note: text(body.note, 300, 'Message'),
    materials: text(body.materials, 200, 'Matériaux'), tip: text(body.tip, 60, 'Pourboire'), status: 'open', createdAt: now, updatedAt: now,
  };
  state.tickets.push(ticket);
  return ticket;
}

/** Change l'état d'une demande : accepter, rendre, terminer ou annuler, selon le rôle de l'acteur. */
export function updateTicket(state, { id, actor, status }) {
  const ticket = state.tickets.find((t) => t.id === Number(id));
  if (!ticket) throw fail(404, 'Demande inconnue.');
  const who = member(state, actor, 'Acteur');
  if (['done', 'cancelled'].includes(ticket.status)) throw fail(409, 'Cette demande est terminée.');
  const mine = ticket.crafter === who.id;
  const requester = ticket.requester === who.id;
  if (status === 'accepted') {
    if (ticket.crafter) throw fail(409, 'Un artisan a déjà accepté cette demande.');
    if (ticket.target && ticket.target !== who.id) throw fail(403, 'Cette demande est adressée à un autre artisan.');
    if (ticket.item.profession && !canCraft(who, ticket.item)) throw fail(403, 'Tu n\'as pas ce métier à ce niveau.');
    ticket.crafter = who.id;
  } else if (status === 'open') {
    if (!mine) throw fail(403, 'Seul l\'artisan qui a accepté peut rendre la demande.');
    ticket.crafter = null;
  } else if (status === 'done') {
    if (!mine) throw fail(403, 'Seul l\'artisan qui a accepté peut la terminer.');
  } else if (status === 'cancelled') {
    if (!mine && !requester) throw fail(403, 'Seuls le demandeur et l\'artisan peuvent l\'annuler.');
  } else {
    throw fail(400, 'État inconnu.');
  }
  ticket.status = status;
  ticket.updatedAt = Date.now();
  return ticket;
}

// ------------------------------------------------------------------ stockage

export async function openStore(file) {
  let state;
  try {
    state = JSON.parse(await readFile(file, 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    state = { members: [], tickets: [], next: 1 };
  }
  let chain = Promise.resolve();
  const save = () => {
    chain = chain.then(async () => {
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(`${file}.tmp`, JSON.stringify(state));
      await rename(`${file}.tmp`, file);
    });
    return chain;
  };
  return { get state() { return state; }, save };
}

/** Le code d'accès : la variable GUILD_CODE, sinon celui du fichier (créé au premier lancement). */
export async function accessCode(file, fromEnv) {
  if (fromEnv) return fromEnv;
  try {
    return (await readFile(file, 'utf8')).trim();
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  const code = randomBytes(5).toString('hex');
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${code}\n`);
  return code;
}

// ------------------------------------------------------------------ HTTP

const digest = (s) => createHash('sha256').update(String(s)).digest();
const sameCode = (a, b) => timingSafeEqual(digest(a), digest(b));

async function readJson(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw fail(413, 'Requête trop grosse.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    throw fail(400, 'JSON invalide.');
  }
}

/**
 * Gestionnaire HTTP : renvoie une fonction (req, res, url) -> true si la requête le concerne.
 * lookup : recherche d'un personnage sur l'armurerie (region, mode, name).
 */
export function guildHandler({ store, code, lookup, name }) {
  const failures = new Map();
  const reply = (res, status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  };

  /** Vérifie le code ; trop d'essais ratés depuis une même adresse sont bloqués une minute. */
  function authorize(req) {
    const ip = req.socket.remoteAddress;
    const now = Date.now();
    const tries = (failures.get(ip) || []).filter((t) => now - t < 60_000);
    if (tries.length >= 10) throw fail(429, 'Trop d\'essais : attends une minute.');
    if (!sameCode(req.headers['x-guild-code'] ?? '', code)) {
      failures.set(ip, [...tries, now]);
      throw fail(401, 'Code de guilde incorrect.');
    }
  }

  async function route(req, url) {
    const { state, save } = store;
    const key = `${req.method} ${url.pathname}`;
    if (key === 'GET /guild/state') return { name, members: state.members, tickets: state.tickets };
    const body = req.method === 'GET' ? {} : await readJson(req);
    switch (key) {
      case 'POST /guild/members': {
        const page = await lookup(body.region, body.mode, body.name);
        const saved = upsertMember(state, toCharacter(page, state.members.find((m) => m.id === memberId(page))?.spec));
        await save();
        return saved;
      }
      case 'POST /guild/members/game': {
        const character = fromGame(body);
        const known = state.members.find((m) => m.id === memberId(character));
        const saved = upsertMember(state, { ...character, spec: known?.spec ?? null });
        // Les métiers d'artisanat lus en jeu remplacent ceux déclarés, s'il y en a.
        const crafts = (Array.isArray(body.character.professions) ? body.character.professions : [])
          .filter((p) => CRAFTS[p?.profession]);
        if (crafts.length) setProfessions(state, saved.id, crafts);
        await save();
        return saved;
      }
      case 'POST /guild/members/remove':
        removeMember(state, body.id);
        await save();
        return { ok: true };
      case 'POST /guild/professions': {
        const saved = setProfessions(state, body.id, body.professions);
        await save();
        return saved;
      }
      case 'POST /guild/recipes': {
        const saved = setRecipes(state, body.id, body.recipes);
        await save();
        return saved;
      }
      case 'POST /guild/tickets': {
        const saved = createTicket(state, body);
        await save();
        return saved;
      }
      case 'POST /guild/tickets/update': {
        const saved = updateTicket(state, body);
        await save();
        return saved;
      }
      default:
        throw fail(404, 'Introuvable.');
    }
  }

  return async (req, res, url) => {
    if (!url.pathname.startsWith('/guild/')) return false;
    try {
      authorize(req);
      reply(res, 200, await route(req, url));
    } catch (e) {
      reply(res, e.status || 500, { error: e.status ? e.message : 'Erreur du serveur.' });
    }
    return true;
  };
}

export { sameCode };
