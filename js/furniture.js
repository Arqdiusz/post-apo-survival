// furniture.js — rysunek mebli i chodników we wnętrzach (pixel art 1:1, rzut 3/4 z góry).
// Każdy mebel ma `finish` (wykończenie: gatunek drewna, kolor emalii) i `style` (kształt, detale).
// Oba losuje interiorPlan.js z seeda domu, więc ten sam dom zawsze wygląda tak samo.

import { drawHomeFurniture, getHomeRise, isHomeFurniture } from './homeFurniture.js';
import { drawShopFurniture, isShopFurniture } from './shopFurniture.js';

const FURNITURE_SHADOW = 'rgba(0,0,0,0.34)';

export const FURNITURE_FINISHES = 5;
export const FURNITURE_STYLES = 3;

// Mnożniki RGB. Indeks 0 to oryginalne barwy; reszta mieści się w tej samej zgaszonej palecie.
const WOOD_FINISHES = [
  null,
  [1.26, 1.20, 1.06], // jasna sosna
  [0.80, 0.70, 0.70], // ciemny mahoń
  [0.92, 1.12, 1.16], // spłowiała farba szarozielona
  [1.12, 1.12, 1.24]  // zszarzałe drewno
];
const BRASS = new Set(['#c9b27a', '#d6bf85']);
export const ENAMEL_KINDS = new Set(['fridge', 'stove', 'sink', 'bathtub', 'bath_sink', 'toilet']);
const tintCache = new Map();

/** Zmienia barwę drewna według wykończenia; tkaniny, metal i drobiazgi zostają bez zmian. */
function tintColor(hex, finish) {
  if (!finish || BRASS.has(hex)) return hex;
  const key = hex + finish;
  const cached = tintCache.get(key);
  if (cached) return cached;
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [r, g, b] = rgb;
  const warm = r > g && g > b;
  const wood = warm && r < 150 && r - b > 10 && r - g < 42;
  const mul = wood ? WOOD_FINISHES[finish] : null;
  const out = mul ? '#' + rgb.map((v, i) => Math.min(235, Math.round(v * mul[i])).toString(16).padStart(2, '0')).join('') : hex;
  tintCache.set(key, out);
  return out;
}

/** Wyposażenie piwnicy i strychu. */
function drawStorageFurniture(ctx, f, tone, topH, fy) {
  const { x, y, w, h, faceH, kind, style } = f;
  const box = (color, bx, by, bw, bh) => {
    if (bw <= 0 || bh <= 0) return;
    ctx.fillStyle = tone(color);
    ctx.fillRect(bx, by, bw, bh);
  };
  const mid = Math.floor(w / 2);
  switch (kind) {
    case 'trunk': {
      // Kufer podróżny z pasami i okuciami
      box(style === 1 ? '#4b5759' : '#6b4a35', x, y, w, topH);
      box(style === 1 ? '#5c6b6e' : '#825d44', x + 1, y + 1, w - 2, 2);
      box(style === 1 ? '#3a4547' : '#523726', x, fy, w, faceH);
      for (const px of [x + 4, x + w - 6]) box('#2f2a24', px, y, 2, h);
      box('#c9b27a', x + mid - 1, fy + 1, 3, 2);
      if (style === 2) box('#cfc5ab', x + 9, y + 3, 5, 3); // naklejka z podróży
      break;
    }
    case 'crate': {
      // Dwa pudła: duże i mniejsze obok
      const [a, b, c] = style === 0 ? ['#8a6d4b', '#a08057', '#5e4932'] : ['#80694b', '#96805f', '#5a4a35'];
      box(c, x, y + 3, 11, h - 3);
      box(a, x, y + 3, 11, topH - 3);
      box(b, x + 1, y + 4, 9, 1);
      box(c, x + 5, y + 3, 1, topH - 3);
      box(c, x + 11, y + 6, w - 11, h - 6);
      box(b, x + 11, y + 6, w - 11, topH - 6);
      box('#3d2f20', x, y + h - 1, w, 1);
      if (style === 2) box('#55695b', x + 2, y, 6, 4); // koc na pudle
      break;
    }
    case 'covered': {
      // Coś pod prześcieradłem
      const [a, hi, sh] = style === 1 ? ['#8b8878', '#a5a190', '#6c6a5d'] : ['#a39c86', '#bdb69f', '#7f7966'];
      box(a, x + 1, y, w - 2, h);
      box(a, x, y + 2, w, h - 3);
      box(hi, x + 3, y + 1, w - 8, 3);
      box(hi, x + (style === 2 ? 3 : w - 11), y + 4, 6, 3);
      box(sh, x, fy, w, faceH - 1);
      for (let px = x + 2; px < x + w - 2; px += 5) box(a, px, fy, 2, faceH - 1);
      box(sh, x + 4, y + 8, w - 10, 1);
      break;
    }
    case 'workbench': {
      box('#6b5a43', x, y, w, topH);
      box('#806b50', x + 1, y + 1, w - 2, 1);
      box('#594a36', x + 1, y + 4, w - 2, 1);
      box('#3b3f40', x + 3, y + 2, 6, 5); // imadło
      box('#6e7678', x + 4, y + 2, 4, 2);
      box('#a85240', x + w - 12, y + 2, 8, 4); // skrzynka narzędziowa
      box('#2b2824', x + w - 10, y + 2, 4, 1);
      if (style) box('#9aa3a6', x + 13, y + 3 + style, 6, 1);
      box('#4a3d2d', x, fy, w, 2);
      box('#2b2219', x + 2, fy + 2, w - 4, faceH - 3);
      box('#4a3d2d', x, fy + 2, 3, faceH - 2);
      box('#4a3d2d', x + w - 3, fy + 2, 3, faceH - 2);
      break;
    }
    case 'boiler': {
      box('#3f3d38', x + 1, y + 1, w - 2, topH);
      box('#57544c', x + 2, y + 2, w - 5, 3);
      box('#6e4535', x + w - 6, y + 4, 3, 5); // rdza
      box('#2e2c28', x, fy, w, faceH);
      box('#14120f', x + 4, fy + 2, w - 9, faceH - 4);
      box('#6b685f', x + 4, fy + 1, w - 9, 1);
      box('#57544c', x + 5, y - 5, 4, 7); // rura w górę
      box('#6e6b62', x + 5, y - 5, 1, 7);
      break;
    }
    case 'barrel': {
      box('#5a4632', x + 1, y, w - 2, h);
      box('#5a4632', x, y + 2, w, h - 4);
      box('#765c42', x + 2, y + 1, w - 4, topH - 2);
      box('#4a3828', x + 3, y + 3, w - 6, 1);
      box('#3b3833', x, fy + 1, w, 1);
      box('#3b3833', x, fy + 4, w, 1);
      if (style === 1) box('#25323a', x + 3, y + 2, w - 6, topH - 4); // bez wieka, deszczówka
      break;
    }
  }
}

