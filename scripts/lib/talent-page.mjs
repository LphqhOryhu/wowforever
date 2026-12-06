// Lit les talents intégrés dans une page de classe de wowforevertalent.com (propriétés d'un îlot Astro).

const ENTITIES = { quot: '"', apos: "'", lt: '<', gt: '>', amp: '&' };

const unescapeHtml = (text) =>
  text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, e) => {
    if (e[0] !== '#') return ENTITIES[e] ?? all;
    return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
  });

// Encodage Astro : [0] absent, [0, valeur] valeur simple ou objet, [1, [éléments]] tableau.
function decode(value) {
  if (!Array.isArray(value)) return value;
  const [tag, data] = value;
  if (tag === 1) return data.map(decode);
  if (tag !== 0) throw new Error(`Encodage Astro inconnu (${tag})`);
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, decode(v)]));
  }
  return data;
}

/** Renvoie { version, trees: [{ name, talents: [{ name, maxRank, icon, text: [rang 1, …] }] }] }. */
export function parseTalentPage(html) {
  const island = html.match(/<astro-island\b[^>]*component-url="\/_astro\/Calculator\.[^>]*>/)?.[0];
  const props = island && /\bprops="([^"]*)"/.exec(island)?.[1];
  if (!props) throw new Error('Page de talents illisible : calculateur introuvable');
  const parsed = JSON.parse(unescapeHtml(props));
  const gameClass = decode(parsed.gameClass);
  return {
    version: decode(parsed.version),
    trees: gameClass.trees.map((tree) => ({
      name: tree.name,
      talents: tree.talents.map((t) => ({
        name: t.name,
        maxRank: t.maxRank,
        icon: t.icon,
        text: (t.ranks || []).map((r) => r.text),
      })),
    })),
  };
}
