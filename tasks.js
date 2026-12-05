// THE CONTENT OF THE APP: what there is to trace, what Kotten says, and what comes alive.
// app.js is the engine (rounds, tracing, sound, Kotten); this file only describes things.
//
// A figure:
//   id, kind      'line' | 'digit' | 'letter'
//   box           [x, y, w, h] – the viewBox the figure is drawn in
//   strokes       in writing order; each { d } (a path of M/L/C only) or { dot: [x, y] } (a dot to tap)
//   intro         the recorded line said when the figure appears (ljud/<id>.mp3)
//   line          the recorded line said when it is finished
//   alive         SVG drawn over the finished figure (it "comes alive"); classes animate it (style.css)
//   pic           a picture shown beside a finished letter (bilder/<pic>.svg)
//   count         a finished number is counted with pictures: { n, pic }

export const APP = {
  title: 'Spåra med Kotten',
  storageKey: 'sparakotten',
  roundLength: 5,
  maxLevel: 3,
};

// ---- what Kotten says: id -> the text shown in Kotten's bubble (the recording says the same) ----
export const SAY = {
  hej: 'Hej! Jag är Kotten. Vad vill du rita i dag? Tryck på en bild.',
  spara: 'Sätt fingret på den gröna pricken och följ vägen.',
  'hint-start': 'Börja vid den gröna pricken.',
  'hint-vag': 'Oj, du åkte av vägen. Fortsätt där pricken är.',
  visa: 'Titta, jag visar. Följ efter mig!',
  'ratt-1': 'Snyggt!',
  'ratt-2': 'Vad fint du ritar!',
  'ratt-3': 'Hurra! Titta, den lever!',
  'ratt-4': 'Jättebra spårat!',
  klar: 'Du är en riktig spårare! En gång till?',
  'namn-start': 'Nu skriver vi ditt namn! En bokstav i taget.',
  'namn-klar': 'Där står ditt namn! Så fint du skrev.',
  'namn-saknas': 'Be en vuxen skriva ditt namn först, under För vuxna.',
  regn: 'Det regnar! Dra regnet rakt ner från molnet.',
  vagor: 'Rita vågorna. Upp och ner, hela vägen.',
  berg: 'Rita bergen. Upp och ner, upp och ner.',
  hopp: 'Hjälp bollen att studsa. Hopp, hopp, hopp!',
  sol: 'Rita solen. Runt, hela vägen runt.',
  snigel: 'Rita snigelns snäcka. Runt, runt, runt.',
};

// number words: said when a number is finished, and used to count (ljud/tal-<n>.mp3)
export const NUMBER_WORDS = ['Noll! Inga alls.', 'Ett!', 'Två!', 'Tre!', 'Fyra!', 'Fem!', 'Sex!', 'Sju!', 'Åtta!', 'Nio!', 'Tio!'];
for (let n = 0; n <= 10; n++) SAY[`tal-${n}`] = NUMBER_WORDS[n];

