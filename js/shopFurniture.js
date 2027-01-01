// shopFurniture.js — wyposażenie sklepiku: regały, półki na środku, lada z kasą, lodówka na napoje.
// Rysunek według próby w wet-pixels wybranej do oceny przez Arka (podgląd „sklep-i-dom”), przeniesiony na kod gry.
// Towar stoi tylko tam, gdzie jeszcze jest co znaleźć: po splądrowaniu i przeszukaniu zostają puste półki.

const SHADOW = 'rgba(0,0,0,0.3)';
const TINS = ['#8c4a38', '#6b7a4a', '#a38a4e', '#55717a', '#9a9078'];

/** O tyle px rysunek wystaje ponad podstawę mebla, na ścianę za nim. */
export const SHOP_RISE = Object.freeze({ shop_rack: 20, shop_cooler: 19, shop_crates: 9 });

const hash = (text) => {
  let h = 7;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h;
};

/** Towar na jednej półce; `bottom` to linia, na której stoi. */
function drawStock(box, seed, x, bottom, w, left) {
  let at = x;
  for (let i = 0; at + 7 <= x + w; i++) {
    const roll = (Math.imul(seed + i * 7919, 0x9e3779b1) >>> 0) % 100;
    if (roll < left) {
      const color = TINS[roll % TINS.length];
      if (roll % 4 === 0) {
        box('#6b5334', at, bottom - 5, 7, 5);
        box('#8b6d47', at, bottom - 5, 6, 4);
        box('#a88a62', at, bottom - 5, 6, 1);
      } else {
        box('#3a3128', at, bottom - 4, 3, 4);
        box(color, at, bottom - 3, 2, 3);
        box('#b9b5a2', at, bottom - 4, 3, 1);
      }
    }
    at += roll % 4 === 0 ? 9 : 5;
  }
}

