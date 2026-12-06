// Traduit une infobulle déjà calculée (valeurs d'un rang) à partir des modèles du client.
// Les modèles contiennent des variables ($s1, ${$m1/1000}.1, $d…) : on lit leurs valeurs dans le texte anglais
// calculé, puis on les replace dans le modèle français. Au moindre doute on renvoie null et le texte anglais reste.

const PLURAL = /\$[lL]([^:;$]*):([^:;]*);/g;
const VALUE = new RegExp(
  [
    String.raw`\$\{(?:[^{}]|\{[^{}]*\})*\}(?:\.\d)?`, // calcul, avec nombre de décimales
    String.raw`\$<\w+>`, // variable nommée
    String.raw`\$/\d+;\d*[a-zA-Z]\d?`, // valeur divisée
    String.raw`\$[a-zA-Z]{3,}\d?`, // autre variable nommée, comme $proccooldown
    String.raw`\$\d*[a-zA-Z]\d?`, // valeur, durée, charges… d'un effet, parfois d'un autre sort
  ].join('|'),
  'g',
);

const clean = (text) =>
  text.replace(/\|c[0-9a-f]{8}|\|r/gi, '').replace(/\r/g, '').replace(/[   ]/g, ' ').trim();

/** Nom commun d'une variable, pour reconnaître la même valeur écrite de deux façons. */
function keyOf(token) {
  // « $s1 » et « $m1 » désignent la même valeur d'un effet.
  const key = token.replace(/\s+/g, '').toLowerCase().replace(/\$(\d*)m(\d)/g, '$$$1s$2');
  // « $/1000;s1 » et « ${$s1/-1000}.2 » : le même effet divisé par 1000, affiché sans signe.
  const divided = /^\$\/(\d+);(\d*s\d)$/.exec(key);
  if (divided) return `div:${divided[2]}:${divided[1]}`;
  const computed = /^\$\{\$(\d*s\d)\/-?(\d+)\}(?:\.\d)?$/.exec(key);
  return computed ? `div:${computed[1]}:${computed[2]}` : key;
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');

/** Remplace « $@spelldescN » par le modèle du sort cité. */
export function expandReferences(template, descriptionOf, depth = 0) {
  if (depth > 3) return template;
  return template.replace(/\$@spelldesc(\d+)/g, (all, id) => {
    const found = descriptionOf(Number(id));
    return found ? expandReferences(found, descriptionOf, depth + 1) : all;
  });
}

/** Découpe un modèle en textes et variables. */
function parts(template) {
  const out = [];
  let last = 0;
  const pattern = new RegExp(`${PLURAL.source}|${VALUE.source}`, 'g');
  for (const m of template.matchAll(pattern)) {
    out.push({ text: template.slice(last, m.index) });
    out.push(m[1] !== undefined ? { plural: [m[1], m[2]] } : { value: m[0] });
    last = m.index + m[0].length;
  }
  out.push({ text: template.slice(last) });
  return out;
}

/** Valeurs des variables du modèle anglais, ou null si le texte ne lui correspond pas. */
function readValues(template, resolved) {
  const keys = [];
  const source = parts(template).map((p) => {
    if (p.plural) return `(?:${p.plural.map(escape).join('|')})`;
    if (p.value) {
      keys.push(keyOf(p.value));
      return '(.+?)';
    }
    return escape(p.text);
  }).join('');
  const match = new RegExp(`^${source}$`, 's').exec(resolved);
  if (!match) return null;
  const values = new Map();
  for (const [i, key] of keys.entries()) {
    if (values.has(key) && values.get(key) !== match[i + 1]) return null;
    values.set(key, match[i + 1]);
  }
  return values;
}

// Les durées et les décimales s'écrivent autrement en français.
const localize = (value) =>
  value
    .replace(/(\d)\.(\d)/g, '$1,$2')
    .replace(/\bsec(?:onds?|s)?\b\.?/g, 's')
    .replace(/\bhours?\b|\bhrs?\b/g, 'h')
    .replace(/\bmins\b/g, 'min')
    .replace(/\bdays?\b/g, 'j');

/**
 * enTemplate, frTemplate : modèles du client. resolved : texte anglais calculé.
 * Renvoie le texte français calculé, ou null.
 */
export function translateTooltip(enTemplate, frTemplate, resolved) {
  if (!enTemplate || !frTemplate || !resolved || /\$[?@]/.test(enTemplate + frTemplate)) return null;
  const values = readValues(clean(enTemplate), clean(resolved));
  if (!values) return null;
  let previous = null;
  let out = '';
  for (const p of parts(clean(frTemplate))) {
    if (p.plural) {
      out += previous !== null && previous > 1 ? p.plural[1] : p.plural[0];
    } else if (p.value) {
      const value = values.get(keyOf(p.value));
      if (value === undefined) return null;
      previous = parseFloat(value.replace(',', '.'));
      out += localize(value);
    } else out += p.text;
  }
  return out.includes('$') ? null : out;
}