// letters: [letter, what Kotten says (the bubble), how the voice says it, picture]
export const LETTERS = [
  ['A', 'A – som i apa.', 'A, som i apa.', 'apa'],
  ['B', 'B – som i banan.', 'Be, som i banan.', 'banan'],
  ['C', 'C – som i cykel.', 'Se, som i cykel.', 'cykel'],
  ['D', 'D – som i dinosaurie.', 'De, som i dinosaurie.', 'dinosaurie'],
  ['E', 'E – som i elefant.', 'E, som i elefant.', 'elefant'],
  ['F', 'F – som i fjäril.', 'Eff, som i fjäril.', 'fjaril'],
  ['G', 'G – som i glass.', 'Ge, som i glass.', 'glass'],
  ['H', 'H – som i hus.', 'Hå, som i hus.', 'hus'],
  ['I', 'I – som i is.', 'I, som i is.', 'is'],
  ['J', 'J – som i jordgubbe.', 'Ji, som i jordgubbe.', 'jordgubbe'],
  ['K', 'K – som i katt.', 'Kå, som i katt.', 'katt'],
  ['L', 'L – som i larv.', 'Ell, som i larv.', 'larv'],
  ['M', 'M – som i mus.', 'Emm, som i mus.', 'mus'],
  ['N', 'N – som i nyckel.', 'Enn, som i nyckel.', 'nyckel'],
  ['O', 'O – som i orm.', 'O, som i orm.', 'orm'],
  ['P', 'P – som i paraply.', 'Pe, som i paraply.', 'paraply'],
  ['Q', 'Q – den har en liten svans.', 'Ku. Den har en liten svans.', null],
  ['R', 'R – som i regnbåge.', 'Ärr, som i regnbåge.', 'regnbage'],
  ['S', 'S – som i sol.', 'Ess, som i sol.', 'sol'],
  ['T', 'T – som i trumma.', 'Te, som i trumma.', 'trumma'],
  ['U', 'U – som i uggla.', 'U, som i uggla.', 'uggla'],
  ['V', 'V – som i val.', 'Ve, som i val.', 'val'],
  ['W', 'W – två V bredvid varandra.', 'Dubbel-ve. Det är två ve bredvid varandra.', null],
  ['X', 'X – som i xylofon.', 'Eks, som i xylofon.', 'xylofon'],
  ['Y', 'Y – som i yxa.', 'Y, som i yxa.', 'yxa'],
  ['Z', 'Z – som i zebra.', 'Säta, som i zebra.', 'zebra'],
  ['Å', 'Å – som i åka pulka.', 'Å, som i åka pulka.', 'pulka'],
  ['Ä', 'Ä – som i äpple.', 'Ä, som i äpple.', 'apple'],
  ['Ö', 'Ö – som i öga.', 'Ö, som i öga.', 'oga'],
];
const letterId = (ch) => `bokstav-${{ Å: 'aa', Ä: 'ae', Ö: 'oe' }[ch] || ch.toLowerCase()}`;
for (const [ch, text] of LETTERS) SAY[letterId(ch)] = text;

// ---- path helpers: only M, L and C, so every pair of numbers is a point ----
const k = 0.5523;
// an ellipse as four curves, from the top, counter-clockwise (the way 0 and O are written)
function ellipse(cx, cy, rx, ry) {
  const p = (x, y) => `${+x.toFixed(2)} ${+y.toFixed(2)}`;
  return `M${p(cx, cy - ry)} C${p(cx - k * rx, cy - ry)}, ${p(cx - rx, cy - k * ry)}, ${p(cx - rx, cy)}`
    + ` C${p(cx - rx, cy + k * ry)}, ${p(cx - k * rx, cy + ry)}, ${p(cx, cy + ry)}`
    + ` C${p(cx + k * rx, cy + ry)}, ${p(cx + rx, cy + k * ry)}, ${p(cx + rx, cy)}`
    + ` C${p(cx + rx, cy - k * ry)}, ${p(cx + k * rx, cy - ry)}, ${p(cx, cy - ry)}`;
}
export function mapPath(d, fn) {
  return d.replace(/(-?\d*\.?\d+)[ ,]+(-?\d*\.?\d+)/g, (m, x, y) => fn(+x, +y).map((v) => +v.toFixed(2)).join(' '));
}
const shift = (dx) => (s) => (s.dot ? { dot: [s.dot[0] + dx, s.dot[1]] } : { d: mapPath(s.d, (x, y) => [x + dx, y]) });
// letters with a ring or dots: the body a little lower and smaller, so the marks fit above it
const lower = (s) => (s.dot ? s : { d: mapPath(s.d, (x, y) => [35 + (x - 35) * 0.88, 34 + (y - 10) * 0.7]) });

