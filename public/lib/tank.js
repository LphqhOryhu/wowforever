// Simulateur tank du druide : indicateurs (KPI) calculés sur les seules statistiques des objets, personnage nu,
// sans talent, forme, sort, buff ni effet « Équipé » ou « Utiliser ».
//
// Formules de WoW Classic 1.12, que Forever n'a pas confirmées. Les objets de Forever expriment l'esquive, le
// toucher et le critique en score : la conversion retenue est celle du niveau 60, que les objets confirment
// (un objet « +1 % d'esquive » de Classic a 12 en esquive dans Forever). La défense reste en points.

export const CONVERSION = {
  dodge: 12, // score d'esquive pour 1 %
  hit: 10, // score de toucher pour 1 %
  crit: 14, // score de critique pour 1 %
  expertise: 2.5, // score d'expertise par point d'expertise
  defense: 0.04, // % d'esquive, de raté et de critique subi par point de défense
  agility: 20, // agilité pour 1 % d'esquive et 1 % de critique (druide, niveau 60)
  stamina: 10, // PV par point d'endurance
  strength: 2, // puissance d'attaque par point de force (druide)
};

const STAT = {
  agility: 3, strength: 4, stamina: 7, defense: 12, dodge: 13, hit: 31, crit: 32, expertise: 37, ap: 38, regen: 46,
  bonusArmor: 50,
};

// Ce que l'ennemi évite de nos attaques de face (Classic), selon son écart de niveau avec nous : 0 à 3 niveaux.
const ENEMY_MISS = [5, 5.5, 6, 8];
const ENEMY_DODGE = [5, 5.5, 6, 6.5];
const ENEMY_PARRY = [5, 5.5, 6, 14];
// Emplacements d'objet (inv) des armes de corps à corps : une main, main droite, deux mains. Le druide ne se bat
// pas à deux armes : seule l'arme de la main droite (ou à deux mains) frappe.
const MELEE_INV = new Set([13, 17, 21]);
const at = (table, diff) => table[Math.min(diff, 3)] + Math.max(0, diff - 3) * 2;

/**
 * Dégâts bruts par seconde d'un ennemi, avant évitement et armure : estimation à partir de Classic, à corriger
 * dans la page si tu connais mieux. Normal : 0,5 + 0,35 × niveau + 0,016 × niveau² (≈ 25 au niveau 30, 79 au 60) ;
 * élite : 2,5 fois plus ; boss de raid : 600.
 */
export function enemyDps(kind, attackerLevel) {
  if (kind === 'boss') return 600;
  const normal = 0.5 + 0.35 * attackerLevel + 0.016 * attackerLevel ** 2;
  return kind === 'elite' ? 2.5 * normal : normal;
}

/** Base nue par défaut quand elle n'est pas saisie : estimation pour un druide (PV et puissance d'attaque). */
export const defaultBase = (level) => ({ hp: 25 * level, ap: 2 * level, armor: 0, dodge: 0 });

/** Part des dégâts physiques arrêtée par l'armure, face à un attaquant de ce niveau (75 % au plus). */
export function armorReduction(armor, attackerLevel) {
  if (armor <= 0) return 0;
  const k = attackerLevel < 60 ? 400 + 85 * attackerLevel : 467.5 * attackerLevel - 22167.5;
  return Math.min(0.75, armor / (armor + k));
}

/**
 * Total des statistiques d'une liste d'objets, plus une base nue facultative : { hp, armor, dodge } relevés sur le
 * personnage déshabillé (l'esquive nue comprend déjà son agilité de base).
 */
export function totals(items, base = {}) {
  const t = { hp: base.hp || 0, armor: base.armor || 0, baseDodge: base.dodge || 0, baseAp: base.ap || 0 };
  for (const key of ['agility', 'strength', 'stamina', 'defense', 'dodge', 'hit', 'crit', 'expertise', 'ap', 'regen']) {
    t[key] = 0;
  }
  for (const item of items) {
    if (!item) continue;
    const s = item.stats || {};
    for (const [key, id] of Object.entries(STAT)) {
      if (key === 'bonusArmor') t.armor += s[id] || 0;
      else t[key] += s[id] || 0;
    }
    t.armor += item.armor || 0;
  }
  // Dégâts par seconde de l'arme de corps à corps (0 à mains nues).
  t.weaponDps = Math.max(0, ...items.filter((i) => i && MELEE_INV.has(i.inv)).map((i) => i.dps || 0));
  t.hp += t.stamina * CONVERSION.stamina;
  return t;
}