const DRAW = {
  shop_rack(box, { x, y, w, h }, seed, left) {
    const top = y - SHOP_RISE.shop_rack;
    const full = h + SHOP_RISE.shop_rack;
    box('#2b2620', x, top, w, full);
    box('#6d6a5a', x, top, w, 2);
    box('#8a8672', x, top, w, 1);
    const gap = Math.floor((full - 3) / 3);
    for (let k = 0; k < 3; k++) {
      const shelf = top + 2 + k * gap;
      box('#1e1b17', x + 1, shelf, w - 2, gap - 2);
      box('#37322a', x + 1, shelf, w - 2, 1);
      box('#77735f', x + 1, shelf + gap - 2, w - 2, 1);
      drawStock(box, seed + k * 31, x + 3, shelf + gap - 2, w - 6, left);
    }
    box('#8a8672', x, top, 1, full);
    box('#57544a', x + w - 1, top, 1, full);
  },
  shop_gondola(box, { x, y, w, h }, seed, left) {
    box('#726e5c', x, y, w, 7);
    box('#918c76', x, y, w, 1);
    box('#5f5c4d', x, y + 6, w, 1);
    box('#65624f', x + 5, y + 3, Math.floor(w / 3), 1);
    for (let k = 0; k < 2; k++) {
      const shelf = y + 7 + k * 9;
      box('#1f1c18', x + 1, shelf, w - 2, 8);
      box('#342f28', x + 1, shelf, w - 2, 1);
      drawStock(box, seed + k * 53, x + 4, shelf + 8, w - 8, left);
      box('#86816b', x, shelf + 8, w, 1);
      box(k ? '#9b9479' : '#a8553a', x + 5 + ((seed >>> k) % (w - 18)), shelf + 8, 7, 1);
    }
    box('#3a362e', x, y + h - 1, w, 1);
    box('#8a8672', x, y + 7, 1, h - 8);
    box('#57544a', x + w - 1, y + 7, 1, h - 8);
  },
  shop_counter(box, { x, y, w, h }, seed, left) {
    box('#6b5138', x, y, w, 12);
    box('#86694a', x, y, w, 2);
    box('#765c40', x + 24, y + 5, w - 32, 1);
    box('#483626', x, y + 12, w, h - 12);
    for (let i = 0; i < w; i += 9) {
      box('#36281c', x + i, y + 12, 1, h - 13);
      box('#564230', x + i + 1, y + 13, Math.min(7, w - i - 1), 1);
    }
    box('#8c7350', x, y + 11, w, 1);
    box('#241a12', x, y + h - 1, w, 1);
    // Gablotka pod szkłem
    const glass = x + w - 26;
    box('#39463f', glass, y + 13, 23, h - 16);
    box('#5f746b', glass, y + 13, 23, 1);
    for (let i = 0; i < 4; i++) box('#93a69a', glass + 3 + i, y + h - 5 - i, 1, 1);
    if (left) box('#9b5d43', glass + 14, y + h - 6, 5, 2);
    // Kasa
    const till = x + 7;
    box('rgba(0,0,0,0.3)', till - 2, y + 3, 15, 7);
    box('#55554c', till, y - 5, 14, 13);
    box('#767568', till, y - 5, 14, 2);
    box('#2b2d28', till + 2, y - 3, 8, 4);
    box('#6f8466', till + 3, y - 2, 5, 1);
    for (let i = 0; i < 6; i++) box('#b6b09a', till + 3 + (i % 3) * 3, y + 2 + (i > 2 ? 2 : 0), 2, 1);
    box('#3d3d36', till - 1, y + 7, 16, 3);
    box('#8d8a7a', till - 1, y + 7, 16, 1);
  },
  shop_cooler(box, { x, y, w, h }, seed, left) {
    const top = y - SHOP_RISE.shop_cooler;
    const full = h + SHOP_RISE.shop_cooler;
    box('#a3a08c', x, top, w, full);
    box('#bdb9a2', x, top, w, 2);
    box('#7e3f30', x + 1, top + 3, w - 2, 4);
    box('#a05a42', x + 1, top + 3, w - 2, 1);
    box('#c9b88e', x + 5, top + 4, w - 10, 2);
    box('#1f2a2a', x + 2, top + 9, w - 4, full - 13);
    box('#2f4040', x + 3, top + 10, w - 6, full - 15);
    for (const k of [15, 21, 27]) {
      box('#69766f', x + 3, top + k, w - 6, 1);
      if (left) box('#6f9482', x + 5 + ((seed >>> k % 7) % 3) * 3, top + k - 3, 2, 3);
    }
    for (let i = 0; i < 8; i++) box('#84968c', x + 4 + i, top + 19 - i, 1, 1);
    box('#6c6a5c', x + w - 2, top + 2, 2, full - 2);
    box('#d0ccb5', x + w - 4, top + 15, 1, 6);
    box('#45433a', x, top + full - 2, w, 2);
  },
  /** Dwie skrzynki po owocach, jedna na drugiej. */
  shop_crates(box, { x, y, w, h }, seed, left) {
    const crate = (cx, cy, color, light) => {
      box('#3b2d1c', cx, cy, w - 2, h);
      box('#1d1711', cx + 2, cy + 2, w - 6, h - 8);
      for (const k of [6, 3]) {
        box(color, cx, cy + h - k, w - 2, 2);
        box(light, cx, cy + h - k, w - 2, 1);
      }
      box(color, cx, cy, 2, h);
      box(color, cx + w - 4, cy, 2, h);
      box(light, cx, cy, w - 2, 1);
    };
    crate(x + 2, y, '#7c6139', '#97794c');
    crate(x + (seed % 2), y - SHOP_RISE.shop_crates, '#85683f', '#a48656');
    if (left) for (let i = 0; i < 3; i++) box('#8a6a34', x + 4 + i * 4, y - SHOP_RISE.shop_crates + 3, 3, 3);
  },
  shop_cart(box, { x, y, w, h }) {
    box('#8d8b7c', x, y + 2, w, h - 4);
    box('#46443b', x + 2, y + 4, w - 4, h - 7);
    for (let i = 0; i < w - 4; i += 3) box('#8d8b7c', x + 2 + i, y + 4, 1, h - 7);
    box('#8d8b7c', x + 2, y + 8, w - 4, 1);
    box('#a5573d', x, y, w, 2);
    box('#2c2a25', x + 1, y + h - 2, 3, 2);
    box('#2c2a25', x + w - 4, y + h - 2, 3, 2);
  },
  /** Przewrócona półka: leży na plecach, widać puste przegrody. */
  shop_fallen(box, { x, y, w, h }) {
    box('#6d6a5a', x, y, w, h);
    box('#8f8b74', x, y, w, 1);
    box('#2a2620', x + 2, y + 2, w - 4, h - 5);
    for (let i = 13; i < w - 4; i += 13) box('#77735f', x + i, y + 1, 2, h - 3);
    box('#4e4b3f', x, y + h - 1, w, 1);
  }
};

export const isShopFurniture = (kind) => kind in DRAW;

/** Rysuje mebel sklepowy razem z cieniem. */
export function drawShopFurniture(ctx, f) {
  const box = (color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  box(SHADOW, f.x - 3, f.y + 3, f.w + 2, f.h);
  DRAW[f.kind](box, f, hash(`${f.id}:${f.x}:${f.y}:${f.style}:${f.finish}`), f.searchable && !f.searched ? 34 : 3);
}

/** Gazety, puszki i kartony na podłodze; bez kolizji i bez przeszukiwania. */
export function drawShopLitter(ctx, p) {
  const box = (color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  if (p.style === 2) {
    box(SHADOW, p.x - 1, p.y + 1, 4, 3);
    box('#4f6269', p.x, p.y, 4, 3);
    box('#b9b5a2', p.x + 3, p.y, 1, 3);
    return;
  }
  if (p.style === 3) {
    // Rozłożony karton
    box(SHADOW, p.x - 1, p.y + 1, p.w, p.h);
    box('#8f7650', p.x, p.y, p.w, p.h);
    box('#a68c62', p.x, p.y, p.w, 1);
    box('#77613f', p.x + Math.floor(p.w / 2), p.y, 1, p.h);
    box('#77613f', p.x, p.y + p.h - 1, p.w, 1);
    return;
  }
  box(SHADOW, p.x - 1, p.y + 1, p.w, p.h);
  box(p.style ? '#a0977c' : '#b5ab8d', p.x, p.y, p.w, p.h);
  box('#7a7360', p.x + 1, p.y + 1, 3, 1);
  box('#8b836c', p.x + 1, p.y + 2, 4, 1);
}