// ---- digits, 70 × 100, written from the top ----
const DIGIT_STROKES = {
  0: [{ d: ellipse(35, 50, 23, 40) }],
  1: [{ d: 'M20 30 L42 10 L42 90' }],
  2: [{ d: 'M14 30 C14 4, 58 4, 56 30 C54 50, 30 66, 12 90 L60 90' }],
  3: [{ d: 'M14 20 C24 4, 58 6, 54 28 C52 42, 40 48, 30 48 C46 48, 60 56, 58 72 C56 94, 22 96, 12 80' }],
  4: [{ d: 'M42 10 L10 62 L62 62' }, { d: 'M46 10 L46 90' }],
  5: [{ d: 'M20 10 L17 46 C30 36, 58 38, 58 64 C58 92, 22 96, 12 80' }, { d: 'M20 10 L56 10' }],
  6: [{ d: 'M52 16 C42 6, 14 10, 13 52 C12 84, 24 92, 36 92 C52 92, 58 80, 58 68 C58 54, 48 46, 36 46 C24 46, 14 56, 14 66' }],
  7: [{ d: 'M12 10 L58 10 L28 90' }],
  8: [{ d: 'M35 10 C18 10, 16 26, 22 34 C30 44, 56 50, 56 70 C56 88, 44 92, 35 92 C26 92, 14 88, 14 70 C14 50, 40 44, 48 34 C54 26, 52 10, 35 10' }],
  9: [{ d: 'M56 30 C56 14, 44 10, 35 10 C22 10, 14 20, 14 31 C14 44, 24 52, 35 52 C46 52, 56 44, 56 30 L56 90' }],
};
DIGIT_STROKES[10] = [...DIGIT_STROKES[1].map(shift(-4)), ...DIGIT_STROKES[0].map(shift(52))];

