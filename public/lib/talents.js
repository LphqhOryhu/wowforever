// Règles des arbres de talents. Un arbre : { name, talents: [{ name, row, col, max, gate, any, all }] }.
// « any » : au moins un de ces prérequis au maximum ; « all » : tous. Les indices commencent à 0 dans l'arbre.
// Les rangs d'un build sont une Map « arbre:indice » -> rang.

export const FIRST_TALENT_LEVEL = 10;
export const MAX_LEVEL = 60;
export const BRACKETS = [20, 30, 40, 50, 60];

export const pointsAt = (level) => Math.max(0, Math.min(level, MAX_LEVEL) - FIRST_TALENT_LEVEL + 1);

/** Palier publié correspondant à un niveau (20 pour tout niveau inférieur à 30). */
export const bracketOf = (level) => BRACKETS.findLast((b) => b <= level) ?? BRACKETS[0];

export const rankKey = (tree, index) => `${tree}:${index}`;

/** Type de build à montrer d'abord selon le rôle de la spécialisation. */
export const preferredPurpose = (role) => ({ Tank: 'tank', Healer: 'healing' })[role] || 'dungeon';

export const spentIn = (ranks, tree) =>
  [...ranks].reduce((n, [k, v]) => (k.startsWith(`${tree}:`) ? n + v : n), 0);

export const totalPoints = (ranks) => [...ranks.values()].reduce((a, b) => a + b, 0);

/** Peut-on ajouter un point ? Renvoie null, ou la raison du refus. */
export function blockedReason(trees, ranks, tree, index) {
  const t = trees[tree].talents[index];
  const rank = ranks.get(rankKey(tree, index)) || 0;
  if (rank >= t.max) return 'rang maximum atteint';
  if (spentIn(ranks, tree) < t.gate) return `${t.gate} points requis dans ${trees[tree].fr || trees[tree].name}`;
  const full = (i) => (ranks.get(rankKey(tree, i)) || 0) >= trees[tree].talents[i].max;
  if (t.all.some((i) => !full(i))) return 'prérequis manquant';
  if (t.any.length && !t.any.some(full)) return 'prérequis manquant';
  return null;
}

/**
 * Rejoue une suite de talents [[arbre, indice], ...].
 * Renvoie les rangs obtenus et la première étape illégale (ou null).
 */
export function replay(trees, order) {
  const ranks = new Map();
  for (let step = 0; step < order.length; step++) {
    const [tree, index] = order[step];
    const reason = blockedReason(trees, ranks, tree, index);
    if (reason) return { ranks, error: { step, tree, index, reason } };
    ranks.set(rankKey(tree, index), (ranks.get(rankKey(tree, index)) || 0) + 1);
  }
  return { ranks, error: null };
}

/**
 * Une suite légale qui aboutit à ces rangs (du haut vers le bas des arbres), ou null s'il n'en existe pas.
 * Ce n'est pas un ordre de montée recommandé.
 */
export function orderFromRanks(trees, ranks) {
  const todo = [...ranks]
    .filter(([, n]) => n > 0)
    .map(([k, n]) => {
      const [tree, index] = k.split(':').map(Number);
      return { tree, index, left: n, row: trees[tree].talents[index].row };
    })
    .sort((a, b) => a.row - b.row || a.tree - b.tree || a.index - b.index);
  const order = [];
  const current = new Map();
  for (let left = totalPoints(ranks); left > 0; left--) {
    const next = todo.find((t) => t.left && !blockedReason(trees, current, t.tree, t.index));
    if (!next) return null;
    next.left--;
    current.set(rankKey(next.tree, next.index), (current.get(rankKey(next.tree, next.index)) || 0) + 1);
    order.push([next.tree, next.index]);
  }
  return order;
}

/**
 * Montée point par point à partir des builds publiés par palier (20, 30, 40, 50, 60) : chaque palier part du
 * précédent et prend d'abord les talents les plus profonds qu'il ouvre. Renvoie des tronçons [{ from, order }] :
 * `order[n]` est le point du niveau 10 + n. Un nouveau tronçon commence au palier qui redistribue des talents.
 */
export function levelingPath(trees, layout, builds) {
  const segments = [{ from: FIRST_TALENT_LEVEL, order: [] }];
  let ranks = new Map();
  /** Ajoute des points vers ce build, sans dépasser `limit` points. */
  const climb = (goal, limit) => {
    const { order } = segments.at(-1);
    while (order.length < limit) {
      const open = [...goal]
        .filter(([key, n]) => (ranks.get(key) || 0) < n)
        .map(([key]) => key.split(':').map(Number))
        .filter(([tree, index]) => !blockedReason(trees, ranks, tree, index))
        .sort(([ta, ia], [tb, ib]) => {
          const [a, b] = [trees[ta].talents[ia], trees[tb].talents[ib]];
          return b.row - a.row || a.max - b.max || ta - tb || ia - ib;
        });
      if (!open.length) return;
      order.push(open[0]);
      ranks.set(rankKey(...open[0]), (ranks.get(rankKey(...open[0])) || 0) + 1);
    }
  };
  for (const build of [...builds].sort((a, b) => a.level - b.level)) {
    const goal = decodeBuild(trees, layout, build.code);
    if (!goal) continue;
    if ([...ranks].some(([key, n]) => (goal.get(key) || 0) < n)) {
      climb(goal, pointsAt(build.level - 1));
      segments.push({ from: build.level, order: [] });
      ranks = new Map();
    }
    climb(goal, pointsAt(build.level));
  }
  return segments;
}

// Code d'un build, au format de ForeverDB (site et addon) : « <clé>.<rangs> », un chiffre par talent,
// les arbres séparés par « - », les zéros de fin omis. La clé désigne la disposition des arbres.

export function encodeBuild(trees, layout, ranks) {
  const parts = trees.map((tree, t) =>
    tree.talents.map((_, i) => ranks.get(rankKey(t, i)) || 0).join('').replace(/0+$/, ''));
  return `${layout}.${parts.join('-').replace(/-+$/, '')}`;
}

/** Renvoie les rangs d'un code, ou null s'il ne correspond pas à ces arbres ou n'est pas jouable. */
export function decodeBuild(trees, layout, code) {
  const m = /^([\da-f]{6})\.([\d-]*)$/.exec(String(code || '').trim());
  if (!m || m[1] !== layout) return null;
  const parts = m[2].split('-');
  if (parts.length > trees.length || parts.some((p, t) => p.length > trees[t].talents.length)) return null;
  const ranks = new Map();
  parts.forEach((part, t) => [...part].forEach((c, i) => {
    if (c !== '0') ranks.set(rankKey(t, i), Number(c));
  }));
  if ([...ranks].some(([k, n]) => {
    const [t, i] = k.split(':').map(Number);
    return n > trees[t].talents[i].max;
  })) return null;
  if (totalPoints(ranks) > pointsAt(MAX_LEVEL)) return null;
  return orderFromRanks(trees, ranks) ? ranks : null;
}
