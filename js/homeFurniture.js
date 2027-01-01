// homeFurniture.js — meble mieszkalne (kuchnia, łazienka, sypialnie, salon) według próby w wet-pixels, którą Arek
// ocenił jako lepszą od poprzednich. Zasada: każdy mebel ma poznać się po kształcie i zawartości, a nie po plamie.
// `finish` zmienia gatunek drewna albo kolor emalii, `style` kolor tkaniny i drobiazgi.
// Mebel przeszukany albo splądrowany stoi otwarty i pusty.
// `facing` mówi, w którą stronę patrzy front: 'down' (pod północną ścianą, widać szuflady), 'up' (pod południową,
// widać blat i plecy), 'right' i 'left' (pod boczną). Front nigdy nie patrzy w ścianę.

const SHADOW = 'rgba(0,0,0,0.3)';
const DARK = '#1c140d';
const LINE = '#1b130c';
const BRASS = '#c9ad6c';

const WOODS = ['#7a6044', '#94754e', '#64463a', '#6a7059', '#7f7462'];
const ENAMELS = ['#b3b19c', '#a3b098', '#b5a888', '#9dabae', '#a59f8d'];
const FABRICS = ['#6b7051', '#7c4c3a', '#50646a'];
const BLANKETS = ['#5f6b57', '#76503f', '#4f6068'];
const BOOKS = ['#8c4a38', '#6b7a4a', '#a38a4e', '#55717a', '#9a9078'];

/** Meble, którym przeszukanie wysuwa szufladę (`cabinet`); tylko przy nich ją słychać. */
export const DRAWER_KINDS = new Set(['dresser', 'desk', 'cupboard', 'nightstand']);

/** O tyle px rysunek wystaje na ścianę za meblem; przy niskiej ścianie działowej mieści się tylko `LOW_RISE`. */
const RISE = { wall_unit: 7, wardrobe: 9, bookshelf: 8, fridge: 8, tv_crt: 5, stove: 2 };
const LOW_RISE = 4;
const BACK_WALL_REACH = 10;