// what each number turns into, drawn over the finished digit (70 × 100; 10 is 122 wide)
const K = '#2b2b33';
const DIGIT_ALIVE = {
  0: `<g class="pop"><path d="${ellipse(35, 50, 23, 40)}" fill="#fff6dc" opacity=".9"/>
      <path d="M14 46 L22 40 L28 48 L36 40 L42 48 L50 40 L56 46" fill="none" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/></g>
      <g class="peek"><circle cx="35" cy="6" r="13" fill="#ffd54f" stroke="${K}" stroke-width="2.5"/>
      <circle cx="30" cy="4" r="2" fill="${K}"/><circle cx="40" cy="4" r="2" fill="${K}"/>
      <path d="M32 9 L35 14 L38 9 Z" fill="#f4902c" stroke="${K}" stroke-width="1.5" stroke-linejoin="round"/></g>`,
  1: `<g class="pop"><rect x="36" y="88" width="12" height="6" rx="2" fill="#c98b4a" stroke="${K}" stroke-width="2"/>
      <rect x="22" y="94" width="40" height="7" rx="3.5" fill="#e9b872" stroke="${K}" stroke-width="2"/></g>
      <g class="flame"><path d="M42 -6 C50 4, 48 10, 42 10 C36 10, 34 4, 42 -6 Z" fill="#ffb02e" stroke="${K}" stroke-width="2"/>
      <path d="M42 2 C45 6, 44 9, 42 9 C40 9, 39 6, 42 2 Z" fill="#fff3a8"/></g>`,
  2: `<g class="glide"><path d="M10 90 C14 70, 56 66, 66 82 C68 88, 64 92, 58 92 L14 92 Z" fill="#ffffff" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M24 84 C34 76, 46 76, 54 84" fill="none" stroke="#b8c7d9" stroke-width="2.5"/>
      <circle cx="22" cy="20" r="2.6" fill="${K}"/>
      <path d="M15 28 L4 33 L14 35 Z" fill="#f4902c" stroke="${K}" stroke-width="2" stroke-linejoin="round"/></g>
      <path class="water" d="M-4 98 C4 94, 10 94, 18 98 C26 102, 32 102, 40 98 C48 94, 54 94, 62 98 C68 101, 72 101, 76 98" fill="none" stroke="#4aa3df" stroke-width="3" stroke-linecap="round"/>`,
  3: `<g class="flutter"><path d="${mapPath(DIGIT_STROKES[3][0].d, (x, y) => [24 - (x - 4) * 0.9, y])}" fill="#ffd0e6" stroke="#e86aa6" stroke-width="5" stroke-linecap="round" opacity=".85"/></g>
      <g class="pop"><ellipse cx="14" cy="50" rx="4" ry="30" fill="#7a4a26" stroke="${K}" stroke-width="2"/>
      <path d="M12 21 C8 10, 4 8, 0 6 M16 21 C20 10, 24 8, 28 6" fill="none" stroke="${K}" stroke-width="2"/>
      <circle cx="0" cy="6" r="2.5" fill="${K}"/><circle cx="28" cy="6" r="2.5" fill="${K}"/></g>`,
  4: `<g class="bob"><path d="M42 12 L12 60 L40 60 Z" fill="#ffffff" stroke="${K}" stroke-width="2" stroke-linejoin="round" opacity=".95"/>
      <path d="M6 90 L68 90 L58 102 L16 102 Z" fill="#c98b4a" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M46 4 L58 8 L46 12 Z" fill="#e53935" stroke="${K}" stroke-width="1.5" stroke-linejoin="round"/></g>
      <path class="water" d="M-4 104 C4 100, 10 100, 18 104 C26 108, 32 108, 40 104 C48 100, 54 100, 62 104 C68 107, 72 107, 76 104" fill="none" stroke="#4aa3df" stroke-width="3" stroke-linecap="round"/>`,
  5: `<g class="pop"><path d="M14 10 C14 -10, 56 -10, 56 10 Z" fill="#3f6fd8" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="14" y="2" width="42" height="5" fill="#ffd54f"/></g>
      <g class="blink"><circle cx="32" cy="58" r="3" fill="${K}"/><circle cx="46" cy="60" r="3" fill="${K}"/></g>
      <path class="pop" d="M30 72 C36 80, 44 80, 50 72" fill="none" stroke="${K}" stroke-width="2.5" stroke-linecap="round"/>
      <g class="pop"><circle cx="27" cy="68" r="3.5" fill="#f7a6b8" opacity=".8"/><circle cx="52" cy="68" r="3.5" fill="#f7a6b8" opacity=".8"/></g>`,
  6: `<g class="crawl"><path d="M34 60 C40 60, 42 66, 38 70 C34 74, 28 70, 30 65 C32 62, 36 63, 35 66" fill="none" stroke="#c98b4a" stroke-width="3" stroke-linecap="round"/>
      <path d="M6 94 L66 94 C70 94, 70 99, 66 99 L6 99 C2 99, 2 94, 6 94 Z" fill="#a8d672" stroke="${K}" stroke-width="2"/>
      <path d="M52 16 L56 2 M52 16 L64 6" fill="none" stroke="${K}" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="56" cy="2" r="3" fill="${K}"/><circle cx="64" cy="6" r="3" fill="${K}"/></g>`,
  7: `<g class="wave"><path d="M14 12 C24 18, 34 6, 44 12 C50 16, 56 14, 58 12 L56 32 C50 36, 44 34, 38 30 C28 24, 22 34, 14 30 Z" fill="#ffd54f" stroke="${K}" stroke-width="2" stroke-linejoin="round" opacity=".95"/>
      <circle cx="34" cy="21" r="5" fill="#e53935"/></g>
      <path class="pop" d="M16 94 L40 94" stroke="#7a4a26" stroke-width="5" stroke-linecap="round"/>`,
  8: `<g class="pop"><path d="M22 6 L48 6 L46 -14 L24 -14 Z" fill="${K}"/><rect x="18" y="4" width="34" height="5" rx="2" fill="${K}"/>
      <circle cx="29" cy="22" r="2.6" fill="${K}"/><circle cx="41" cy="22" r="2.6" fill="${K}"/>
      <path d="M35 26 L46 29 L35 31 Z" fill="#f4902c" stroke="${K}" stroke-width="1.2" stroke-linejoin="round"/>
      <circle cx="35" cy="62" r="2.8" fill="${K}"/><circle cx="35" cy="74" r="2.8" fill="${K}"/>
      <path d="M14 60 L-2 50 M4 56 L0 48 M56 60 L72 50 M66 56 L70 48" stroke="#7a4a26" stroke-width="3" stroke-linecap="round"/></g>
      <g class="snow"><circle cx="-4" cy="20" r="2.4" fill="#9cc4ea"/><circle cx="70" cy="30" r="2.4" fill="#9cc4ea"/><circle cx="64" cy="84" r="2.4" fill="#9cc4ea"/><circle cx="4" cy="86" r="2.4" fill="#9cc4ea"/></g>`,
  9: `<g class="float"><path d="${DIGIT_STROKES[9][0].d.replace(/ L56 90$/, '')} Z" fill="#ff6b6b" stroke="none" opacity=".9"/>
      <ellipse cx="27" cy="22" rx="5" ry="7" fill="#fff" opacity=".7"/>
      <path d="M52 52 L60 52 L56 58 Z" fill="#ff6b6b" stroke="${K}" stroke-width="1.5" stroke-linejoin="round"/></g>`,
  10: `<g class="flame"><path d="M38 -6 C46 4, 44 10, 38 10 C32 10, 30 4, 38 -6 Z" fill="#ffb02e" stroke="${K}" stroke-width="2"/></g>
      <g class="confetti"><rect x="0" y="10" width="5" height="5" fill="#e53935"/><rect x="110" y="6" width="5" height="5" fill="#3f6fd8"/>
      <circle cx="12" cy="96" r="3" fill="#ffd54f"/><circle cx="118" cy="92" r="3" fill="#4caf50"/><rect x="60" y="0" width="5" height="5" fill="#e86aa6"/>
      <circle cx="64" cy="100" r="3" fill="#e53935"/><rect x="100" y="50" width="5" height="5" fill="#ffd54f"/><circle cx="2" cy="56" r="3" fill="#3f6fd8"/></g>`,
};
// counted with pictures (reused from Skolappar's other preschool apps)
const COUNT_PICS = ['korg-tom', 'sol', 'fjaril', 'apple', 'boll', 'bil', 'nalle', 'sten', 'blomma', 'banan', 'kotte'];

