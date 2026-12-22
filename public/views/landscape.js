// Bannière de la page Leveling : un paysage dessiné en SVG, dont les couleurs et le décor suivent la zone.
const NS = 'http://www.w3.org/2000/svg';

function svg(tag, attrs = {}, ...children) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...children.flat(Infinity));
  return el;
}
const path = (d, fill, attrs = {}) => svg('path', { d, fill, ...attrs });
const circle = (cx, cy, r, fill, attrs = {}) => svg('circle', { cx, cy, r, fill, ...attrs });
const ellipse = (cx, cy, rx, ry, fill) => svg('ellipse', { cx, cy, rx, ry, fill });
const group = (x, y, scale, ...children) =>
  svg('g', { transform: `translate(${x} ${y}) scale(${scale})` }, ...children);
const SHADE = 'rgba(0, 0, 0, .2)';

/** Ciel (haut, bas), relief lointain, relief moyen, sol, végétation, forme du relief, plante. */
const SCENES = {
  snow: ['#1d5c86', '#8cc3d8', '#a9cbdc', '#d3e6ee', '#ffffff', '#1e4f52', 'peaks', 'pine'],
  lake: ['#1d5f66', '#93c2a6', '#5f8b80', '#3f7257', '#2c5a3c', '#17382a', 'peaks', 'pine'],
  wheat: ['#96440f', '#f3bd63', '#d08c3c', '#dca440', '#efc65c', '#8a5418', 'hills', 'wheat'],
  red: ['#7b2230', '#e39a6c', '#b05a48', '#8f4236', '#6d4a32', '#2d3a26', 'peaks', 'pine'],
  night: ['#1c2236', '#46566e', '#2f3a4f', '#212c3a', '#151d27', '#070a0f', 'hills', 'dead'],
  marsh: ['#28504f', '#9dbd9c', '#64897a', '#456f5e', '#2f5547', '#152d24', 'hills', 'reed'],
  meadow: ['#226173', '#b2d6a5', '#74a876', '#4f8f56', '#3a7641', '#1c4526', 'hills', 'pine'],
  jungle: ['#0e594e', '#8fcf93', '#34835f', '#20704a', '#14573a', '#0a3b26', 'hills', 'palm'],
  moor: ['#4f5a22', '#dccb82', '#a9a05a', '#8a8a42', '#6e7436', '#454b26', 'hills', 'stone'],
  river: ['#17647a', '#a8ddcd', '#76b5a0', '#4f9f7b', '#2e8aa0', '#175240', 'hills', 'reed'],
  desert: ['#8c4a18', '#f6cf88', '#dda055', '#e8b66b', '#f3cf8a', '#5f6e2c', 'dunes', 'cactus'],
  highland: ['#205068', '#abcb96', '#6b9478', '#4a7c5a', '#356246', '#163a2a', 'peaks', 'pine'],
  crater: ['#1a6647', '#bcd872', '#4f9a5a', '#2f8048', '#1d6438', '#0d3a22', 'peaks', 'crystal'],
  fel: ['#414f17', '#b3bf4a', '#7f8a34', '#5b6a28', '#3f4c1d', '#161c08', 'hills', 'dead'],
  plague: ['#603a16', '#d39a48', '#a5742f', '#7d5a28', '#5a431f', '#211707', 'hills', 'dead'],
  hyjal: ['#14453f', '#86c3a0', '#4c8a72', '#2f6d58', '#1e5443', '#0b2c23', 'peaks', 'pine'],
  forge: ['#7a2410', '#f08a3c', '#a8452a', '#7d3420', '#4b2318', '#2a130b', 'peaks', 'stone'],
};
export const SCENE_NAMES = Object.keys(SCENES);

/** Relief lointain et ses pans à l'ombre (la lumière vient de la gauche). */
const RELIEF = {
  peaks: ['M0 300V150L95 88 170 142 275 46 375 132 470 78 590 160 700 58 815 150 905 92 1010 148 1105 74 1200 132V300Z',
    'M95 88 170 142 118 152ZM275 46 375 132 298 146ZM470 78 590 160 498 154ZM700 58 815 150 728 154ZM905 92 1010 148 ' +
    '928 154ZM1105 74 1200 132 1128 150Z'],
  hills: ['M0 300V140C130 84 250 92 370 140S610 186 750 122 1010 84 1200 140V300Z',
    'M370 140C470 172 610 180 750 122 690 176 520 196 370 140Z'],
  dunes: ['M0 300V170C160 110 290 100 420 160 520 120 690 90 830 150 960 110 1080 120 1200 160V300Z',
    'M420 160C520 120 690 90 830 150 720 136 560 146 420 160ZM830 150C960 110 1080 120 1200 160 1080 142 950 140 830 ' +
    '150Z'],
};

const stalks = (color, head) => [-32, -20, -8, 4, 16, 28].flatMap((x, i) => {
  const height = 30 + (i * 7) % 13;
  return [svg('path', { d: `M${x} 8V${-height}`, stroke: color, 'stroke-width': 3 }),
    ellipse(x, -height - 6, 4, 10, head)];
});

