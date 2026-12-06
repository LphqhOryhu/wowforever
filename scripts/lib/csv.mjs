// Lecteur CSV (RFC 4180) : champs entre guillemets, guillemets doublés et retours à la ligne dans un champ.

/** Renvoie les lignes sous forme d'objets, limités aux colonnes demandées. */
export function parseCsv(text, columns) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  let header = null;
  const endRow = () => {
    row.push(field);
    field = '';
    if (!header) {
      header = new Map(row.map((name, i) => [name, i]));
      for (const c of columns) if (!header.has(c)) throw new Error(`CSV : colonne « ${c} » absente`);
    } else if (row.length > 1 || row[0] !== '') {
      rows.push(Object.fromEntries(columns.map((c) => [c, row[header.get(c)] ?? ''])));
    }
    row = [];
  };
  for (let i = text.charCodeAt(0) === 0xfeff ? 1 : 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n') endRow();
    else if (c !== '\r') field += c;
  }
  if (field !== '' || row.length) endRow();
  if (!header) throw new Error('CSV vide');
  return rows;
}