// ---- capital letters, 70 × 100 ----
const O = ellipse(35, 50, 26, 40);
const LETTER_STROKES = {
  A: [{ d: 'M35 10 L10 90' }, { d: 'M35 10 L60 90' }, { d: 'M19 62 L51 62' }],
  B: [{ d: 'M16 10 L16 90' }, { d: 'M16 10 L38 10 C62 10, 62 48, 38 48 L16 48' }, { d: 'M16 48 L40 48 C66 48, 66 90, 40 90 L16 90' }],
  C: [{ d: 'M58 24 C50 6, 12 6, 12 50 C12 94, 50 94, 58 76' }],
  D: [{ d: 'M16 10 L16 90' }, { d: 'M16 10 L30 10 C68 10, 68 90, 30 90 L16 90' }],
  E: [{ d: 'M18 10 L18 90' }, { d: 'M18 10 L56 10' }, { d: 'M18 50 L50 50' }, { d: 'M18 90 L58 90' }],
  F: [{ d: 'M18 10 L18 90' }, { d: 'M18 10 L56 10' }, { d: 'M18 50 L50 50' }],
  G: [{ d: 'M58 24 C50 6, 12 6, 12 50 C12 94, 58 96, 58 56 L38 56' }],
  H: [{ d: 'M14 10 L14 90' }, { d: 'M56 10 L56 90' }, { d: 'M14 50 L56 50' }],
  I: [{ d: 'M35 10 L35 90' }],
  J: [{ d: 'M50 10 L50 66 C50 96, 14 96, 14 70' }],
  K: [{ d: 'M16 10 L16 90' }, { d: 'M56 10 L16 58' }, { d: 'M30 42 L58 90' }],
  L: [{ d: 'M18 10 L18 90 L56 90' }],
  M: [{ d: 'M10 90 L12 10 L35 62 L58 10 L60 90' }],
  N: [{ d: 'M14 90 L14 10 L56 90 L56 10' }],
  O: [{ d: O }],
  P: [{ d: 'M16 10 L16 90' }, { d: 'M16 10 L38 10 C64 10, 64 52, 38 52 L16 52' }],
  Q: [{ d: O }, { d: 'M40 66 L62 96' }],
  R: [{ d: 'M16 10 L16 90' }, { d: 'M16 10 L38 10 C64 10, 64 50, 38 50 L16 50' }, { d: 'M34 50 L58 90' }],
  S: [{ d: 'M56 22 C50 6, 16 6, 16 28 C16 50, 56 48, 56 70 C56 94, 18 94, 12 78' }],
  T: [{ d: 'M10 10 L60 10' }, { d: 'M35 10 L35 90' }],
  U: [{ d: 'M14 10 L14 62 C14 94, 56 94, 56 62 L56 10' }],
  V: [{ d: 'M10 10 L35 90 L60 10' }],
  W: [{ d: 'M2 10 L17 90 L35 30 L53 90 L68 10' }],
  X: [{ d: 'M12 10 L58 90' }, { d: 'M58 10 L12 90' }],
  Y: [{ d: 'M10 10 L35 50' }, { d: 'M60 10 L35 50 L35 90' }],
  Z: [{ d: 'M12 10 L58 10 L12 90 L58 90' }],
};
LETTER_STROKES['Å'] = [...LETTER_STROKES.A.map(lower), { d: ellipse(35, 11, 12, 11) }];
LETTER_STROKES['Ä'] = [...LETTER_STROKES.A.map(lower), { dot: [24, 14] }, { dot: [46, 14] }];
LETTER_STROKES['Ö'] = [...LETTER_STROKES.O.map(lower), { dot: [24, 14] }, { dot: [46, 14] }];
// Q and W have no picture: they wiggle instead
const LETTER_ALIVE = {
  Q: `<g class="blink"><circle cx="27" cy="44" r="3.5" fill="${K}"/><circle cx="43" cy="44" r="3.5" fill="${K}"/></g>
      <path class="pop" d="M26 58 C31 64, 39 64, 44 58" fill="none" stroke="${K}" stroke-width="2.5" stroke-linecap="round"/>`,
};