/** Chodnik w korytarzu: krótszy, przetarty, w trzech wzorach. */
export function drawHallRunner(ctx, p) {
  const { x, y, w, h } = p;
  const style = p.style || 0;
  const [edge, main, line, motif] = [
    ['#4b352a', '#69483a', '#8a6a50', '#533829'], // spłowiała czerwień
    ['#38434a', '#4f5d63', '#7b8788', '#414e54'], // szaroniebieski w pasy
    ['#574b37', '#786a4f', '#978765', '#655941']  // pleciona mata
  ][style];
  const box = (color, bx, by, bw, bh) => {
    ctx.fillStyle = color;
    ctx.fillRect(bx, by, bw, bh);
  };
  box('rgba(0,0,0,0.22)', x - 1, y + 1, w + 1, h);
  box(edge, x, y, w, h);
  box(main, x + 1, y + 1, w - 2, h - 2);
  if (style === 0) {
    box(line, x + 3, y + 2, 1, h - 4);
    box(line, x + w - 4, y + 2, 1, h - 4);
    for (let ry = y + 5; ry < y + h - 6; ry += 9) box(motif, x + Math.floor(w / 2) - 1, ry, 3, 3);
  } else if (style === 1) {
    for (let ry = y + 3; ry < y + h - 3; ry += 7) {
      box(line, x + 1, ry, w - 2, 1);
      box(motif, x + 1, ry + 2, w - 2, 2);
    }
  } else {
    for (let ry = y + 1; ry < y + h - 1; ry += 2) for (let rx = x + 1 + ((ry >> 1) & 1) * 2; rx < x + w - 2; rx += 4) box((rx + ry) % 3 ? motif : line, rx, ry, 2, 1);
  }
  // Wydeptany środek, dziura i zawinięty róg
  box('rgba(140,124,98,0.20)', x + 4, y + 2, w - 8, h - 4);
  box('rgba(140,124,98,0.16)', x + 5, y + Math.floor(h * 0.3), w - 9, Math.floor(h * 0.4));
  const tearY = y + Math.floor(h * (0.25 + 0.2 * style));
  box('#5d4d3a', x + w - 3, tearY, 3, 3);
  box('#5d4d3a', x + w - 4, tearY + 1, 1, 1);
  box(line, x, y + h - 3, 4, 3);
  box('#5d4d3a', x, y + h - 1, 2, 1);
  for (let fx = x + 1; fx < x + w - 1; fx += 3) box('#9d927a', fx, y - 1, 1, 1);
}