/**
 * Les KPI d'un tank pour un équipement (liste d'objets). options : attackerLevel, playerLevel (par défaut le même),
 * base (personnage nu), dps (dégâts bruts par seconde de l'ennemi). Pourcentages en points (5 = 5 %).
 */
export function tankKpis(items, { attackerLevel, playerLevel = attackerLevel, base, dps = 0 } = {}) {
  const t = totals(items, base);
  const diff = Math.max(0, attackerLevel - playerLevel);
  const reduction = armorReduction(t.armor, attackerLevel);
  const dodge = t.baseDodge + t.agility / CONVERSION.agility + t.dodge / CONVERSION.dodge + t.defense * CONVERSION.defense;
  const miss = t.defense * CONVERSION.defense;
  // Un ennemi plus fort que nous rate moins : 0,04 % d'esquive et de raté en moins par point de compétence d'écart.
  const avoidance = Math.max(0, Math.min(100, dodge + miss - 2 * 0.04 * 5 * diff));
  const hit = t.hit / CONVERSION.hit;
  const expertise = t.expertise / CONVERSION.expertise;
  const crit = t.agility / CONVERSION.agility + t.crit / CONVERSION.crit;
  const ap = t.baseAp + t.strength * CONVERSION.strength + t.ap;
  // Part de nos attaques qui touchent un ennemi de face : raté réduit par le toucher, esquive et parade par
  // l'expertise (0,25 % par point).
  const landed = Math.max(0, 100 - Math.max(0, at(ENEMY_MISS, diff) - hit)
    - Math.max(0, at(ENEMY_DODGE, diff) - 0.25 * expertise) - Math.max(0, at(ENEMY_PARRY, diff) - 0.25 * expertise));
  const taken = 100 * (1 - avoidance / 100) * (1 - reduction);
  // Dégâts qui nous atteignent chaque seconde, moins ce que l'on régénère.
  const incoming = Math.max(0.01, dps * (taken / 100) - t.regen / 5);
  // Attaque automatique, sans forme : (DPS de l'arme + PA / 14) × attaques qui touchent × (1 + critique).
  // Sans forme ni technique, la menace d'un coup est égale à ses dégâts.
  const dealt = (t.weaponDps + ap / 14) * (landed / 100) * (1 + crit / 100);
  return {
    hp: t.hp,
    armor: t.armor,
    reduction: 100 * reduction,
    // Vie effective : dégâts physiques bruts encaissables, armure comprise.
    ehp: t.hp / (1 - reduction),
    dodge,
    miss,
    avoidance,
    critTaken: t.defense * CONVERSION.defense, // critiques subis en moins
    // Sur 100 de dégâts bruts d'un attaquant, ce qui passe l'évitement puis l'armure.
    taken,
    mitigation: 100 - taken,
    regen: t.regen,
    // Secondes avant de mourir, seul face à l'ennemi, sans soin.
    survival: dps > 0 ? t.hp / incoming : 0,
    // Dégâts reçus par seconde au total : après évitement et armure, moins la régénération.
    incoming,
    ap,
    hit,
    crit,
    expertise,
    landed,
    weaponDps: t.weaponDps,
    dealt,
  };
}

