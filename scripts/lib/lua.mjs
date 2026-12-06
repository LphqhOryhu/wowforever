// Lecteur des littéraux Lua (tables, chaînes, nombres) des fichiers de données. N'exécute aucun code.

const ESCAPES = { n: '\n', t: '\t', r: '\r', '"': '"', "'": "'", '\\': '\\', '\n': '\n' };
const WORDS = { true: true, false: false, nil: null };

/**
 * Lit la valeur qui commence à `start`.
 * refs : tables locales déjà lues ({ T: [...] }), pour résoudre les références « T[3] ».
 */
export function parseValueAt(src, start, refs = {}) {
  let i = start;

  const fail = (msg) => {
    throw new Error(`Lua: ${msg} (position ${i}: ${JSON.stringify(src.slice(i, i + 40))})`);
  };

  function skip() {
    for (;;) {
      while (/\s/.test(src[i] ?? '')) i++;
      if (src.startsWith('--', i)) {
        const end = src.indexOf('\n', i);
        i = end < 0 ? src.length : end + 1;
      } else return;
    }
  }

  // [==[ ... ]==] ; renvoie null si le texte n'ouvre pas une chaîne longue.
  function longString() {
    const open = /\[(=*)\[/y;
    open.lastIndex = i;
    const m = open.exec(src);
    if (!m) return null;
    const close = `]${m[1]}]`;
    let from = open.lastIndex;
    if (src[from] === '\r') from++;
    if (src[from] === '\n') from++;
    const end = src.indexOf(close, from);
    if (end < 0) fail('chaîne longue non fermée');
    i = end + close.length;
    return src.slice(from, end);
  }

  function quoted() {
    const q = src[i++];
    let out = '';
    while (i < src.length && src[i] !== q) {
      if (src[i] !== '\\') {
        out += src[i++];
        continue;
      }
      const digits = /\d{1,3}/y;
      digits.lastIndex = i + 1;
      const d = digits.exec(src);
      if (d) {
        // \ddd désigne un octet : on rassemble la suite d'octets avant de décoder l'UTF-8.
        const bytes = [];
        const run = /\\(\d{1,3})/y;
        run.lastIndex = i;
        let m;
        while ((m = run.exec(src))) {
          bytes.push(Number(m[1]));
          i = run.lastIndex;
        }
        out += Buffer.from(bytes).toString('utf8');
      } else {
        out += ESCAPES[src[i + 1]] ?? src[i + 1];
        i += 2;
      }
    }
    if (src[i] !== q) fail('chaîne non fermée');
    i++;
    return out;
  }

  function table() {
    i++;
    const keyed = {};
    const list = [];
    let hasKeys = false;
    for (;;) {
      skip();
      if (src[i] === '}') {
        i++;
        break;
      }
      let key;
      const name = /([A-Za-z_]\w*)\s*=(?!=)/y;
      name.lastIndex = i;
      const m = name.exec(src);
      if (m) {
        key = m[1];
        i = name.lastIndex;
      } else if (src[i] === '[' && src[i + 1] !== '[' && src[i + 1] !== '=') {
        i++;
        key = value();
        skip();
        if (src[i++] !== ']') fail('] attendu');
        skip();
        if (src[i++] !== '=') fail('= attendu');
      }
      const v = value();
      if (key === undefined) list.push(v);
      else {
        keyed[key] = v;
        hasKeys = true;
      }
      skip();
      if (src[i] === ',' || src[i] === ';') i++;
      else if (src[i] !== '}') fail(', ou } attendu');
    }
    if (!hasKeys) return list;
    list.forEach((v, n) => (keyed[n + 1] = v));
    return keyed;
  }

  function value() {
    skip();
    const c = src[i];
    if (c === '{') return table();
    if (c === '"' || c === "'") return quoted();
    if (c === '[') {
      const s = longString();
      if (s !== null) return s;
    }
    const num = /-?(?:0x[\da-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/y;
    num.lastIndex = i;
    const n = num.exec(src);
    if (n) {
      i = num.lastIndex;
      return Number(n[0]);
    }
    const word = /(true|false|nil)\b/y;
    word.lastIndex = i;
    const w = word.exec(src);
    if (w) {
      i = word.lastIndex;
      return WORDS[w[1]];
    }
    const ref = /([A-Za-z_]\w*)\[(\d+)\]/y;
    ref.lastIndex = i;
    const r = ref.exec(src);
    if (r && Object.hasOwn(refs, r[1])) {
      // Lua compte à partir de 1.
      const found = refs[r[1]][Number(r[2]) - 1];
      if (found === undefined) fail('référence introuvable');
      i = ref.lastIndex;
      return found;
    }
    return fail('valeur inattendue');
  }

  return value();
}

/** Valeur affectée à `name = ...` en début de ligne. */
export function readAssignment(src, name, refs) {
  const escaped = name.replace(/[.[\]"]/g, '\\$&');
  const m = new RegExp(`^${escaped}\\s*=\\s*`, 'm').exec(src);
  if (!m) throw new Error(`Lua: affectation « ${name} » introuvable`);
  return parseValueAt(src, m.index + m[0].length, refs);
}