/** Stan po przeszukaniu kufrów i pudeł: wieko odchylone, w środku pusto. */
function drawSearchedFurnitureMark(ctx, kind, x, y, w, h, fy, faceH) {
  const inside = '#2b2219'; // ciemny brąz zamiast czerni: czarne plamy raziły
  ctx.fillStyle = 'rgba(16,14,11,0.30)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = inside;
  if (kind !== 'trunk') {
    ctx.fillRect(x + 2, fy + 1, Math.max(4, w - 4), Math.max(2, faceH - 2));
    return;
  }
  ctx.fillRect(x + 2, y + 1, w - 4, h - faceH - 1);
  ctx.fillStyle = '#9c684d';
  ctx.fillRect(x, y - 3, w, 3);
  ctx.fillStyle = '#6e4733';
  ctx.fillRect(x, y - 1, w, 1);
}

/** Rysuje pojedynczy mebel w rzucie 3/4 (~60°): sklepowy, mieszkalny albo z piwnicy i strychu. */
export function drawFurnitureItem(ctx, f, isHighlighted) {
  const { x, y, w, h, faceH, kind } = f;
  const rise = isHomeFurniture(kind) ? getHomeRise(f) : 0;
  if (isShopFurniture(kind)) {
    drawShopFurniture(ctx, f);
  } else if (isHomeFurniture(kind)) {
    drawHomeFurniture(ctx, f);
  } else {
    const topH = Math.max(4, h - faceH);
    const fy = y + topH;
    // Spójny cień rzucany w lewo-dół
    ctx.fillStyle = FURNITURE_SHADOW;
    ctx.fillRect(x - 2, y + 2, w + 1, h - 1);
    drawStorageFurniture(ctx, f, (hex) => tintColor(hex, f.finish || 0), topH, fy);
    if (f.searched || f.ransacked) drawSearchedFurnitureMark(ctx, kind, x, y, w, h, fy, faceH);
  }

  // Dyskretne podświetlenie aktywnego nieprzeszukany mebla w zasięgu interakcji (ciepła paleta #d4c39a)
  if (isHighlighted && !f.searched) {
    ctx.strokeStyle = 'rgba(212,195,154,0.75)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 0.5, y - rise - 0.5, w + 1, h + rise + 1);
    const dotX = x + Math.floor(w / 2) - 1;
    const dotY = y - rise - 3;
    ctx.fillStyle = 'rgba(18,16,12,0.78)';
    ctx.fillRect(dotX - 1, dotY - 1, 4, 4);
    ctx.fillStyle = '#d4c39a';
    ctx.fillRect(dotX, dotY, 2, 2);
  }
}

/** Rysuje ciasną szczelinę w północnej ścianie: wyłamane deski i odsłonięta pusta przestrzeń. */
export function drawChildGap(ctx, gap) {
  const { x, y, w, done } = gap;
  const box = (color, bx, by, bw, bh) => {
    ctx.fillStyle = color;
    ctx.fillRect(bx, by, bw, bh);
  };
  box('#241c15', x + 1, y - 9, w - 2, 9);
  box('#3a2f24', x + 2, y - 4, w - 4, 4);
  box('#8d7354', x, y - 10, 2, 10);
  box('#6d5943', x + w - 2, y - 8, 2, 8);
  box('#8d7354', x + 1, y - 11, w - 4, 2);
  box('#5c4733', x + 5, y - 9, 2, 3); // złamana deska
  // Odłamane deski na podłodze; po wizycie Dziecka odsunięte na bok
  box('#7d6449', done ? x + w : x + 1, y + 1, 7, 2);
  box('#94785a', done ? x + w : x + 1, y + 1, 7, 1);
}

/** O ile px przejście wystaje na północ ponad swój obrys na podłodze. */
export const LINK_RISE = Object.freeze({ stairs_up: 8, ladder_up: 28 });

