// Lecture d'une fiche de personnage de l'armurerie armorywowforever.com : la page contient ses données en JSON.
// Le serveur local ne lit que les fiches demandées, une par seconde au plus (crawl-delay du site), et garde chaque
// réponse dix minutes. L'API du site (/api/) est interdite aux robots : elle n'est jamais appelée.
const HOST = 'armorywowforever.com';
export const REGIONS = ['us', 'eu'];
export const MODES = ['normal', 'pvp', 'rp', 'pvp_rp'];
const NAME = /^\p{L}[\p{L} '-]{1,23}$/u;
const MIN_DELAY = 1000;
const KEEP = 10 * 60 * 1000;

/** Adresse de la fiche, ou null si la recherche est invalide. */
export function characterUrl(region, mode, name) {
  const clean = String(name ?? '').trim();
  if (!REGIONS.includes(region) || !MODES.includes(mode) || !NAME.test(clean)) return null;
  return `https://${HOST}/c/forever/${region}/${mode}/${encodeURIComponent(clean.replace(/\s+/g, '-'))}`;
}

/** Le personnage lu dans les données JSON de la page, ou null si la page n'a pas la forme attendue. */
export function parseCharacterPage(html) {
  const found = /<script type="application\/json" id="char-data">([\s\S]*?)<\/script>/.exec(html);
  if (!found) return null;
  let d;
  try {
    d = JSON.parse(found[1]);
  } catch {
    return null;
  }
  if (!d || typeof d.name !== 'string' || !Array.isArray(d.items)) return null;
  return {
    name: d.name,
    level: Number(d.level) || 0,
    race: String(d.race ?? ''),
    className: String(d.className ?? ''),
    faction: d.faction === 'HORDE' ? 'HORDE' : 'ALLIANCE',
    guild: typeof d.guild === 'string' ? d.guild : null,
    gearscore: Number(d.gearscore) || 0,
    items: d.items.filter((i) => Number.isInteger(i?.id))
      .map((i) => ({ id: i.id, slot: String(i.slot ?? ''), name: String(i.name ?? ''), enchant: i.enchant ?? null })),
    stats: Object.fromEntries(Object.entries(d.stats ?? {}).filter(([, v]) => typeof v === 'number')),
    fetchedAt: Number(d.fetchedAt) || Date.now(),
  };
}

/**
 * La réponse est la page d'attente de la protection anti-robot (Cloudflare) au lieu de la fiche : le site refuse
 * les recherches automatiques. On ne la contourne pas.
 */
export function isChallenge(status, headers, body = '') {
  if (headers?.get?.('cf-mitigated') === 'challenge') return true;
  return (status === 403 || status === 503) && /<title>Just a moment\.\.\.<\/title>|challenge-platform/i.test(body);
}
export const CHALLENGE_MESSAGE = 'L’armurerie bloque les recherches automatiques (protection anti-robot) : importe ' +
  'ton personnage en jeu, dans l’onglet « Mon équipement » de ta classe.';

const fail = (status, message) => Object.assign(new Error(message), { status });
const cache = new Map();
let queue = Promise.resolve();
let last = 0;

/** Cherche un personnage ; renvoie { ...fiche, region, mode }. */
export function lookup(region, mode, name) {
  const url = characterUrl(region, mode, name);
  if (!url) return Promise.reject(fail(400, 'Recherche invalide : région, mode ou nom incorrect.'));
  const known = cache.get(url);
  if (known && Date.now() - known.at < KEEP) return Promise.resolve(known.value);
  const run = queue.then(async () => {
    await new Promise((r) => setTimeout(r, Math.max(0, last + MIN_DELAY - Date.now())));
    last = Date.now();
    let res;
    try {
      res = await fetch(url, {
        headers: { 'User-Agent': 'forever-gg-importer/0.4', Accept: 'text/html' }, signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw fail(502, 'L’armurerie ne répond pas.');
    }
    if (new URL(res.url).hostname !== HOST) throw fail(502, 'Réponse inattendue de l’armurerie.');
    const html = await res.text();
    if (isChallenge(res.status, res.headers, html.slice(0, 20_000))) throw fail(503, CHALLENGE_MESSAGE);
    if (res.status === 404) throw fail(404, 'Personnage introuvable sur cette région et ce mode.');
    if (!res.ok) throw fail(502, `L’armurerie a répondu ${res.status}.`);
    const character = html.length < 3_000_000 && parseCharacterPage(html);
    if (!character) throw fail(502, 'Personnage introuvable, ou la page de l’armurerie a changé de forme.');
    const value = { ...character, region, mode };
    cache.set(url, { at: Date.now(), value });
    return value;
  });
  queue = run.catch(() => {});
  return run;
}
