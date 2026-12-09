// Donjons saisis à la main (manual/dungeons.json), pour ceux que ForeverDB ne publie pas encore.
//
// ForeverDB connaît souvent déjà leurs objets, mais les rattache à une créature anonyme (« NPC 258905 »). Le fichier
// dit quel boss les laisse tomber : on remplace ce butin de créature par une provenance « donjon ».

const QUALITY = new Set([0, 1, 2, 3, 4, 5]);
const SIDE = new Set(['a', 'h']);

/** Vérifie le fichier ; renvoie la liste des erreurs, vide s'il est bon. */
export function checkManual(doc) {
  const errors = [];
  if (!Array.isArray(doc?.dungeons)) return ['« dungeons » doit être une liste'];
  const maps = new Set();
  const item = (it, where) => {
    if (!Number.isInteger(it?.id) || it.id <= 0) errors.push(`${where} : identifiant d'objet manquant ou invalide`);
    if (typeof it?.name !== 'string' || !it.name) errors.push(`${where} : nom d'objet manquant (${it?.id})`);
    if (it?.quality !== undefined && it.quality !== null && !QUALITY.has(it.quality)) {
      errors.push(`${where} : qualité ${it.quality} invalide pour ${it.id} (0 à 5)`);
    }
  };
  for (const [n, d] of doc.dungeons.entries()) {
    const at = `donjon ${d?.name || n + 1}`;
    if (!Number.isInteger(d?.map)) errors.push(`${at} : « map » (identifiant de carte) manquant`);
    else if (maps.has(d.map)) errors.push(`${at} : carte ${d.map} en double`);
    maps.add(d?.map);
    const [min, max] = d?.levels || [];
    if (!(Number.isInteger(min) && Number.isInteger(max) && min >= 1 && min <= max && max <= 60)) {
      errors.push(`${at} : « levels » doit valoir [min, max], entre 1 et 60`);
    }
    if (!Array.isArray(d?.bosses) || !d.bosses.length) errors.push(`${at} : aucun boss`);
    const names = new Set();
    for (const b of d?.bosses || []) {
      if (!b?.name) errors.push(`${at} : boss sans nom`);
      if (names.has(b?.name)) errors.push(`${at} : boss « ${b.name} » en double`);
      names.add(b?.name);
      if (b?.npc !== undefined && !Number.isInteger(b.npc)) errors.push(`${at}, ${b.name} : « npc » invalide`);
      for (const it of b?.loot || []) item(it, `${at}, ${b.name}`);
    }
    for (const q of d?.quests || []) {
      item(q, `${at}, quête ${q?.quest}`);
      if (!q?.quest) errors.push(`${at} : récompense ${q?.id} sans nom de quête`);
      if (q?.side !== undefined && !SIDE.has(q.side)) errors.push(`${at}, quête ${q.quest} : « side » vaut a ou h`);
    }
  }
  return errors;
}

/**
 * Fusionne les donjons saisis avec les données de ForeverDB, en place.
 * - itemLines : lignes d'objets de ForeverDB (id → champs), complétées et corrigées ;
 * - dungeonInfo : informations par donjon (quêtes, zone) ;
 * Renvoie les donjons au format de ns.lootDB.inst, et la qualité des objets saisis.
 */
export function mergeManual(doc, { itemLines, dungeonInfo, known = new Set() }) {
  const instances = [];
  const qualities = new Map();
  const report = { replaced: 0, added: 0, skipped: [] };

  for (const d of doc.dungeons) {
    if (known.has(d.map)) {
      // ForeverDB publie désormais ce donjon : ses données l'emportent.
      report.skipped.push(d.name);
      continue;
    }
    const questIds = new Set();
    const bosses = d.bosses.map((b) => {
      const seen = new Set();
      for (const it of b.loot || []) {
        if (it.quality != null) qualities.set(it.id, it.quality);
        const fields = itemLines.get(it.id) || newLine(it, itemLines);
        const sources = (fields[7] || '').split('~').filter(Boolean);
        // Le butin de la créature anonyme de ce boss devient du butin de donjon, avec le même taux.
        const own = (s) => s.startsWith('m^') && b.npc && Number(s.split('^')[1]) === b.npc;
        const old = sources.find(own);
        if (old) report.replaced++;
        else report.added++;
        const rate = old?.split('^')[3] || '';
        const label = old?.split('^').at(-1) || 'g';
        if (label === 's') seen.add(it.id);
        const kept = sources.filter((s) => !own(s) && !s.startsWith(`d^${d.map}^`));
        fields[7] = [`d^${d.map}^${b.name}^${rate}^0^${label}`, ...kept].join('~');
        fields[2] = groupsFor(fields[2], kept);
      }
      return {
        npc: b.npc,
        name: b.name,
        encounter: b.encounter,
        optional: b.optional || undefined,
        // « f » : vu en jeu d'après ForeverDB ; « g » : seulement d'après le guide.
        loot: (b.loot || []).map((it) => `${it.id}::${seen.has(it.id) ? 'f' : 'g'}`).join(';'),
      };
    });
    for (const q of d.quests || []) {
      if (q.quality != null) qualities.set(q.id, q.quality);
      const fields = itemLines.get(q.id);
      if (!fields) continue;
      fields[7] = (fields[7] || '').split('~').filter(Boolean).map((s) => {
        const p = s.split('^');
        if (p[0] !== 'q' || p[2] !== q.quest) return s;
        questIds.add(p[1]);
        // Quête réservée à un camp quand ForeverDB ne le dit pas.
        if (q.side && !p[4]) p[4] = q.side;
        return p.join('^');
      }).join('~');
    }
    const info = (dungeonInfo[d.map] ||= {});
    info.zone ||= d.zone;
    info.q = [...new Set([...(info.q || '').split(' ').filter(Boolean), ...questIds])].join(' ');
    instances.push({
      id: d.map, name: d.name, kind: 'dungeon', open: true, forever: true, manual: true,
      lv: `${d.levels[0]}-${d.levels[1]}`, orderKnown: d.bossOrderKnown !== false, bosses,
    });
  }
  return { instances, qualities, report };
}

/** Ligne vide pour un objet que ForeverDB ne connaît pas encore. */
function newLine(it, itemLines) {
  const fields = [it.id.toString(36), it.name, '', '', '', '', '', ''];
  itemLines.set(it.id, fields);
  return fields;
}

/** Groupes de provenances : « d » pour donjon, et « w » (butin mondial) seulement s'il en reste un. */
function groupsFor(groups = '', kept) {
  const world = kept.some((s) => /^[mow]\^/.test(s));
  const letters = new Set(groups);
  if (!world) letters.delete('w');
  letters.add('d');
  return [...letters].join('');
}
