// Le paysage d'une zone, dessiné en SVG, avec le personnage devant : bannière de la route et vignette des persos.
import { CLASS_INFO } from '../ui.js';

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
  sky: ['#2f6fb5', '#cfe9f5', '#e4f0f8', '#f5fafd', '#79bf95', '#2c6a57', 'hills', 'pine'],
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

const stroke = (d, color, width, attrs = {}) =>
  svg('path', { d, fill: 'none', stroke: color, 'stroke-width': width, 'stroke-linecap': 'round', ...attrs });
const DARK = '#241c00';

/** Un personnage par classe ; les autres classes ont un voyageur à capuche, à leur couleur. */
const FIGURES = {
  // Démoniste, capuche sombre, flamme verte dans la main et petit démon à ses pieds.
  warlock: () => [
    ellipse(-2, 2, 56, 7, SHADE),
    path('M-24 1C-30-34-20-70 2-74S30-34 26 1Z', '#6b4fa3'), path('M4-74C24-70 30-34 26 1H10C14-26 14-54 4-74Z', SHADE),
    path('M-5-62H10L14 1H-7Z', '#3a2a61'), path('M-25-6H26V1H-25Z', '#a99ae0'), path('M-22-34H25V-28H-23Z', '#d9a441'),
    path('M8-60C20-64 30-64 40-68L44-57C34-50 20-46 8-48Z', '#6b4fa3'), circle(45, -63, 5.5, '#8fae6b'),
    path('M46-68C34-78 44-88 44-102 56-92 62-80 54-69Z', '#5fc23a'), path('M48-70C42-77 48-83 48-91 55-84 57-77 52-70Z', '#e2f9a8'),
    circle(6, -83, 13, '#8fae6b'), path('M-16-70C-24-108 20-116 25-86 15-100-1-96-6-66Z', '#3a2a61'),
    circle(11, -84, 2.3, '#f6e04a'), circle(2, -84, 2.3, '#f6e04a'),
    path('M-50 1C-54-14-48-26-40-26S-28-14-31 1Z', '#b5532c'), circle(-40, -31, 9, '#c96a3b'),
    path('M-47-36-53-49-42-40ZM-34-37-29-50-38-40Z', '#7a3218'), circle(-43, -32, 1.8, '#f6e04a'),
    circle(-37, -32, 1.8, '#f6e04a'),
  ],
  // Mage gnome, chapeau pointu et bâton lumineux.
  mage: () => [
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
    path('M-16-67H17V-60H-17Z', '#ffd21f'), ellipse(0, -60, 26, 5.5, '#a01c4a'),
  ],
  // Druide en ours, écharpe orange.
  druid: () => group(16, 0, 1,
    ellipse(2, 3, 62, 7, SHADE),
    path('M-36-30H-16L-18 3H-37Z', '#6b4426'), path('M20-30H40L38 3H19Z', '#6b4426'),
    path('M-58-36C-62-68-34-84 0-82 28-82 50-72 50-46 50-26 34-16 4-16H-34C-50-16-57-24-58-36Z', '#8f5d36'),
    path('M-58-36C-48-25-30-23 0-23S44-30 50-46C50-26 34-16 4-16H-34C-50-16-57-24-58-36Z', SHADE),
    path('M-55-34H-30L-32 4H-56Z', '#8f5d36'), path('M4-32H30L30 4H6Z', '#8f5d36'),
    path('M-56 1H-32L-32 5H-57ZM6 1H30V5H6Z', DARK),
    circle(40, -89, 9, '#8f5d36'), circle(65, -90, 9, '#8f5d36'), circle(40, -89, 4.5, '#d39a68'),
    circle(65, -90, 4.5, '#d39a68'),
    circle(53, -69, 23, '#8f5d36'), ellipse(69, -62, 14, 10.5, '#e2bd92'), ellipse(78, -66, 5, 3.8, DARK),
    stroke('M70-56Q75-53 79-57', DARK, 2), circle(57, -76, 2.6, DARK),
    path('M27-80C35-60 36-50 31-38L46-33C55-48 52-62 42-84Z', '#ff7d0a'), path('M34-42 46-37 42-14 30-20Z', '#d9660a')),
  // Paladin, armure claire, bouclier et masse.
  paladin: () => [
    ellipse(0, 2, 44, 7, SHADE),
    path('M-22-74C-36-44-36-16-31 1H27C31-16 30-44 20-74Z', '#8d3a63'),
    path('M-15-32H-1V3H-18Z', '#9aa6b8'), path('M4-32H17L20 3H4Z', '#9aa6b8'),
    path('M-18-4H-1V3H-20ZM4-4H20L22 3H4Z', '#6d788b'),
    path('M-19-76C-10-82 12-82 21-76L18-28H-17Z', '#cfd8e4'), path('M-8-78H11L9-14H-6Z', '#f58cba'),
    path('M3-78H11L9-14H4Z', SHADE), path('M-17-36H18V-30H-17Z', '#7b4a22'),
    circle(1, -91, 14, '#b9c79c'), path('M-7-84Q1-78 10-84L8-79Q1-75-5-79Z', '#8d9b74'),
    path('M-15-90C-16-114 18-114 17-90L15-86C11-97-9-97-13-86Z', '#e6ecf4'), path('M-2-110H4V-95H-2Z', '#f2b84b'),
    circle(-4, -91, 2.4, '#ffd21f'), circle(7, -91, 2.4, '#ffd21f'),
    stroke('M27-42 41-94', '#6b4423', 5), circle(42, -99, 11, '#aab4c4'), path('M42-115 46-99 42-83 38-99ZM26-99 42-103 ' +
      '58-99 42-95Z', '#e6ecf4'),
    ellipse(-19, -73, 12, 10, '#e6ecf4'), ellipse(22, -73, 12, 10, '#e6ecf4'),
    path('M20-70C30-66 33-56 31-44L22-42C22-52 20-60 14-64Z', '#aab4c4'),
    path('M-51-66C-39-61-28-61-16-66V-38C-16-23-27-13-33-9-40-13-51-23-51-38Z', '#f2b84b'),
    path('M-33-62C-27-62-21-64-16-66V-38C-16-23-27-13-33-9Z', SHADE), path('M-36-56H-30V-44H-21V-38H-30V-22H-36V-38H-45V-' +
      '44H-36Z', '#fff'),
  ],
  // Chaman à cornes, grande masse et totem.
  shaman: () => group(22, 0, 1,
    ellipse(-4, 3, 66, 7, SHADE),
    group(-54, 0, .74, path('M-11-54H11V4H-11Z', '#7b4a22'), path('M0-54H11V4H0Z', SHADE),
      path('M-23-46H23L15-36H-15Z', '#2f8fff'), circle(-5, -24, 3, '#ffd21f'), circle(5, -24, 3, '#ffd21f'),
      path('M-7-14H7V-10H-7Z', '#ffd21f'), circle(0, -66, 16, '#69ccf0', { opacity: .35 }), circle(0, -66, 9, '#a6e4fb')),
    path('M-24-12H-5V4H-27Z', '#3a2414'), path('M9-12H27L30 4H9Z', '#3a2414'),
    path('M-32-66C-22-82 26-82 36-66L30-22H-27Z', '#8a5a34'), path('M-29-40H32L35-8H-31Z', '#2f6fd0'),
    path('M2-40H32L35-8H4Z', SHADE), path('M-29-42H32V-35H-29Z', '#f2b84b'),
    stroke('M-24-74 26-44', '#5a3517', 7),
    path('M-14-98C-36-98-44-116-37-130-33-114-22-110-8-108Z', '#f4ead6'), path('M20-98C42-98 50-116 43-130 39-114 28-110 ' +
      '14-108Z', '#f4ead6'),
    path('M-18-92C-18-112 24-112 24-92 24-78 16-68 3-68S-18-78-18-92Z', '#9a673c'), ellipse(4, -77, 14, 9.5, '#d3a884'),
    circle(-1, -78, 1.9, DARK), circle(9, -78, 1.9, DARK), circle(-7, -92, 2.5, DARK), circle(13, -92, 2.5, DARK),
    path('M-18-94C-26-84-26-70-22-60L-14-62C-18-74-17-82-14-90ZM24-94C32-84 32-70 28-60L20-62C24-74 23-82 20-90Z',
      '#4b2c17'),
    stroke('M46 2 56-92', '#5a3517', 6), path('M38-116H76V-90H36Z', '#aab4c4'), path('M57-116H76V-90H56Z', SHADE),
    path('M60-122 50-103H57L52-86 66-107H58Z', '#ffd21f'),
    path('M28-68C42-64 50-54 54-44L46-37C40-46 33-51 24-53Z', '#9a673c')),
  // Chasseur à capuche, arc tendu et faucon.
  hunter: () => [
    ellipse(2, 2, 36, 6, SHADE),
    path('M-22 1C-25-30-19-66 0-70S24-34 23 1Z', '#3f6b34'), path('M-6-62C4-66 15-60 16-46L18 1H-3Z', '#abd473'),
    path('M7-64C13-62 16-56 16-46L18 1H9Z', SHADE), path('M-5-34H17V-28H-4Z', '#6b4423'),
    circle(4, -81, 13, '#cfe0f2'), path('M-15-72C-20-104 18-112 21-84 13-96-3-94-5-68Z', '#3f6b34'),
    circle(10, -82, 2.1, DARK), path('M-4-98C-18-102-25-110-25-120-18-111-8-109 2-105Z', '#fff'),
    stroke('M38-104C66-82 66-28 38-6', '#7b4a22', 5.5), stroke('M38-104 14-55 38-6', '#fff', 1.6),
    stroke('M12-55H68', '#f4ead6', 3), path('M66-61 80-55 66-49Z', '#aab4c4'),
    path('M12-60 4-55 12-50H20L15-55 20-60Z', '#fff'),
    path('M-2-62C14-62 34-60 58-58V-51C36-49 12-50-4-52Z', '#4f8040'), circle(59, -55, 5, '#cfe0f2'),
    stroke('M-73-91V-84M-66-91V-84', '#f2b84b', 2.4), path('M-84-80-79-98-68-92Z', '#4b2c17'),
    path('M-84-90C-90-108-82-124-68-124S-56-108-60-90C-66-86-78-86-84-90Z', '#7b4a22'),
    path('M-63-88C-56-98-56-112-63-119-70-112-72-98-63-88Z', '#f4ead6'), circle(-67, -124, 8, '#7b4a22'),
    path('M-61-127-51-122-61-119Z', '#f2b84b'), circle(-65, -125, 1.9, DARK),
  ],
};
const traveller = (color) => [
  ellipse(4, 1, 36, 6, SHADE),
  stroke('M33 3 36-104', '#5a3517', 5), circle(36, -108, 7, '#ffd21f'),
  path('M-24 1C-28-32-20-68 0-72S26-34 24 1Z', color), path('M2-72C20-70 26-32 24 1H8C12-24 12-50 2-72Z', SHADE),
  path('M8-58C20-60 28-58 34-56L34-47C26-44 16-44 8-46Z', color), circle(35, -51, 5, '#f2c29b'),
  circle(5, -83, 13, '#f2c29b'), path('M-15-74C-20-106 20-112 22-86 14-98-2-96-5-70Z', color), circle(11, -84, 2.1, DARK),
];
const figure = (cls) => group(762, 268, 1.18, FIGURES[cls]?.() ?? traveller(CLASS_INFO[cls]?.[1] ?? '#8d97ab'));