const mixed = new Map();
/** Miesza dwie barwy `#rrggbb`; `t` to udział drugiej. */
function mix(a, b, t) {
  const key = a + b + t;
  if (!mixed.has(key)) {
    const part = (i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0');
    mixed.set(key, `#${part(1)}${part(3)}${part(5)}`);
  }
  return mixed.get(key);
}
const light = (color, t = 0.3) => mix(color, '#f4e4bc', t);
const dark = (color, t = 0.38) => mix(color, '#0d0805', t);

/** Blat z frontem: wspólna podstawa komód, biurek i szafek. `open`: pierwsza szuflada wysunięta i pusta. */
function cabinet(box, x, y, w, h, front, wood, doors, open) {
  const top = h - front;
  const face = dark(wood, 0.42);
  box(wood, x, y, w, top);
  box(light(wood), x, y, w, 1);
  box(dark(wood, 0.14), x + 3, y + (top >> 1) + 1, w >> 1, 1);
  box(face, x, y + top, w, front);
  for (let i = 0; i < doors; i++) {
    const at = x + 1 + Math.round((i * (w - 1)) / doors);
    const len = Math.round((w - 1) / doors) - 1;
    box(mix(face, wood, 0.45), at, y + top + 1, len, front - 2);
    box(mix(face, wood, 0.75), at, y + top + 1, len, 1);
    box(BRASS, at + (len >> 1), y + top + (front >> 1), 1, 1);
  }
  box(LINE, x, y + h - 1, w, 1);
  if (open) {
    const len = Math.round((w - 1) / doors) - 1;
    box(SHADOW, x, y + h, len + 1, 4);
    box(DARK, x + 1, y + top + 1, len, front);
    box(dark(wood, 0.2), x + 1, y + h, len, 2);
    box(wood, x + 1, y + h + 1, len, 2);
    box(light(wood, 0.2), x + 1, y + h + 1, len, 1);
    box(BRASS, x + 1 + (len >> 1), y + h + 2, 1, 1);
  }
}

/** Komoda, biurko albo szafka od tyłu: blat i niskie plecy. Pusta szuflada wysuwa się na pokój, czyli w górę obrazu. */
function cabinetBack(box, { x, y, w, h }, wood, doors, open) {
  if (open) {
    const len = Math.round((w - 1) / doors) - 1;
    box(SHADOW, x - 1, y - 5, len + 2, 5);
    box(wood, x + 1, y - 6, len, 6);
    box(light(wood, 0.25), x + 1, y - 6, len, 1);
    box(DARK, x + 2, y - 4, len - 2, 4);
  }
  box(wood, x, y, w, h - 4);
  box(light(wood), x, y, w, 1);
  box(dark(wood, 0.14), x + 3, y + ((h - 4) >> 1) + 1, w >> 1, 1);
  back(box, x, y + h - 4, w, 4, wood);
}

/** Plecy mebla: gołe deski bez uchwytów. */
function back(box, x, y, w, h, wood) {
  box(dark(wood, 0.5), x, y, w, h);
  box(dark(wood, 0.3), x, y, w, 1);
  for (let i = 9; i < w - 3; i += 10) box(dark(wood, 0.68), x + i, y + 1, 1, h - 1);
  box(LINE, x, y + h - 1, w, 1);
}

/** Wysoki mebel od tyłu: wierzch i plecy, w pokój wystają uchylone drzwi. */
function tallBack(box, { x, y, w, h }, { wood, open, rise }, hasDoor) {
  const top = y - rise;
  if (open && hasDoor) {
    box(SHADOW, x + w - 4, top - 6, 4, 8);
    box(wood, x + w - 3, top - 8, 2, 8);
    box(light(wood, 0.2), x + w - 3, top - 8, 1, 8);
  }
  box(wood, x, top, w, h - 4);
  box(light(wood), x, top, w, 1);
  box(light(wood, 0.12), x + 3, top + 4, w >> 1, 1);
  back(box, x, top + h - 4, w, rise + 4, wood);
}

function legs(box, x, y, w, h) {
  box('#241a12', x + 1, y, 1, h);
  box('#241a12', x + w - 2, y, 1, h);
}

function mug(box, x, y) {
  box('#a8583e', x, y, 3, 3);
  box('#3a211a', x + 1, y + 1, 1, 1);
}

/** Łóżko: poduszki, narzuta w fałdach. Po przeszukaniu narzuta leży zwinięta w nogach. */
function bed(box, { x, y, w, h }, wood, blanket, pillows, open) {
  box(dark(wood), x, y, w, h);
  box(wood, x, y, w, 4);
  box(light(wood), x, y, w, 1);
  box('#b3aa90', x + 2, y + 4, w - 4, h - 7);
  const pw = Math.floor((w - 6 - (pillows - 1) * 2) / pillows);
  for (let i = 0; i < pillows; i++) {
    const at = x + 3 + i * (pw + 2);
    box('#cfc7ac', at, y + 5, pw, 6);
    box('#e0d9be', at + 1, y + 5, pw - 2, 2);
    box('#9d957d', at, y + 10, pw, 1);
  }
  const from = open ? y + h - 10 : y + 13;
  box(blanket, x + 1, from, w - 2, y + h - 3 - from);
  box(light(blanket), x + 1, from, w - 2, 2);
  if (open) {
    box('#968d76', x + 5, y + 16, w - 12, 1);
    box('#968d76', x + 8, y + 19, w - 14, 1);
  } else {
    for (let i = 0; i < h - 20; i++) {
      box(light(blanket, 0.16), x + 5 + (i >> 2), from + 3 + i, 1, 1);
      box(dark(blanket, 0.26), x + w - 9 + (i >> 2), from + 2 + i, 1, 1);
    }
  }
  box(dark(blanket), x + 1, y + h - 4, w - 2, 1);
  box(dark(wood, 0.55), x, y + h - 3, w, 3);
  box(dark(wood, 0.15), x, y + h - 3, w, 1);
}

/** Siedzisko od tyłu: poduszki u góry, oparcie i jego plecy u dołu. */
function seatBack(box, { x, y, w, h }, c, cushions, open) {
  const lit = light(c, 0.25);
  const low = dark(c, 0.4);
  const arm = cushions > 1 ? 6 : 3;
  const cw = Math.floor((w - arm * 2 - cushions + 1) / cushions);
  box(low, x, y, w, h);
  for (let i = 0; i < cushions; i++) {
    const at = x + arm + i * (cw + 1);
    box(open && i === 0 ? DARK : c, at, y, cw, h - 7);
    if (open && i === 0) continue;
    box(lit, at + 1, y, cw - 2, 1);
    box(light(c, 0.12), at + (cw >> 2), y + 3, cw >> 1, 3);
  }
  for (const at of [x, x + w - arm]) {
    box(c, at, y + 1, arm, h - 6);
    box(lit, at + 1, y + 1, arm - 2, 1);
    box(low, at + (at === x ? arm - 1 : 0), y + 2, 1, h - 8);
  }
  box(c, x + 1, y + h - 8, w - 2, 4);
  box(lit, x + 2, y + h - 8, w - 4, 1);
  box(low, x, y + h - 4, w, 4);
  box(dark(c, 0.62), x, y + h - 1, w, 1);
}

/** Łóżko wezgłowiem przy południowej ścianie. */
function bedBack(box, { x, y, w, h }, wood, blanket, pillows, open) {
  box(dark(wood), x, y, w, h);
  box(light(wood, 0.15), x, y, w, 2);
  box('#b3aa90', x + 2, y + 2, w - 4, h - 7);
  const until = open ? y + 11 : y + h - 17;
  box(blanket, x + 1, y + 2, w - 2, until - y - 2);
  box(light(blanket), x + 1, until - 2, w - 2, 2);
  const pw = Math.floor((w - 6 - (pillows - 1) * 2) / pillows);
  for (let i = 0; i < pillows; i++) {
    const at = x + 3 + i * (pw + 2);
    box('#cfc7ac', at, y + h - 13, pw, 6);
    box('#e0d9be', at + 1, y + h - 13, pw - 2, 2);
    box('#9d957d', at, y + h - 8, pw, 1);
  }
  box(wood, x, y + h - 6, w, 2);
  box(light(wood), x, y + h - 6, w, 1);
  back(box, x, y + h - 4, w, 4, wood);
}

/** Meble pod południową ścianą, widziane od tyłu. */
const DRAW_BACK = {
  sofa(box, f, { open }) {
    const c = FABRICS[f.style];
    seatBack(box, f, c, 2, open);
    const wool = f.style === 1 ? '#50646a' : '#7c4f3a';
    box(wool, f.x + f.w - 17, f.y + 5, 10, f.h - 6);
    for (const k of [6, 10]) box(light(wool, 0.32), f.x + f.w - 16, f.y + k, 8, 1);
  },
  armchair: (box, f, { open }) => seatBack(box, f, FABRICS[(f.style + 1) % 3], 1, open),
  dresser(box, f, { wood, open }) {
    cabinetBack(box, f, wood, f.w > 26 ? 3 : 2, open);
    const mid = f.x + (f.w >> 1);
    if (f.style === 1) {
      box('#4a3828', mid - 5, f.y + 4, 10, 6); // lustro patrzy w pokój, widać jego deskę
      box('#6b5138', mid - 5, f.y + 4, 10, 1);
    } else if (f.style === 2) {
      box('#5b6a72', f.x + 4, f.y + 3, 3, 4);
      box('#8a7a4a', f.x + 4, f.y + 1, 1, 2);
      box('#8a7a4a', f.x + 6, f.y, 1, 3);
    } else {
      for (let i = 0; i < 3; i++) box(BOOKS[i * 2 % 5], mid - i, f.y + 6 - i * 2, 7, 2);
    }
  },
  desk: (box, f, { wood, open }) => {
    cabinetBack(box, f, wood, 3, open);
    box('#4b5d49', f.x + 4, f.y + 2, 9, 5);
    box('#d2c8a8', f.x + 5, f.y + 2, 7, 4);
  },
  cupboard: (box, f, { wood, open }) => {
    cabinetBack(box, f, wood, 2, open);
    box('#b3b09a', f.x + 4, f.y + 3, 5, 3);
  },
  nightstand: (box, f, { wood, open }) => cabinetBack(box, f, wood, 1, open),
  wardrobe: (box, f, state) => tallBack(box, f, state, true),
  wall_unit: (box, f, state) => tallBack(box, f, state, true),
  bookshelf: (box, f, state) => tallBack(box, f, state, false),
  toy_chest(box, { x, y, w, h, style }, { open }) {
    const c = ['#85573f', '#5d6b50', '#4f6470'][style];
    box(open ? DARK : c, x, y, w, h - 4);
    box(light(c), x, y, w, 1);
    box(c, x, y, 1, h - 4);
    box(c, x + w - 1, y, 1, h - 4);
    if (open) { // wieko oparte o ścianę
      box(c, x, y + h - 7, w, 3);
      box(light(c), x, y + h - 7, w, 1);
    } else {
      box('#8f6b42', x + 3, y + 2, 5, 5);
      box('#a8824f', x + 3, y + 1, 1, 1);
      box('#a8824f', x + 7, y + 1, 1, 1);
    }
    back(box, x, y + h - 4, w, 4, c);
  },
  double_bed: (box, f, { wood, open }) => bedBack(box, f, wood, BLANKETS[f.style], 2, open),
  child_bed: (box, f, { wood, open }) => bedBack(box, f, wood, BLANKETS[(f.style + 1) % 3], 1, open),
  chair(box, f, state) {
    if (f.style === 2) {
      DRAW.chair(box, f, state);
      return;
    }
    const { x, y, w, h } = f;
    const { wood } = state;
    box(wood, x, y + 1, w, 5);
    box(light(wood, 0.25), x + 1, y + 1, w - 2, 1);
    box(light(wood, 0.12), x, y + 6, w, 1);
    box(dark(wood, 0.3), x, y + 7, w, 2);
    legs(box, x, y + h - 1, w, 1);
  }
};

/** Meble pod zachodnią ścianą, frontem na wschód. Wschodnią stronę daje lustrzane odbicie. */
const DRAW_SIDE = {
  armchair(box, { x, y, w, h, style }, { open }) {
    const c = FABRICS[(style + 1) % 3];
    const lit = light(c, 0.28);
    const low = dark(c, 0.42);
    box(low, x, y, w, h);
    box(open ? DARK : c, x + 4, y + 3, w - 5, h - 9);
    if (!open) {
      box(lit, x + w - 2, y + 3, 1, h - 9);
      box(light(c, 0.12), x + 6, y + 5, w - 9, 2);
    }
    for (const at of [y, y + h - 6]) {
      box(c, x + 2, at, w - 2, 3);
      box(lit, x + 3, at, w - 4, 1);
    }
    box(c, x, y - 2, 4, h - 1);
    box(lit, x, y - 2, 4, 1);
    box(lit, x + 3, y - 1, 1, h - 4);
    box(LINE, x, y + h - 1, w, 1);
  },
  towel_shelf(box, { x, y, w, h, style }, { wood, open }) {
    box(wood, x, y - 2, w, h - 3);
    box(light(wood), x, y - 2, w, 1);
    box(dark(wood, 0.3), x + w - 1, y - 1, 1, h - 4);
    box(dark(wood, 0.45), x, y + h - 5, w, 5);
    box(dark(wood, 0.25), x, y + h - 5, w, 1);
    box(LINE, x, y + h - 1, w, 1);
    if (open) return;
    const c = ['#98a58e', '#a5745a', '#7f939a'][style];
    box(c, x + 2, y, w - 5, 5);
    box(light(c), x + 2, y, w - 5, 1);
    box(dark(c, 0.25), x + 2, y + 3, w - 5, 1);
  },
  chair(box, f, state) {
    if (f.style === 2) {
      DRAW.chair(box, f, state);
      return;
    }
    const { x, y, w, h } = f;
    const { wood } = state;
    box(wood, x + 1, y + 2, w - 1, 5);
    box(light(wood, 0.25), x + 3, y + 2, w - 4, 1);
    box(dark(wood), x + 1, y + 7, w - 1, 2);
    box(dark(wood, 0.2), x, y, 2, 9);
    box(light(wood, 0.25), x, y, 2, 1);
    legs(box, x, y + h - 1, w, 1);
  }
};

const DRAW = {
  wall_unit(box, { x, y, w, h, style }, { wood, open, rise }) {
    const top = y - rise;
    const bottom = y + h;
    const shelf = bottom - 9 - top - 4;
    box(dark(wood), x, top, w, bottom - top);
    box(wood, x, top, w, 2);
    box(light(wood), x, top, w, 1);
    const parts = 3;
    for (let i = 0; i < parts; i++) {
      const at = x + 1 + Math.round((i * (w - 1)) / parts);
      const len = Math.round((w - 1) / parts) - 1;
      box(DARK, at, top + 3, len, shelf);
      const base = top + 3 + shelf;
      if (!open) {
        if ((i + style) % 3 === 1) {
          box('#a7b4a4', at + 3, base - 4, 3, 4);
          box('#c9b98a', at + 8, base - 3, 2, 3);
        } else {
          for (let k = 0; k < 4 + ((i + style) % 2); k++) box(BOOKS[(k + i * 2 + style) % 5], at + 1 + k * 2, base - shelf + 1 + ((k * 5 + i) % 3), 1, shelf - 1 - ((k * 5 + i) % 3));
        }
      } else if (i === 1) {
        box(BOOKS[style], at + 2, base - 1, 5, 1);
      }
      box(dark(wood, 0.1), at, base + 1, len, 7);
      box(light(wood, 0.16), at, base + 1, len, 1);
      box(BRASS, at + (len >> 1), base + 4, 1, 1);
    }
    box(LINE, x, bottom - 1, w, 1);
    if (open) {
      const len = Math.round((w - 1) / parts) - 1;
      box(DARK, x + 1, bottom - 8, len, 7);
      box(wood, x - 2, bottom - 8, 3, 9);
      box(light(wood), x - 2, bottom - 8, 1, 9);
    }
  },
  tv_crt(box, { x, y, w, h, style }, { wood, open, rise }) {
    cabinet(box, x - 1, y + 4, w + 2, h - 4, 6, wood, 2, open);
    const top = y - rise;
    const shell = ['#45443c', '#6b5138', '#8a8672'][style];
    box(shell, x + 1, top, w - 2, 13);
    box(light(shell), x + 1, top, w - 2, 1);
    box('#1a211f', x + 3, top + 2, 10, 8);
    for (let i = 0; i < 5; i++) box('#587068', x + 4 + i, top + 7 - i, 1, 1);
    box('#b0aa92', x + w - 4, top + 3, 2, 1);
    box('#b0aa92', x + w - 4, top + 6, 2, 1);
    box(dark(shell), x + 1, top + 12, w - 2, 1);
    for (let i = 1; i < 6; i++) {
      box('#8b8878', x + 8 - i, top - i, 1, 1);
      box('#8b8878', x + 9 + (i >> 1), top - i, 1, 1);
    }
  },
  sofa(box, { x, y, w, h, style }, { open, ransacked }) {
    const c = FABRICS[style];
    const lit = light(c, 0.25);
    const low = dark(c, 0.4);
    const seam = dark(c, 0.62);
    box(low, x, y, w, h);
    box(c, x + 2, y - 2, w - 4, 6);
    box(lit, x + 3, y - 2, w - 6, 1);
    box(seam, x + 5, y + 4, w - 10, 1);
    const cw = Math.floor((w - 13) / 2);
    for (let i = 0; i < 2; i++) {
      const at = x + 6 + i * (cw + 1);
      if (open && i === 0) {
        box(DARK, at, y + 5, cw, 7);
        continue;
      }
      box(c, at, y + 5, cw, 7);
      box(lit, at + 1, y + 5, cw - 3, 1);
      box(light(c, 0.12), at + (cw >> 2), y + 7, cw >> 1, 2);
      box(low, at, y + 11, cw, 1);
    }
    for (const at of [x, x + w - 6]) {
      box(c, at, y + 1, 6, 12);
      box(lit, at + 1, y + 1, 4, 1);
      box(low, at, y + 11, 6, 4);
    }
    box(seam, x + 2, y + h - 2, w - 4, 2);
    // Koc przerzucony przez oparcie
    const throwX = x + w - 17;
    const wool = style === 1 ? '#50646a' : '#7c4f3a';
    box(wool, throwX, y - 1, 10, 13);
    for (const k of [0, 4, 9]) box(light(wool, 0.32), throwX + 1, y + k, 8, 1);
    if (ransacked) {
      box(SHADOW, x + 5, y + h + 2, 12, 5);
      box(c, x + 6, y + h + 1, 12, 5);
      box(lit, x + 7, y + h + 1, 9, 1);
    }
  },
  armchair(box, { x, y, w, h, style }, { open }) {
    const c = FABRICS[(style + 1) % 3];
    const lit = light(c, 0.28);
    const low = dark(c, 0.42);
    box(low, x, y, w, h);
    box(c, x + 1, y - 1, w - 2, 5);
    box(lit, x + 2, y - 1, w - 4, 1);
    box(low, x + 3, y + 4, w - 6, 1);
    box(open ? DARK : c, x + 3, y + 5, w - 6, 7);
    if (!open) {
      box(lit, x + 4, y + 5, w - 9, 1);
      box(light(c, 0.12), x + 5, y + 7, w - 10, 3);
    }
    for (const at of [x, x + w - 3]) {
      box(c, at, y + 2, 3, 10);
      box(lit, at, y + 2, 2, 1);
    }
    box(LINE, x, y + h - 1, w, 1);
  },
  coffee_table(box, { x, y, w, h, style }, { wood }) {
    box(wood, x, y, w, h - 4);
    box(light(wood), x, y, w, 1);
    box(light(wood, 0.12), x + 2, y + 3, w >> 1, 1);
    box(dark(wood), x, y + h - 4, w, 2);
    legs(box, x, y + h - 2, w, 2);
    // Otwarta książka i kubek
    box('#8c4a38', x + 4, y + 3, 9, 4);
    box('#cfc4a2', x + 4, y + 2, 4, 4);
    box('#d9cfae', x + 9, y + 2, 4, 4);
    if (style !== 1) mug(box, x + w - 6, y + 3);
  },
  fridge(box, { x, y, w, h, style }, { enamel, open, rise }) {
    const top = y - rise;
    const full = h + rise;
    box(enamel, x, top, w, full);
    box(light(enamel, 0.45), x, top, w, 2);
    box(dark(enamel, 0.2), x + w - 2, top + 2, 2, full - 2);
    box(dark(enamel, 0.28), x, top + 9, w, 1);
    if (open) {
      box('#23211c', x + 1, top + 10, w - 3, full - 12);
      box('#8f8c7c', x + 1, top + 15, w - 3, 1);
      box(enamel, x - 5, top + 10, 5, full - 10);
      box(light(enamel, 0.45), x - 5, top + 10, 1, full - 10);
      box(dark(enamel, 0.3), x - 4, top + 15, 3, 1);
    } else {
      box('#59624f', x + 2, top + 4, 1, 4);
      box('#59624f', x + 2, top + 11, 1, 5);
      box('#d8cfae', x + 5, top + 3, 4, 4);
      if (style) box('#a5573d', x + 6, top + 12, 3, 2);
      if (style === 2) box('#8a5f3c', x + 7, top + full - 4, 5, 2);
    }
    box(LINE, x, top + full - 1, w, 1);
  },
  stove(box, { x, y, w, h, style }, { enamel, open, rise }) {
    const top = y - rise;
    const c = style === 1 ? '#4c4d46' : dark(enamel, 0.16);
    box(c, x, top, w, 9);
    box(light(c), x, top, w, 1);
    for (const [dx, dy] of [[2, 2], [11, 2], [2, 5], [11, 5]]) {
      box('#1e1e1a', x + dx, top + dy, 5, 2);
      box('#45453e', x + dx + 1, top + dy, 3, 1);
    }
    const front = top + 9;
    const faceH = y + h - front;
    box(dark(c, 0.3), x, front, w, faceH);
    for (let i = 0; i < 4; i++) box('#b6b09a', x + 3 + i * 4, front + 1, 1, 1);
    box('#14130f', x + 3, front + 4, w - 6, faceH - 5);
    box('#8f8f80', x + 2, front + 3, w - 4, 1);
    box('#4c5a58', x + 5, front + 5, 4, 1);
    box(LINE, x, y + h - 1, w, 1);
    if (open) {
      box(SHADOW, x + 1, y + h, w - 2, 4);
      box(dark(c, 0.12), x + 2, y + h - 1, w - 4, 4);
      box('#8f8f80', x + 2, y + h + 2, w - 4, 1);
    }
    if (style !== 2) {
      box('#7d8279', x + 11, top - 2, 6, 4);
      box('#a5aa9c', x + 11, top - 2, 6, 1);
      box('#3b3b35', x + 17, top - 1, 2, 1);
    }
  },
  sink(box, { x, y, w, h }, { enamel, wood, open }) {
    cabinet(box, x, y, w, h, 6, wood, 2, open);
    box(enamel, x, y, w, h - 6);
    box(light(enamel, 0.45), x, y, w, 1);
    box('#6d7873', x + 3, y + 2, w - 7, h - 10);
    box('#48534f', x + 3, y + 2, w - 7, 1);
    box('#c7c9ba', x + (w >> 1) - 1, y - 2, 1, 4);
    box('#c7c9ba', x + (w >> 1) - 1, y - 2, 3, 1);
  },
  cupboard(box, { x, y, w, h, style }, { wood, open }) {
    cabinet(box, x, y, w, h, 7, wood, 2, open);
    box('#b3b09a', x + 3, y + 2, 5, 3);
    box('#8d8a76', x + 4, y + 3, 3, 1);
    if (!open) {
      box('#8c4a38', x + 11, y + 1, 3, 4);
      box('#b9b5a2', x + 11, y + 1, 3, 1);
    }
    if (style) box(style === 1 ? '#6b7a4a' : '#55717a', x + w - 6, y + 1, 3, 4);
  },
  oilcloth_table(box, { x, y, w, h, style }, { wood }) {
    const [a, b] = [['#64805f', '#b9b48f'], ['#8d5644', '#bdb08c'], ['#57707a', '#b5b196']][style];
    const top = h - 6;
    for (let j = 0; j < top; j += 3) for (let i = 0; i < w; i += 3) box(((i + j) / 3) % 2 ? b : a, x + i, y + j, Math.min(3, w - i), Math.min(3, top - j));
    box(light(b), x, y, w, 1);
    for (let i = 0; i < w; i += 3) box(dark((i / 3) % 2 ? b : a, 0.3), x + i, y + top, Math.min(3, w - i), 3);
    box(dark(wood), x + 2, y + top + 3, w - 4, 1);
    legs(box, x, y + top + 3, w, 3);
    box('#d0c8ac', x + 4, y + 4, 6, 5);
    box('#9b947c', x + 5, y + 5, 4, 3);
    if (style !== 2) mug(box, x + w - 9, y + 4);
    else box('#7d5a3a', x + w - 8, y + 3, 3, 5);
  },
  chair(box, { x, y, w, h, style }, { wood }) {
    if (style === 2) {
      // Przewrócone: widać spód siedziska i nogi
      box(wood, x + 1, y + 2, 5, h - 3);
      box(light(wood, 0.25), x + 1, y + 2, 5, 1);
      box(dark(wood, 0.3), x + 6, y + 1, 2, h - 2);
      box('#241a12', x - 2, y + 3, 3, 1);
      box('#241a12', x - 2, y + h - 3, 3, 1);
      return;
    }
    box(wood, x, y + 2, w, 5);
    box(light(wood, 0.25), x + 1, y + 3, w - 3, 1);
    box(dark(wood, 0.2), x, y, w, 2);
    box(light(wood, 0.25), x, y, w, 1);
    box(dark(wood), x, y + 7, w, 2);
    legs(box, x, y + h - 1, w, 1);
  },
  bathtub(box, { x, y, w, h }, { enamel }) {
    box(enamel, x, y, w, h);
    box(light(enamel, 0.5), x, y, w, 1);
    box('#7f908f', x + 2, y + 3, w - 4, h - 9);
    box('#9aaaa5', x + 3, y + 5, w - 6, h - 12);
    box('#b9c6be', x + 4, y + 6, 1, h - 16);
    box('#8b6f4e', x + w - 7, y + h - 10, 3, 1); // rdzawy zaciek przy odpływie
    box('#3a4241', x + w - 6, y + h - 9, 1, 1);
    box('#d8cfae', x + (w >> 1) - 1, y + 1, 3, 2);
    box(dark(enamel, 0.34), x, y + h - 4, w, 4);
    box(dark(enamel, 0.1), x, y + h - 4, w, 1);
  },
  bath_sink(box, { x, y, w, h }, { enamel }) {
    box(dark(enamel, 0.25), x + (w >> 1) - 2, y + 6, 4, h - 6);
    box(enamel, x, y, w, 7);
    box(light(enamel, 0.5), x, y, w, 1);
    box('#6f7c78', x + 3, y + 3, w - 6, 3);
    box('#d8cfae', x + (w >> 1), y + 1, 1, 2);
    box(dark(enamel, 0.3), x, y + 7, w, 1);
  },
  toilet(box, { x, y, w, h, style }, { enamel }) {
    box(enamel, x, y, w, 4);
    box(light(enamel, 0.5), x, y, w, 1);
    box(dark(enamel, 0.3), x, y + 4, w, 1);
    box(light(enamel, 0.14), x + 1, y + 5, w - 2, h - 6);
    if (style === 2) box(dark(enamel, 0.14), x + 2, y + 6, w - 4, h - 9);
    else {
      box('#5d6a66', x + 3, y + 7, w - 6, h - 10);
      box('#3f4a47', x + 3, y + 7, w - 6, 1);
    }
    box(dark(enamel, 0.3), x + 2, y + h - 2, w - 4, 2);
  },
  towel_shelf(box, { x, y, w, h, style }, { wood, open }) {
    box(dark(wood), x, y - 2, w, h + 2);
    box(wood, x, y - 2, w, 2);
    box(light(wood), x, y - 2, w, 1);
    box(DARK, x + 1, y + 1, w - 2, 5);
    box(DARK, x + 1, y + 7, w - 2, 5);
    if (open) return;
    const c = ['#98a58e', '#a5745a', '#7f939a'][style];
    box(c, x + 2, y + 3, w - 4, 3);
    box(light(c), x + 2, y + 3, w - 4, 1);
    box('#c2b896', x + 2, y + 10, 4, 2);
    box('#8c4a38', x + w - 4, y + 9, 2, 3);
  },
  wardrobe(box, { x, y, w, h, style }, { wood, open, rise }) {
    const top = y - rise;
    const full = h + rise;
    const half = w >> 1;
    box(dark(wood), x, top, w, full);
    box(wood, x, top, w, 3);
    box(light(wood), x, top, w, 1);
    const door = (at) => {
      box(dark(wood, 0.1), at, top + 4, half - 2, full - 6);
      box(light(wood, 0.14), at, top + 4, half - 2, 1);
      box(dark(wood, 0.26), at + 2, top + 7, half - 6, full - 12);
    };
    door(x + 1);
    box(BRASS, x + half - 3, top + (full >> 1), 1, 2);
    if (!open) {
      door(x + half + 1);
      box(BRASS, x + half + 2, top + (full >> 1), 1, 2);
    } else {
      box('#16100b', x + half + 1, top + 4, half - 2, full - 6);
      box(wood, x + half + 1, top + 6, half - 2, 1);
      box(['#6d4737', '#5b6044', '#3f4b55'][style], x + half + 4, top + 7, 2, full - 12); // jedno zapomniane ubranie
      box(wood, x + w, top + 5, 4, full - 5);
      box(light(wood, 0.2), x + w, top + 5, 1, full - 5);
    }
    box(LINE, x, y + h - 1, w, 1);
  },
  nightstand(box, { x, y, w, h, style }, { wood, open }) {
    cabinet(box, x, y, w, h, 6, wood, 1, open);
    if (style === 2) {
      box('#4b5d49', x + 3, y + 2, 6, 4);
      box('#d2c8a8', x + 3, y + 5, 6, 1);
      return;
    }
    box('#3a3026', x + 5, y + 1, 2, 3);
    box('#a98d58', x + 3, y - 4, 7, 5);
    box('#cdb67e', x + 4, y - 4, 5, 2);
  },
  double_bed: (box, f, { wood, open }) => bed(box, f, wood, BLANKETS[f.style], 2, open),
  child_bed: (box, f, { wood, open }) => {
    bed(box, f, wood, BLANKETS[(f.style + 1) % 3], 1, open);
    if (open) return;
    // Pluszowy miś na poduszce
    box('#8f6b42', f.x + 8, f.y + 9, 5, 5);
    box('#a8824f', f.x + 8, f.y + 8, 1, 1);
    box('#a8824f', f.x + 12, f.y + 8, 1, 1);
    box('#2b2018', f.x + 9, f.y + 10, 1, 1);
    box('#2b2018', f.x + 11, f.y + 10, 1, 1);
  },
  dresser(box, { x, y, w, h, style }, { wood, open }) {
    cabinet(box, x, y, w, h, 8, wood, w > 26 ? 3 : 2, open);
    const mid = x + (w >> 1);
    if (style === 1) {
      box('#3a2c20', mid - 5, y - 3, 10, 7);
      box('#9fb0aa', mid - 4, y - 2, 8, 5);
      for (let i = 0; i < 4; i++) box('#dbe3d4', mid - 2 + i, y + 2 - i, 1, 1);
    } else if (style === 2) {
      box('#5b6a72', x + 4, y + 1, 3, 4);
      box('#8a7a4a', x + 4, y - 1, 1, 2);
      box('#8a7a4a', x + 6, y - 2, 1, 3);
    } else {
      for (let i = 0; i < 3; i++) box(BOOKS[i * 2 % 5], mid - i, y + 4 - i * 2, 7, 2);
    }
  },
  bookshelf(box, { x, y, w, h, style }, { wood, open, rise }) {
    const top = y - rise;
    const full = h + rise;
    const gap = Math.floor((full - 3) / 3);
    box(dark(wood, 0.3), x, top, w, full);
    box(wood, x, top, w, 2);
    box(light(wood), x, top, w, 1);
    for (let k = 0; k < 3; k++) {
      const shelf = top + 2 + k * gap;
      box(DARK, x + 1, shelf, w - 2, gap - 1);
      box(wood, x + 1, shelf + gap - 1, w - 2, 1);
      for (let i = 0; i + 4 < w; i += 2) {
        const roll = (i * 7 + k * 13 + style * 5) % 9;
        if (roll > (open ? 1 : 6)) continue;
        box(BOOKS[(roll + k) % 5], x + 2 + i, shelf + 1 + (roll % 2), 1, gap - 2 - (roll % 2));
      }
    }
    box(light(wood, 0.16), x, top, 1, full);
    box(LINE, x, y + h - 1, w, 1);
  },
  desk(box, { x, y, w, h, style }, { wood, open }) {
    cabinet(box, x, y, w, h, 6, wood, 3, open);
    box('#4b5d49', x + 4, y + 2, 9, 5); // zeszyt na podkładce
    box('#d2c8a8', x + 5, y + 2, 7, 4);
    box('#9b937a', x + 6, y + 3, 5, 1);
    if (style === 1) {
      box('#3a3026', x + w - 5, y, 1, 5);
      box('#a98d58', x + w - 8, y - 3, 6, 4);
      box('#cdb67e', x + w - 7, y - 3, 4, 1);
    } else {
      box('#55717a', x + w - 7, y + 2, 3, 4);
      box('#a5573d', x + w - 6, y, 1, 2);
      box(BRASS, x + w - 5, y - 1, 1, 3);
    }
  },
  toy_chest(box, { x, y, w, h, style }, { wood, open }) {
    const c = ['#85573f', '#5d6b50', '#4f6470'][style];
    const top = h - 7;
    if (open) {
      box(dark(c, 0.2), x, y - 4, w, 4);
      box(light(c), x, y - 4, w, 1);
      box(DARK, x, y, w, top);
      box(c, x, y, 1, top);
      box(c, x + w - 1, y, 1, top);
    } else {
      box(c, x, y, w, top);
      box(light(c), x, y, w, 1);
      box('#8f6b42', x + 3, y - 2, 5, 5); // miś siedzi na wieku
      box('#a8824f', x + 3, y - 3, 1, 1);
      box('#a8824f', x + 7, y - 3, 1, 1);
      box('#2b2018', x + 4, y - 1, 1, 1);
      box('#2b2018', x + 6, y - 1, 1, 1);
    }
    box(dark(c, 0.34), x, y + top, w, 7);
    box(light(wood, 0.1), x + 2, y + top + 2, 4, 3);
    box('#a38a4e', x + w - 7, y + top + 2, 3, 3);
    box(LINE, x, y + h - 1, w, 1);
  }
};

export const isHomeFurniture = (kind) => kind in DRAW;

/** O tyle px rysunek mebla wystaje ponad jego podstawę. */
export const getHomeRise = (f) => (f.y < BACK_WALL_REACH ? RISE[f.kind] ?? 0 : Math.min(LOW_RISE, RISE[f.kind] ?? 0));

/** Rysuje mebel mieszkalny razem z cieniem i stanem po przeszukaniu. */
export function drawHomeFurniture(ctx, f) {
  const box = (color, x, y, w, h) => {
    if (w <= 0 || h <= 0) return;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const finish = f.finish || 0;
  box(SHADOW, f.x - 3, f.y + 3, f.w + 2, f.h);
  box('rgba(0,0,0,0.16)', f.x - 4, f.y + 5, 1, f.h - 3);
  const mirrored = (color, x, y, w, h) => box(color, 2 * f.x + f.w - x - w, y, w, h);
  const isSide = f.facing === 'left' || f.facing === 'right';
  const draw = (f.facing === 'up' ? DRAW_BACK : isSide ? DRAW_SIDE : DRAW)[f.kind] || DRAW[f.kind];
  draw(f.facing === 'left' && f.kind in DRAW_SIDE ? mirrored : box, { ...f, style: f.style || 0 }, { ransacked: Boolean(f.ransacked), wood: WOODS[finish], enamel: ENAMELS[finish], open: Boolean(f.searched || f.ransacked), rise: getHomeRise(f) });
}

// Ślady po kimś, kto szukał tu przed rodziną (życzenie Arka). Leżą od początku tylko przy splądrowanych meblach;
// rodzina szuka porządnie i niczego nie wyrzuca. Kształt ma mówić, co to jest.
const LITTER = {
  /** Rozłożona gazeta: zgięcie, nagłówek, zdjęcie i szpalty. */
  newspaper(box, x, y) {
    box(SHADOW, x - 1, y + 1, 15, 10);
    box('#c4bb9c', x, y, 7, 10);
    box('#b3aa8b', x + 7, y + 1, 7, 9);
    box('#d6cdae', x, y, 7, 1);
    box('#857d66', x + 7, y + 1, 1, 9);
    box('#3d3a33', x + 1, y + 2, 5, 1);
    box('#5f5b50', x + 1, y + 4, 3, 3);
    box('#8f8870', x + 5, y + 4, 1, 3);
    box('#8f8870', x + 1, y + 8, 5, 1);
    for (const k of [3, 5, 7]) box('#857e68', x + 9, y + k, 4, 1);
  },
  /** Koszula: kołnierz, rękawy na boki. */
  shirt(box, x, y, c) {
    box(SHADOW, x, y + 2, 12, 9);
    box(c, x, y + 1, 13, 3);
    box(c, x + 3, y, 7, 10);
    box(light(c), x + 3, y, 7, 1);
    box(dark(c, 0.3), x, y + 4, 3, 1);
    box(dark(c, 0.3), x + 10, y + 4, 3, 1);
    box(dark(c, 0.5), x + 5, y, 3, 2);
    box(dark(c, 0.3), x + 6, y + 2, 1, 7);
    box(dark(c, 0.3), x + 3, y + 9, 7, 1);
  },
  /** Spodnie: pas i dwie rozchylone nogawki. */
  trousers(box, x, y, c) {
    box(SHADOW, x - 1, y + 2, 9, 10);
    box(c, x + 1, y, 7, 4);
    box(c, x, y + 4, 4, 7);
    box(c, x + 6, y + 4, 3, 6);
    box('#4a3626', x + 1, y, 7, 1);
    box(light(c, 0.18), x + 1, y + 4, 1, 6);
    box(dark(c, 0.3), x + 4, y + 2, 1, 2);
    box(dark(c, 0.3), x, y + 10, 4, 1);
    box(dark(c, 0.3), x + 6, y + 9, 3, 1);
  },
  /** Książka otwarta grzbietem do góry. */
  book(box, x, y, c) {
    box(SHADOW, x - 1, y + 1, 10, 7);
    box('#cfc4a2', x, y + 6, 9, 1);
    box(c, x, y, 9, 6);
    box(light(c), x, y, 9, 1);
    box(dark(c), x + 4, y, 1, 6);
    box('#c9b98a', x + 6, y + 2, 2, 1);
  }
};

const CLOTHES = ['#7d4e3d', '#667052', '#566b78', '#9a8a62'];
/** Co ktoś wyrzucił z mebla; przy pozostałych meblach podłoga jest pusta. */
const SPILLS = {
  wardrobe: ['shirt', 'trousers'],
  dresser: ['trousers', 'shirt'],
  desk: ['newspaper'],
  wall_unit: ['newspaper', 'book'],
  bookshelf: ['book', 'book'],
  coffee_table: ['newspaper']
};
const SPILL_W = 15;
const SPILL_H = 12;

/** Rzeczy wyrzucone kiedyś z mebla: leżą po stronie jego frontu, nie przy każdym tak samo dużo. */
export function drawSpill(ctx, f, room) {
  const kinds = SPILLS[f.kind];
  if (!kinds || !room || !f.ransacked) return;
  const box = (color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const seed = f.x * 7 + f.y * 13 + (f.style || 0);
  const isFront = f.facing !== 'up';
  if (isFront && f.y + f.h + 5 + SPILL_H > room.y + room.h - 2) return;
  kinds.forEach((kind, i) => {
    if ((seed + i * 5) % 3 === 0) return;
    const x = Math.max(room.x + 3, Math.min(room.x + room.w - SPILL_W - 3, f.x + ((seed * (i + 3)) % 7) - 2 + i * (SPILL_W + 3) + (f.kind === 'desk' ? 19 : 0))); // przy biurku stoi krzesło
    const y = (isFront ? f.y + f.h + 5 : f.y - SPILL_H - 5) + ((seed >> i) % 3);
    LITTER[kind](box, x, y, kind === 'book' ? BOOKS[(seed + i) % 5] : CLOTHES[(seed + i) % 4]);
  });
}