// Ordre d'affichage, nom, unité, nombre de décimales et sens (+1 : plus c'est haut mieux c'est).
export const KPIS = [
  ['survival', 'Temps de survie', ' s', 1, 1, 'Secondes seul face à l\'ennemi choisi, sans soin : PV / (dégâts reçus − régénération)'],
  ['dealt', 'Dégâts infligés', ' /s', 1, 1, 'Attaque automatique seule : (DPS de l\'arme + PA / 14) × attaques qui touchent × (1 + critique). Sans forme, la menace est égale aux dégâts'],
  ['incoming', 'Dégâts subis', ' /s', 1, -1, 'Dégâts de l\'ennemi choisi qui t\'atteignent chaque seconde, après évitement et armure, moins la régénération'],
  ['ehp', 'Vie effective', '', 0, 1, 'PV / (1 − réduction de l\'armure)'],
  ['taken', 'Part des dégâts subie', ' %', 1, -1, 'Part de 100 dégâts bruts qui passe l\'évitement puis l\'armure'],
  ['avoidance', 'Évitement', ' %', 2, 1, 'Esquive + raté'],
  ['reduction', 'Réduction par l\'armure', ' %', 1, 1, 'Formule de Classic, selon le niveau de l\'attaquant'],
  ['hp', 'Points de vie', '', 0, 1, '10 par point d\'endurance'],
  ['armor', 'Armure', '', 0, 1, 'Armure des objets, sans la forme d\'ours'],
  ['dodge', 'Esquive', ' %', 2, 1, 'Agilité / 20, score d\'esquive / 12, défense × 0,04'],
  ['critTaken', 'Critiques subis en moins', ' %', 2, 1, 'Défense × 0,04'],
  ['ap', 'Puissance d\'attaque', '', 0, 1, 'Force × 2 + puissance d\'attaque'],
  ['hit', 'Toucher', ' %', 2, 1, 'Score de toucher / 10'],
  ['crit', 'Critique', ' %', 2, 1, 'Agilité / 20 + score de critique / 14'],
  ['expertise', 'Expertise', '', 1, 1, 'Score d\'expertise / 2,5'],
  ['weaponDps', 'DPS de l\'arme', '', 1, 1, 'Dégâts par seconde de l\'arme de corps à corps, 0 à mains nues'],
  ['landed', 'Attaques qui touchent', ' %', 1, 1, 'Raté, esquive et parade de l\'ennemi de face, réduits par le toucher et l\'expertise'],
  ['regen', 'Régénération', ' PV/5 s', 0, 1, 'Points de vie rendus toutes les 5 s par les objets'],
];

/** Variation de chaque KPI quand on remplace un objet par un autre dans l'équipement. */
export function kpiDelta(items, from, to, options) {
  const before = tankKpis(items, options);
  const swapped = items.filter((i) => i !== from);
  if (to) swapped.push(to);
  const after = tankKpis(swapped, options);
  return Object.fromEntries(Object.keys(before).map((k) => [k, after[k] - before[k]]));
}

// ---------------------------------------------------------------- indice tank

/**
 * Composantes de l'indice : KPI, nom, poids par défaut (en %) et sens (+1 : plus c'est haut mieux c'est ;
 * -1 : plus c'est bas mieux c'est).
 */
export const COMPONENTS = [
  ['survival', 'Temps de survie', 30, 1],
  ['dealt', 'Dégâts infligés (menace)', 30, 1],
  ['incoming', 'Dégâts subis', 20, -1],
  ['hp', 'Points de vie', 15, 1],
  ['regen', 'Régénération', 5, 1],
];
const senseOf = (key) => COMPONENTS.find((c) => c[0] === key)?.[3] ?? 1;

/**
 * Part (1 = le meilleur atteignable) d'une composante. best : le meilleur atteignable sur cette composante seule,
 * le maximum ou, pour les dégâts subis, le minimum. null si la composante ne se mesure pas.
 */
export function componentRatio(key, kpis, best) {
  if (senseOf(key) > 0) return best > 0 ? kpis[key] / best : null;
  if (!(best > 0)) return null;
  return best / Math.max(kpis[key], 0.01);
}

/** Valeur brute de l'indice : somme pondérée des composantes, chacune rapportée au meilleur atteignable. */
export function indexValue(kpis, weights, maxima) {
  let total = 0;
  for (const [key] of COMPONENTS) total += (weights[key] || 0) * (componentRatio(key, kpis, maxima[key]) ?? 0);
  return total;
}

/**
 * Meilleur équipement selon une fonction de valeur, par montée de coordonnées : on améliore un emplacement à la
 * fois, les autres fixés, jusqu'à ne plus rien gagner (au plus `passes` tours).
 * choices : { slot: [objets possibles] } ; start : { slot: [objets portés] }. Les paires (anneaux, bijoux) prennent
 * deux objets différents ; une arme à deux mains exclut main droite et main gauche.
 */