// ---- lines and curves, 100 × 100 ----
function spiral() {
  const pts = [];
  const turns = 2.4;
  for (let i = 0; i <= 120; i++) {
    const t = i / 120;
    const a = -Math.PI * 0.1 - t * turns * Math.PI * 2; // counter-clockwise on the screen, from the outside in
    const r = 38 - t * 33;
    pts.push(`${(50 + Math.cos(a) * r).toFixed(1)} ${(54 + Math.sin(a) * r * 0.92).toFixed(1)}`);
  }
  return `M${pts[0]} ${pts.slice(1).map((p) => `L${p}`).join(' ')}`;
}
const LINES = {
  regn: {
    strokes: [{ d: 'M30 36 L30 84' }, { d: 'M50 36 L50 84' }, { d: 'M70 36 L70 84' }],
    scenery: `<path d="M22 20 C12 20, 12 4, 24 6 C26 -6, 46 -6, 48 4 C54 -4, 72 -2, 70 8 C84 6, 86 22, 74 22 Z" fill="#ffffff" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M0 96 L100 96" stroke="#8fbf6a" stroke-width="6"/>`,
    alive: `<g class="rain"><path d="M30 40 l-2 5 a2.6 2.6 0 1 0 4 0 Z M50 50 l-2 5 a2.6 2.6 0 1 0 4 0 Z M70 44 l-2 5 a2.6 2.6 0 1 0 4 0 Z" fill="#4aa3df"/></g>
      <g class="grow"><path d="M50 96 L50 78" stroke="#4caf50" stroke-width="3"/><path d="M50 88 C44 83, 41 85, 39 87 C44 91, 48 90, 50 88 Z" fill="#7cc35a" stroke="${K}" stroke-width="1.2"/>
      <g fill="#e86aa6" stroke="${K}" stroke-width="1.5"><circle cx="50.0" cy="65.0" r="4.6"/><circle cx="56.7" cy="69.8" r="4.6"/><circle cx="54.1" cy="77.7" r="4.6"/><circle cx="45.9" cy="77.7" r="4.6"/><circle cx="43.3" cy="69.8" r="4.6"/></g>
      <circle cx="50" cy="72" r="4.4" fill="#ffd54f" stroke="${K}" stroke-width="1.5"/></g>`,
  },
  vagor: {
    strokes: [{ d: 'M6 56 C14 34, 24 34, 31 56 C38 78, 48 78, 55 56 C62 34, 72 34, 79 56 C86 78, 94 76, 97 62' }],
    scenery: '',
    alive: `<g class="sail"><path d="M-10 0 L10 0 L6 7 L-6 7 Z" fill="#c98b4a" stroke="${K}" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M0 0 L0 -20 L12 -3 Z" fill="#ffffff" stroke="${K}" stroke-width="1.8" stroke-linejoin="round"/></g>
      <g class="pop"><path d="M40 92 C44 86, 52 86, 56 92 C52 96, 44 96, 40 92 Z M56 92 L62 88 L62 96 Z" fill="#ff9f43" stroke="${K}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="44" cy="91" r="1.2" fill="${K}"/></g>`,
    rider: 'sail',
  },
  berg: {
    strokes: [{ d: 'M6 84 L28 30 L50 84 L72 30 L94 84' }],
    scenery: '<path d="M0 90 L100 90" stroke="#8fbf6a" stroke-width="8"/>',
    alive: `<g class="rise"><circle cx="50" cy="28" r="9" fill="#ffd54f" stroke="${K}" stroke-width="2"/></g>
      <g class="pop"><path d="M21 47 L28 30 L35 47 L32 44 L28 48 L24 44 Z M65 47 L72 30 L79 47 L76 44 L72 48 L68 44 Z" fill="#ffffff" stroke="#9fb3c8" stroke-width="1" stroke-linejoin="round"/></g>`,
  },
  hopp: {
    strokes: [{ d: 'M6 84 C10 40, 30 40, 34 84 C38 40, 58 40, 62 84 C66 40, 86 40, 92 84' }],
    scenery: '<path d="M0 90 L100 90" stroke="#8fbf6a" stroke-width="8"/>',
    alive: `<g class="ball"><circle cx="0" cy="-6" r="6" fill="#e53935" stroke="${K}" stroke-width="2"/><path d="M-6 -6 C-2 -2, 2 -2, 6 -6" fill="none" stroke="#fff" stroke-width="1.5"/></g>`,
    rider: 'ball',
  },
  sol: {
    strokes: [{ d: ellipse(50, 52, 28, 28) }],
    scenery: '',
    alive: `<g class="spin"><g stroke="#f4a62a" stroke-width="5" stroke-linecap="round">
      ${Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return `<path d="M${(50 + Math.cos(a) * 36).toFixed(1)} ${(52 + Math.sin(a) * 36).toFixed(1)} L${(50 + Math.cos(a) * 46).toFixed(1)} ${(52 + Math.sin(a) * 46).toFixed(1)}"/>`; }).join('')}</g></g>
      <circle class="pop" cx="50" cy="52" r="25" fill="#ffd54f" opacity=".9"/>
      <g class="pop"><circle cx="41" cy="46" r="3" fill="${K}"/><circle cx="59" cy="46" r="3" fill="${K}"/>
      <path d="M40 60 C46 67, 54 67, 60 60" fill="none" stroke="${K}" stroke-width="3" stroke-linecap="round"/></g>`,
  },
  snigel: {
    strokes: [{ d: spiral() }],
    scenery: '<path d="M0 96 L100 96" stroke="#8fbf6a" stroke-width="6"/>',
    alive: `<g class="crawl"><path d="M86 92 C96 92, 98 80, 92 74 L88 70 L84 92 Z" fill="#c8e6a0" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M8 92 L90 92" stroke="#c8e6a0" stroke-width="8" stroke-linecap="round"/>
      <path d="M90 72 L92 58 M90 72 L98 62" stroke="${K}" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="92" cy="58" r="2.8" fill="${K}"/><circle cx="98" cy="62" r="2.8" fill="${K}"/>
      <path d="M90 82 C92 84, 94 84, 95 82" fill="none" stroke="${K}" stroke-width="1.6" stroke-linecap="round"/></g>`,
  },
};
const LINE_ORDER = ['regn', 'vagor', 'berg', 'hopp', 'sol', 'snigel']; // easiest first