const signpost = (level) => {
  const text = svg('text', { x: -6, y: -73, 'text-anchor': 'middle', 'font-size': 26, 'font-weight': 700, fill: '#fff' });
  text.textContent = `Niv. ${level}`;
  return group(628, 268, 1, ellipse(4, 2, 20, 4, SHADE), path('M-5-72H5V3H-5Z', '#5a3517'),
    path('M-62-104H48L74-82 48-60H-62Z', '#7b4a22'), path('M-62-67H56L48-60H-62Z', SHADE), text);
};

/**
 * Le paysage d'une scène avec un personnage de cette classe, et ses deux couleurs de ciel pour le fond de la bannière.
 * view : la partie du dessin à montrer [x, y, largeur, hauteur], pour une vignette.
 */
export function landscape(scene, level, { cls = 'mage', view = [0, 0, 1200, 300] } = {}) {
  const [skyTop, skyBottom, far, middle, ground, plant, relief, kind] = SCENES[scene];
  const snowy = scene === 'snow';
  const el = svg('svg', { viewBox: view.join(' '), preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true' },
    scene === 'night' ? [circle(470, 60, 34, '#e9eee6'), circle(482, 52, 30, '#e9eee6', { opacity: .5 })] : [],
    path(RELIEF[relief][0], far), path(RELIEF[relief][1], SHADE),
    path('M0 300V205C170 160 330 170 500 200S860 220 1010 186 1130 178 1200 190V300Z', middle),
    path('M0 300V246C210 222 400 230 610 244S1010 250 1200 232V300Z', ground),
    PLACES.map(([x, y, scale]) => group(x, y, scale, PLANTS[kind](plant, snowy))),
    signpost(level), figure(cls),
    snowy ? FLAKES.map(([x, y], i) => circle(x, y, 3 + i % 3, '#fff', { opacity: .85 })) : []);
  return { el, skyTop, skyBottom };
}