export function optimize(choices, start, value, passes = 3) {
  const gear = Object.fromEntries(Object.entries(start).map(([k, v]) => [k, [...v]]));
  const flat = () => Object.values(gear).flat();
  let best = value(flat());
  const tryGear = (mutate) => {
    const saved = Object.fromEntries(Object.entries(gear).map(([k, v]) => [k, [...v]]));
    mutate();
    const v = value(flat());
    if (v > best + 1e-12) {
      best = v;
      return true;
    }
    for (const k of Object.keys(gear)) delete gear[k];
    Object.assign(gear, saved);
    return false;
  };
  for (let pass = 0; pass < passes; pass++) {
    let changed = false;
    for (const [slot, list] of Object.entries(choices)) {
      const size = slot === 'finger' || slot === 'trinket' ? 2 : 1;
      for (const item of list) {
        for (let n = 0; n < size; n++) {
          if ((gear[slot] || []).includes(item)) break;
          changed = tryGear(() => {
            const own = [...(gear[slot] || [])];
            own[Math.min(n, own.length)] = item;
            gear[slot] = own.slice(0, size);
            if (slot === '2h') { delete gear.mh; delete gear.oh; }
            if (slot === 'mh' || slot === 'oh') delete gear['2h'];
          }) || changed;
        }
      }
    }
    if (!changed) break;
  }
  return { gear, value: best };
}

/** Meilleur des deux ensembles d'armes : deux mains seule, ou main droite et main gauche. */
export function optimizeWeapons(choices, start, value, passes) {
  const without = (keys) => Object.fromEntries(Object.entries(choices).filter(([k]) => !keys.includes(k)));
  const startWithout = (keys) => Object.fromEntries(Object.entries(start).filter(([k]) => !keys.includes(k)));
  const twoHand = optimize(without(['mh', 'oh']), startWithout(['mh', 'oh']), value, passes);
  const pair = optimize(without(['2h']), startWithout(['2h']), value, passes);
  return twoHand.value >= pair.value ? twoHand : pair;
}

/**
 * Indice tank sur 100 : 100 pour le meilleur équipement accessible selon l'indice. Chaque KPI est rapporté au
 * maximum qu'on peut atteindre sur lui seul, puis pondéré.
 * choices : objets possibles par emplacement ; worn : objets portés par emplacement.
 */
export function tankIndex(choices, worn, kpiOptions, weights) {
  const kpisOf = (items) => tankKpis(items, kpiOptions);
  const empty = Object.fromEntries(Object.keys(choices).map((k) => [k, []]));
  const maxima = {};
  for (const [key, , , sense] of COMPONENTS) {
    maxima[key] = sense * optimizeWeapons(choices, empty, (items) => sense * kpisOf(items)[key], 2).value;
  }
  const value = (items) => indexValue(kpisOf(items), weights, maxima);
  const ideal = optimizeWeapons(choices, worn, value, 3);
  const current = value(Object.values(worn).flat());
  const score = (items) => (100 * value(items)) / (ideal.value || 1);
  return { score: score(Object.values(worn).flat()), current, ideal, maxima, value, scoreOf: score };
}

// ---------------------------------------------------------------- bilan selon l'indice

// Emplacements du bilan : les anneaux et les bijoux comptent deux fois, les armes forment un seul ensemble.
const REPORT_SLOTS = [
  ['head'], ['neck'], ['shoulder'], ['back'], ['chest'], ['wrist'], ['hands'], ['waist'], ['legs'], ['feet'],
  ['finger', 0], ['finger', 1], ['trinket', 0], ['trinket', 1], ['weapons'], ['ranged'],
];
const WEAPONS = ['2h', 'mh', 'oh'];

/**
 * Bilan d'équipement selon l'indice tank, de même forme que le bilan par poids de statistiques :
 * { score, rows, weakest }. Chaque ligne note l'emplacement sur 100 : ce que l'objet porté apporte à l'indice
 * (par rapport à l'emplacement vide), rapporté à ce qu'y apporterait l'objet idéal (100 si on le porte déjà).
 * index : résultat de tankIndex ; worn et ideal : objets par emplacement ; opaque : emplacements portés mais
 * inconnus des données.
 */