/** Rysuje przejście na inną kondygnację: schody, drabinę albo właz; zablokowane jest zabite deskami. */
export function drawFloorLink(ctx, link) {
  const { x, y, w, h, kind, blocked } = link;
  const box = (color, bx, by, bw, bh) => {
    ctx.fillStyle = color;
    ctx.fillRect(bx, by, bw, bh);
  };
  if (kind === 'stairs_up') {
    // Bieg w górę: widać podstopnice, każdy stopień jest wyżej i jaśniejszy, szczyt wchodzi na ścianę
    const rise = LINK_RISE.stairs_up;
    const top = y - rise;
    const steps = 8;
    const stepH = (h + rise) / steps;
    box(FURNITURE_SHADOW, x - 3, y + 3, w + 2, h - 2);
    box('#33281e', x, top, w, h + rise);
    for (let i = 0; i < steps; i++) {
      const k = 1 - i / (steps - 1); // 1 = szczyt
      const sy = Math.round(top + i * stepH);
      const sh = Math.round(top + (i + 1) * stepH) - sy;
      const c = [92 + 62 * k, 73 + 52 * k, 54 + 41 * k].map(Math.round);
      box(`rgb(${c})`, x + 3, sy, w - 6, sh);
      box(`rgb(${c.map((v) => v + 20)})`, x + 3, sy, w - 6, 1);
      box(`rgb(${c.map((v) => Math.round(v * 0.52))})`, x + 3, sy + sh - 2, w - 6, 2);
    }
    // Poręcze na słupkach, wyższe od stopni
    for (const px of [x, x + w - 3]) {
      box('#5c4733', px, top - 3, 3, h + rise + 1);
      box('#a08160', px, top - 3, 2, h + rise - 2);
      box('#6d5539', px, y + h - 6, 3, 6);
      box('#b08f6b', px, y + h - 7, 3, 2);
    }
    if (blocked) {
      // Zwalone belki i gruz na całej szerokości
      box('#241c15', x + 3, y + 4, w - 6, 13);
      box('#8a6d4b', x + 1, y + 5, w - 3, 3);
      box('#a08160', x + 1, y + 5, w - 3, 1);
      box('#6d5539', x + 4, y + 11, w - 5, 3);
      box('#5a5144', x + 4, y + h - 13, 8, 5);
      box('#726857', x + 13, y + h - 11, 6, 4);
      box('#5a5144', x + 8, y + h - 6, 10, 4);
      box('#837863', x + 5, y + h - 13, 4, 1);
    }
    return;
  }
  if (kind === 'stairs_down') {
    // Bieg w dół: otwór w podłodze z barierką, stopnie ciemnieją w głąb
    box('#2a2119', x, y, w, h);
    const steps = 7;
    for (let i = 0; i < steps; i++) {
      const k = i / (steps - 1); // 1 = najbliżej, na poziomie podłogi
      const sy = Math.round(y + 1 + i * (h - 1) / steps);
      const sh = Math.round(y + 1 + (i + 1) * (h - 1) / steps) - sy;
      const c = [30 + 86 * k, 24 + 69 * k, 19 + 51 * k].map(Math.round);
      const inset = 4 - Math.floor(k * 2);
      box(`rgb(${c})`, x + inset, sy, w - inset * 2, sh);
      box(`rgb(${c.map((v) => Math.round(v * 1.2))})`, x + inset, sy + sh - 1, w - inset * 2, 1);
    }
    for (const px of [x, x + w - 2]) {
      box('#6d5539', px, y - 3, 2, h + 3);
      box('#a08160', px, y - 3, 1, h + 3);
      box('#b08f6b', px, y + h - 3, 2, 3);
    }
    box('#6d5539', x, y - 3, w, 3);
    box('#a08160', x, y - 3, w, 1);
    return;
  }
  if (kind === 'ladder_up') {
    // Drabina wychodzi ponad ścianę, a za nią stoi odchylona klapa strychu. Bez ciemnego otworu na ścianie,
    // bo wyglądał jak okno.
    const top = y - LINK_RISE.ladder_up;
    const lid = (py, ph) => {
      box('#4a3828', x - 5, py - 1, w + 10, ph + 2);
      box('#8a6d4b', x - 4, py, w + 8, ph);
      for (let px = x; px < x + w + 3; px += 5) box('#5c4733', px, py, 1, ph);
      box('#a98c69', x - 4, py, w + 8, 1);
    };
    if (blocked) {
      // Klapa zamknięta i zabita, drabina bez kilku szczebli
      lid(top + 3, 7);
      box('#857e72', x - 3, top + 6, w + 6, 2);
      box('#3b3833', x + w / 2 - 2, top + 5, 4, 4);
    } else {
      lid(top - 5, 9);
      box('#6b6a62', x - 2, top + 2, 3, 2);
      box('#6b6a62', x + w - 1, top + 2, 3, 2);
      box('#17120d', x - 3, top + 5, w + 6, 4);
    }
    const from = blocked ? top + 12 : top;
    box('rgba(0,0,0,0.30)', x - 3, y - 12, 3, h + 10);
    box('rgba(0,0,0,0.30)', x - 2, y + h - 2, w + 1, 2);
    for (let ry = y + h - 4, n = 0; ry > from + 1; ry -= 4, n++) {
      if (blocked && (n === 2 || n === 4)) continue;
      box('#5c4733', x + 2, ry + 1, w - 4, 1);
      box('#b08f6b', x + 2, ry, w - 4, 1);
    }
    for (const px of [x, x + w - 3]) {
      box('#7a6248', px, from, 3, y + h - from);
      box('#b08f6b', px, from, 1, y + h - from);
    }
    return;
  }
  if (kind === 'cellar_hatch') {
    // Szerokie zejście w podłodze z dwuskrzydłową klapą: zamknięta leży równo, otwarta jest rozłożona na boki
    const leaf = (px, pw, tone) => {
      box('#4a3828', px, y + 1, pw, h - 2);
      box(tone, px + 1, y + 2, pw - 2, h - 4);
      for (let py = y + 6; py < y + h - 3; py += 5) box('#5c4733', px + 1, py, pw - 2, 1);
      box('#a98c69', px + 1, y + 2, pw - 2, 1);
    };
    const side = 8;
    const ox = x + side;
    const ow = w - side * 2;
    if (blocked) {
      box('#33281e', ox - 3, y, ow + 6, h);
      leaf(ox - 2, ow / 2 + 2, '#8a6d4b');
      leaf(ox + ow / 2, ow / 2 + 2, '#826646');
      for (const py of [y + 5, y + h - 8]) {
        box('#4a4943', ox - 1, py + 2, ow + 2, 1);
        box('#85837a', ox - 1, py, ow + 2, 2);
      }
      box('#a5a294', ox + ow / 2 - 3, y + h / 2 - 2, 6, 5); // kłódka
      box('#3b3833', ox + ow / 2 - 1, y + h / 2, 2, 2);
      return;
    }
    leaf(x, side, '#8a6d4b');
    leaf(ox + ow, side, '#826646');
    for (const py of [y + 4, y + h - 7]) {
      box('#6b6a62', ox - 2, py, 3, 2);
      box('#6b6a62', ox + ow - 1, py, 3, 2);
    }
    // Murowana rama i stopnie: najbliższy jest najjaśniejszy, dalsze giną w ciemności
    box('#77705f', ox, y, ow, h);
    box('#949077', ox, y, ow, 1);
    box('#14110e', ox + 2, y + 2, ow - 4, h - 2);
    const steps = 5;
    for (let i = 1; i < steps; i++) {
      const k = i / (steps - 1);
      const sy = Math.round(y + 2 + i * (h - 2) / steps);
      const sh = Math.round(y + 2 + (i + 1) * (h - 2) / steps) - sy;
      const c = [26 + 98 * k, 24 + 90 * k, 21 + 72 * k].map(Math.round);
      box(`rgb(${c})`, ox + 2, sy, ow - 4, sh);
      box(`rgb(${c.map((v) => Math.round(v * 0.6))})`, ox + 2, sy, ow - 4, 1);
      box(`rgb(${c.map((v) => Math.min(255, Math.round(v * 1.2)))})`, ox + 2, sy + sh - 1, ow - 4, 1);
    }
    box('rgba(0,0,0,0.35)', ox + 2, y + 2, 2, h - 2);
    return;
  }
  // Zejście z poddasza: rama w podłodze i wystające końce drabiny
  box('#33281e', x, y, w, h);
  if (blocked) {
    box('#524030', x + 1, y + 1, w - 2, h - 2);
    for (let py = y + 4; py < y + h - 1; py += 4) box('#3d2f23', x + 1, py, w - 2, 1);
    box('#6e4535', x + 2, y + 2, 4, 2);
    box('#6e4535', x + w - 7, y + h - 4, 5, 2);
    box('#857e72', x + 2, y + Math.floor(h / 2) - 1, w - 4, 2); // sztaba
    box('#3b3833', x + Math.floor(w / 2) - 2, y + Math.floor(h / 2) - 2, 4, 4);
    return;
  }
  box('#8d7354', x - 1, y - 1, w + 2, 1);
  box('#2a221a', x + 1, y + 1, w - 2, h - 2);
  box('#40352a', x + 2, y + 5, w - 4, h - 6); // podłoga pokoju niżej
  for (let py = y + 3; py < y + h - 1; py += 3) box('#96795a', x + 6, py, w - 12, 1);
  for (const px of [x + 5, x + w - 7]) {
    box('#8a7052', px, y - 5, 2, h + 3);
    box('#a98c69', px, y - 5, 1, h + 3);
  }
}
