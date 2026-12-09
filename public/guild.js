// Accès aux données partagées de la guilde : code d'accès, identité du joueur et appels au serveur.
const KEY = 'forever-gg-guild';

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

const stored = read();
/**
 * Site statique (GitHub Pages) : pas de serveur, donc ni guilde partagée ni recherche sur l'armurerie. Tout le
 * reste fonctionne dans le navigateur.
 */
export const serverless = /\.github\.io$/.test(location.hostname);

/** code : code de la guilde ; me : identifiant de mon personnage ; state : dernières données reçues. */
export const guild = { code: stored.code || '', me: stored.me || '', state: null, error: '', at: 0 };

export function setGuild(patch) {
  Object.assign(guild, patch);
  try {
    localStorage.setItem(KEY, JSON.stringify({ code: guild.code, me: guild.me }));
  } catch {
    // Stockage indisponible : le code ne sera gardé que le temps de la visite.
  }
}

export const codeHeaders = () => (guild.code ? { 'x-guild-code': guild.code } : {});

export async function call(path, body) {
  const res = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { ...codeHeaders(), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Le serveur de la guilde ne répond pas.');
  return data;
}

/** Recharge les données de la guilde (au plus toutes les 15 s, sauf si force). Renvoie null sans accès. */
export async function loadGuild(force = false) {
  if (!guild.code || serverless) {
    guild.state = null;
    return null;
  }
  if (!force && guild.state && Date.now() - guild.at < 15_000) return guild.state;
  try {
    guild.state = await call('/guild/state');
    guild.error = '';
  } catch (e) {
    guild.state = null;
    guild.error = e.message;
  }
  guild.at = Date.now();
  return guild.state;
}

export const myMember = () => guild.state?.members.find((m) => m.id === guild.me);

/** Ajoute (ou actualise) un personnage à partir de l'import en jeu (parseExport). */
export async function addMemberFromGame(region, mode, got) {
  if (!got.ids.length || !got.name) {
    throw new Error('Texte incomplet : colle le texte donné par /fgg (addon ForeverGG) ou par les quatre lignes.');
  }
  const member = await call('/guild/members/game', {
    region, mode,
    character: {
      name: got.name, cls: got.cls, race: got.race || '', level: got.level, side: got.side,
      items: got.items || [], professions: got.professions,
    },
  });
  await loadGuild(true);
  return member;
}

/** Ajoute (ou actualise) un personnage : la région choisie d'abord, puis l'autre. */
export async function addMember({ region, mode, name }) {
  let first;
  for (const r of [region, region === 'us' ? 'eu' : 'us']) {
    try {
      const member = await call('/guild/members', { region: r, mode, name });
      await loadGuild(true);
      return member;
    } catch (e) {
      first ||= e;
    }
  }
  throw new Error(`${first.message} Cherché en Amériques et en Europe.`);
}