export function tankReport(index, worn, ideal, opaque = {}) {
  const flat = (gear) => Object.values(gear).flat();
  const now = index.value(flat(worn));
  // empty : l'équipement sans les objets de la ligne ; gear : avec l'objet idéal à leur place.
  const pctWith = (gear, empty) => {
    const bare = index.value(flat(empty));
    const best = index.value(flat(gear));
    if (best <= now) return 100;
    if (best <= bare) return 0;
    // Un objet à chercher reste sous 100, même à un arrondi près.
    return Math.max(0, Math.min(99, Math.round((100 * (now - bare)) / (best - bare))));
  };
  const rows = [];
  for (const [key, n] of REPORT_SLOTS) {
    if (key === 'weapons') {
      const own = WEAPONS.flatMap((k) => worn[k] || []);
      const best = WEAPONS.flatMap((k) => ideal[k] || []);
      if (!own.length && !best.length) continue;
      const targets = best.filter((i) => !own.includes(i));
      const empty = { ...worn };
      for (const k of WEAPONS) delete empty[k];
      const gear = { ...empty };
      for (const k of WEAPONS) if (ideal[k]) gear[k] = ideal[k];
      rows.push({
        key, own: own.map((i) => i.id), unknown: Boolean(WEAPONS.some((k) => opaque[k])),
        targets: targets.map((item) => ({ item })), pct: targets.length ? pctWith(gear, empty) : 100,
      });
      continue;
    }
    const best = ideal[key] || [];
    // Pour une paire, les objets idéaux déjà portés d'abord, puis les autres face aux objets idéaux qui manquent.
    const owned = worn[key] || [];
    const own = [...owned.filter((i) => best.includes(i)), ...owned.filter((i) => !best.includes(i))];
    const missing = best.filter((i) => !owned.includes(i));
    const kept = own.length - owned.filter((i) => !best.includes(i)).length;
    const slot = n ?? 0;
    const mine = own[slot];
    const target = n === undefined ? missing[0] : slot >= kept ? missing[slot - kept] : undefined;
    if (!mine && !target) continue;
    const empty = { ...worn, [key]: own.filter((i) => i !== mine) };
    const gear = { ...empty, [key]: [...empty[key], target] };
    rows.push({
      key, pair: n, own: mine ? [mine.id] : [], unknown: Boolean(opaque[key]) && slot >= own.length,
      targets: target ? [{ item: target }] : [], pct: target ? pctWith(gear, empty) : 100,
    });
  }
  const counted = rows.filter((r) => !r.unknown);
  return {
    score: Math.min(100, Math.round(index.score)),
    rows,
    weakest: counted.filter((r) => r.pct < 100).sort((a, b) => a.pct - b.pct).slice(0, 3),
  };
}

/**
 * Améliorations selon l'indice tank : pour chaque emplacement, les objets accessibles qui font monter l'indice si
 * on les met à la place de ce qu'on porte (le moins bon des deux pour une paire), du plus gros gain au plus petit.
 * Rend une ligne par emplacement : { key, item, replaces, empty, gain (points sur 100), alternatives }.
 */
export function tankUpgrades(index, worn, choices, opaque = {}) {
  const score = index.scoreOf(Object.values(worn).flat());
  const wears2h = Boolean(worn['2h']?.length);
  const out = [];
  for (const [key, list] of Object.entries(choices)) {
    if (opaque[key]) continue;
    // On garde l'ensemble d'armes porté : deux mains seule, ou main droite et main gauche.
    if (wears2h && (key === 'mh' || key === 'oh')) continue;
    if (!wears2h && key === '2h' && (worn.mh?.length || worn.oh?.length)) continue;
    const own = worn[key] || [];
    const size = key === 'finger' || key === 'trinket' ? 2 : 1;
    const ranked = [];
    for (const item of list) {
      if (own.includes(item)) continue;
      // Remplir un emplacement vide, sinon remplacer l'objet dont le départ coûte le moins.
      const swaps = own.length < size ? [null] : own;
      let best = null;
      for (const from of swaps) {
        const gear = { ...worn, [key]: [...own.filter((i) => i !== from), item] };
        const gain = index.scoreOf(Object.values(gear).flat()) - score;
        if (!best || gain > best.gain) best = { gain, from };
      }
      if (best.gain > 0.05) ranked.push({ item, gain: best.gain, replaces: best.from });
    }
    if (!ranked.length) continue;
    ranked.sort((a, b) => b.gain - a.gain);
    const [top, ...rest] = ranked;
    out.push({
      key, item: top.item, replaces: top.replaces?.id ?? null, empty: !top.replaces, gain: top.gain,
      alternatives: rest.slice(0, 2).map((r) => r.item),
    });
  }
  return out.sort((a, b) => b.gain - a.gain);
}