// ---- figures ----
export function digit(n) {
  return {
    id: `tal-${n}`, kind: 'digit', label: String(n),
    box: n === 10 ? [-12, -18, 146, 126] : [-14, -18, 98, 126],
    strokes: DIGIT_STROKES[n], intro: 'spara', line: `tal-${n}`, alive: DIGIT_ALIVE[n],
    count: { n, pic: COUNT_PICS[n] },
  };
}
export function letter(ch) {
  const row = LETTERS.find((l) => l[0] === ch);
  return {
    id: letterId(ch), kind: 'letter', label: ch,
    box: ch === 'W' ? [-12, -14, 94, 120] : [-14, -14, 98, 120],
    strokes: LETTER_STROKES[ch], intro: 'spara', line: letterId(ch), alive: LETTER_ALIVE[ch] || '',
    pic: row[3],
  };
}
export function line(id) {
  const l = LINES[id];
  return { id, kind: 'line', label: id, box: [-6, -6, 112, 112], strokes: l.strokes, intro: id, line: null, alive: l.alive, scenery: l.scenery, rider: l.rider };
}
export const HAS_LETTER = (ch) => Boolean(LETTER_STROKES[ch]);

// the activities on the start screen
export const ACTIVITIES = [
  { id: 'linjer', label: 'Linjer', say: 'spara' },
  { id: 'siffror', label: 'Siffror', say: 'spara' },
  { id: 'bokstaver', label: 'Bokstäver', say: 'spara' },
  { id: 'namn', label: 'Mitt namn', say: 'namn-start' },
];

