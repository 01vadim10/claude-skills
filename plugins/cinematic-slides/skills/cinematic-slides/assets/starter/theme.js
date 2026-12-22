/* theme.js: what makes this deck look and count like this talk. Plain data only. */
const THEME = {
  title: 'Talk title',
  about: 'Two to four plain sentences for search: what the talk says, who it is for, and that it is a deck you step through with the arrow keys.',
  minutes: 10,

  // Google Fonts. A brand font that Google does not have: fontFiles: [{ family, weight, style, file: 'fonts/x.woff2' }]
  fonts: ['Newsreader:ital,opsz,wght@0,6..72,400;1,6..72,400', 'Geist:wght@400;500;600'],
  type: {
    title: { font: 'Newsreader', weight: 400, size: 112, leading: 1.1, track: -.015 },
    em: { italic: true },                              // how *starred words* in a title or number differ
    number: { font: 'Newsreader', weight: 400, size: 230, leading: 1, track: -.03 },
    body: { font: 'Geist', weight: 400, size: 42, leading: 1.35 },
    label: { font: 'Geist', weight: 500, size: 32, leading: 1.3 },
    source: { font: 'Geist', weight: 400, size: 26, leading: 1.4 },
    page: { font: 'Geist', weight: 500, size: 24 },    // page number, kicker, logo name
  },

  // The brand's own colours, used by scenes as C.name
  colors: { dark: '#10151d', brand: '#2c5d7c', accent: '#f0b35a', paper: '#f3f1ec' },
  // Words by picture: a scene with ground: 'dark' gets the first set, ground: 'light' the second
  ink: {
    dark: { text: '#ffffff', soft: '#d3d9e0', accent: '#f8d59b' },
    light: { text: '#161a20', soft: '#353d48', accent: '#8a4b12' },
  },
  logo: null,                                          // { img: 'logo.svg', name: 'Company', size: 40 }
  ui: { bg: '#10151d', text: '#ffffff', soft: '#a9b3c0', accent: '#f0b35a', font: 'Geist' },
};

/* Every number in the talk, once. Scenes and notes read it as F.name, so a change here changes the whole deck.
   means says what kind of number it is (a measurement, a cap, a goal, a guess). src says where it comes from, with a date.
   v can be a function of the other facts: yearly: { v: F => F.monthly * 12, ... } */
const FACTS = {
  lamps: { v: 24, means: 'how many lamps the example draws', src: 'made up for the example scene' },
  lit: { v: F => F.lamps / 2, means: 'how many of them are lit: half', src: 'computed' },
};