const PLANTS = {
  pine: (color, snowy) => [
    path('M0-96 24-54 13-56 32-24 18-26 38 8H-38L-18-26-32-24-13-56-24-54Z', color),
    path('M0-96 24-54 13-56 32-24 18-26 38 8H0Z', SHADE),
    snowy ? path('M0-96 13-73 4-78-4-71-13-73ZM-13-56 0-63 13-56 21-43 9-49-3-42-21-43ZM-18-26 0-34 18-26 27-11 11-18' +
      '-5-10-27-11Z', '#fff') : [],
  ],
  dead: (color) => path('M-6 8C-3-20-7-40-3-60L-24-84-19-87-1-69 1-100 6-100 6-67 27-84 31-79 9-54C7-30 9-14 12 8Z', color),
  palm: (color) => [
    path('M-5 8C-9-28-1-60 13-84L20-82C8-56 3-26 7 8Z', '#6b4423'),
    path('M17-84C-4-106-30-100-40-80-22-89 0-87 17-84ZM17-84C34-110 60-104 68-84 52-91 34-89 17-84ZM17-84C2-116 18-130 ' +
      '32-126 24-114 21-98 17-84ZM17-84C2-79-12-66-14-46-2-62 10-72 17-84ZM17-84C36-81 48-66 48-48 38-64 28-74 17-84Z',
    color),
  ],
  wheat: (color) => stalks(color, '#fff0b0'),
  reed: (color) => stalks(color, '#7a4a22'),
  stone: (color) => [path('M-18 8-14-58-2-72 14-62 18 8Z', color), path('M-2-72 14-62 18 8H3Z', SHADE)],
  cactus: (color) => [
    path('M-8 8V-66Q-8-75 0-75T8-66V8ZM-8-18H-22Q-30-18-30-27V-47H-21V-28H-8ZM8-30H20Q28-30 28-39V-58H19V-41H8Z', color),
    path('M0-75Q8-75 8-66V8H1Z', SHADE),
  ],
  crystal: () => [path('M-14 8-21-40-8-72 5-38 3 8Z', '#ff6b8f'), path('M-8-72 5-38 3 8H-7Z', SHADE),
    path('M5 8 9-28 19-48 28-26 23 8Z', '#ffd21f')],
};
const PLACES = [[52, 240, .9], [150, 254, 1.2], [262, 238, .75], [352, 252, 1.05], [470, 244, .8], [884, 250, .95],
  [990, 240, .75], [1090, 254, 1.25], [1168, 242, .85]];
const FLAKES = [[90, 84], [210, 66], [330, 104], [420, 70], [520, 118], [600, 62], [690, 136], [780, 80], [860, 58],
  [940, 118], [1040, 72], [1150, 100]];

/** Un mage gnome, chapeau pointu et bâton lumineux. */
const mage = () => group(762, 268, 1.18,
  ellipse(6, 1, 34, 6, SHADE),
  svg('path', { d: 'M31 3 36-80', stroke: '#5a3517', 'stroke-width': 5, 'stroke-linecap': 'round' }),
  circle(36, -88, 17, '#ffd21f', { opacity: .35 }), circle(36, -88, 9, '#ffd21f'),
  path('M-21 0C-24-24-14-42 0-42S24-24 21 0Z', '#c2255c'),
  path('M4-42C16-40 24-22 21 0H7C11-14 11-30 4-42Z', SHADE),
  path('M10-32C20-34 28-34 33-37L35-29C28-24 18-22 11-22Z', '#c2255c'),
  circle(34, -33, 5, '#f2c29b'),
  path('M-19-56C-26-50-24-40-14-40H14C24-40 26-50 19-56Z', '#fff'),
  circle(0, -52, 14, '#f2c29b'),
  path('M-9-47Q0-38 9-47 8-34 0-31-8-34-9-47Z', '#fff'),
  circle(-5, -54, 1.8, '#241c00'), circle(6, -54, 1.8, '#241c00'), circle(1, -49, 4.4, '#e39f7a'),
  path('M-17-63C-11-84-6-102 17-112 12-95 17-79 17-63Z', '#c2255c'),
  path('M4-104 17-112C12-95 17-79 17-63H6C8-78 8-90 4-104Z', SHADE),
  path('M-16-67H17V-60H-17Z', '#ffd21f'), ellipse(0, -60, 26, 5.5, '#a01c4a'));

const signpost = (level) => {
  const text = svg('text', { x: -6, y: -73, 'text-anchor': 'middle', 'font-size': 26, 'font-weight': 700, fill: '#fff' });
  text.textContent = `Niv. ${level}`;
  return group(628, 268, 1, ellipse(4, 2, 20, 4, SHADE), path('M-5-72H5V3H-5Z', '#5a3517'),
    path('M-62-104H48L74-82 48-60H-62Z', '#7b4a22'), path('M-62-67H56L48-60H-62Z', SHADE), text);
};

/** Le paysage d'une scène, et ses deux couleurs de ciel pour le fond de la bannière. */
export function landscape(scene, level) {
  const [skyTop, skyBottom, far, middle, ground, plant, relief, kind] = SCENES[scene];
  const snowy = scene === 'snow';
  const el = svg('svg', { viewBox: '0 0 1200 300', preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true' },
    scene === 'night' ? [circle(470, 60, 34, '#e9eee6'), circle(482, 52, 30, '#e9eee6', { opacity: .5 })] : [],
    path(RELIEF[relief][0], far), path(RELIEF[relief][1], SHADE),
    path('M0 300V205C170 160 330 170 500 200S860 220 1010 186 1130 178 1200 190V300Z', middle),
    path('M0 300V246C210 222 400 230 610 244S1010 250 1200 232V300Z', ground),
    PLACES.map(([x, y, scale]) => group(x, y, scale, PLANTS[kind](plant, snowy))),
    signpost(level), mage(),
    snowy ? FLAKES.map(([x, y], i) => circle(x, y, 3 + i % 3, '#fff', { opacity: .85 })) : []);
  return { el, skyTop, skyBottom };
}