const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

// a round of figures for an activity at a level (1–3); difficulty rises in small steps
const DIGITS_AT = { 1: [0, 1, 2, 3, 4, 5], 2: [0, 1, 2, 3, 4, 5, 6, 7], 3: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] };
const LETTERS_AT = {
  1: ['A', 'E', 'F', 'H', 'I', 'L', 'T', 'V', 'X', 'Z', 'K', 'M', 'N', 'Y'],
  2: ['O', 'C', 'U', 'S', 'J', 'D', 'P', 'B', 'R', 'G'],
  3: ['Å', 'Ä', 'Ö', 'Q', 'W'],
};
export function makeRound(activity, level, name) {
  const n = APP.roundLength;
  if (activity === 'linjer') {
    const pool = level === 1 ? LINE_ORDER.slice(0, 5) : LINE_ORDER;
    const pick = shuffle(pool).slice(0, n);
    return pick.sort((a, b) => LINE_ORDER.indexOf(a) - LINE_ORDER.indexOf(b)).map(line);
  }
  if (activity === 'siffror') {
    const pool = DIGITS_AT[level];
    const newest = pool.filter((d) => !DIGITS_AT[level - 1]?.includes(d));
    const pick = new Set(shuffle(newest).slice(0, 2));
    for (const d of shuffle(pool)) if (pick.size < n) pick.add(d);
    return [...pick].sort((a, b) => a - b).map(digit); // in counting order
  }
  if (activity === 'bokstaver') {
    const newest = LETTERS_AT[level];
    const older = level > 1 ? [...LETTERS_AT[1], ...(level > 2 ? LETTERS_AT[2] : [])] : [];
    const pick = [...shuffle(newest).slice(0, level === 1 ? n : 3), ...shuffle(older)].slice(0, n);
    return shuffle(pick).map(letter);
  }
  // the child's own name, letter by letter
  return [...name].filter(HAS_LETTER).map(letter);
}

// a name typed by an adult: capital letters A–Ö only, at most 10
export function cleanName(text) {
  return [...String(text || '').toUpperCase()]
    .map((c) => ('ÅÄÖ'.includes(c) ? c : c.normalize('NFD')[0]))
    .filter(HAS_LETTER).join('').slice(0, 10);
}

// every recorded line: id -> what the voice says (made with Shipholm's speak; ljud/lines.json)
export function voiceLines() {
  const lines = Object.entries(SAY).filter(([id]) => !id.startsWith('bokstav-')).map(([id, text]) => ({ id, text }));
  for (const [ch, , spoken] of LETTERS) lines.push({ id: letterId(ch), text: spoken });
  return lines;
}
