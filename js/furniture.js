// furniture.js — rysunek mebli i chodników we wnętrzach (pixel art 1:1, rzut 3/4 z góry).
// Każdy mebel ma `finish` (wykończenie: gatunek drewna, kolor emalii) i `style` (kształt, detale).
// Oba losuje interiorPlan.js z seeda domu, więc ten sam dom zawsze wygląda tak samo.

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
const ENAMEL_FINISHES = [
  null,
  [0.84, 0.95, 0.88], // miętowa
  [0.98, 0.93, 0.78], // kremowa, pożółkła
  [0.84, 0.91, 0.97], // błękitna
  [0.90, 0.86, 0.80]  // przybrudzona
];
const BRASS = new Set(['#c9b27a', '#d6bf85']);
export const ENAMEL_KINDS = new Set(['fridge', 'stove', 'sink', 'bathtub', 'bath_sink', 'toilet']);
const tintCache = new Map();

/** Zmienia barwę drewna albo emalii według wykończenia; tkaniny, metal i drobiazgi zostają bez zmian. */
export function tintColor(hex, finish, isEnamel = false) {
  if (!finish || BRASS.has(hex)) return hex;
  const key = hex + finish + isEnamel;
  const cached = tintCache.get(key);
  if (cached) return cached;
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [r, g, b] = rgb;
  const warm = r > g && g > b;
  const wood = warm && r < 150 && r - b > 10 && r - g < 42;
  const enamel = isEnamel && warm && r >= 165 && r - b < 45;
  const mul = wood ? WOOD_FINISHES[finish] : enamel ? ENAMEL_FINISHES[finish] : null;
  const out = mul ? '#' + rgb.map((v, i) => Math.min(235, Math.round(v * mul[i])).toString(16).padStart(2, '0')).join('') : hex;
  tintCache.set(key, out);
  return out;
}

/** Meble, których dany styl ma całkiem inny rysunek niż podstawowy. */
const REPLACED_STYLES = {
  trunk: [0, 1, 2],
  crate: [0, 1, 2],
  covered: [0, 1, 2],
  workbench: [0, 1, 2],
  boiler: [0, 1, 2],
  barrel: [0, 1, 2],
  wall_unit: [1],
  tv_crt: [2],
  coffee_table: [1],
  oilcloth_table: [1, 2],
  chair: [2],
  stove: [2],
  wardrobe: [1],
  bookshelf: [1, 2],
  double_bed: [1],
  child_bed: [1]
};

/** Rysuje odmiany o innym kształcie. */
function drawStyledFurniture(ctx, f, tone, topH, fy) {
  const { x, y, w, h, faceH, kind, style } = f;
  const box = (color, bx, by, bw, bh) => {
    if (bw <= 0 || bh <= 0) return;
    ctx.fillStyle = tone(color);
    ctx.fillRect(bx, by, bw, bh);
  };
  const mid = Math.floor(w / 2);
  switch (kind) {
    case 'wall_unit': {
      // Otwarty regał z kasetami, radiem i dzbanem zamiast witryny
      box('#5c4937', x, y, w, topH);
      box('#735c46', x + 1, y + 1, w - 2, 2);
      box('#33281d', x, fy, w, faceH);
      box('#1f1812', x + 2, fy + 1, w - 4, faceH - 3);
      const things = ['#8a523c', '#c7bfa8', '#55695b', '#b59d6b', '#5c6f73'];
      for (let i = 0, px = x + 3; px < x + w - 7; i++, px += 6) box(things[(i * 2 + (i >> 1)) % 5], px, fy + 2, i % 3 === 1 ? 2 : 4, 3);
      box('#735c46', x, y + h - 2, w, 1);
      box('#2e2b28', x + 5, y + 3, 11, 4); // radio na blacie
      box('#8f897a', x + 7, y + 4, 3, 2);
      box('#a85240', x + w - 9, y + 2, 4, 5); // dzban
      break;
    }
    case 'tv_crt': {
      // Stary telewizor w drewnianej obudowie na nóżkach, z pękniętym ekranem
      box('#5e4632', x, y + 1, w, topH);
      box('#7a5e43', x + 1, y + 2, w - 2, 2);
      box('#4a3626', x, fy, w, faceH - 2);
      box('#1f2824', x + 2, fy, w - 8, faceH - 3);
      box('#6f827a', x + 5, fy, 1, 2);
      box('#6f827a', x + 6, fy + 2, 1, 1);
      box('#c9b27a', x + w - 4, fy + 1, 2, 1);
      box('#c9b27a', x + w - 4, fy + 3, 2, 1);
      box('#2d231a', x + 1, y + h - 2, 2, 2);
      box('#2d231a', x + w - 3, y + h - 2, 2, 2);
      break;
    }
    case 'coffee_table': {
      // Ława ze szklanym blatem i stertą gazet
      box('#3a3f3e', x, y, w, topH);
      box('#66787a', x + 1, y + 1, w - 2, topH - 2);
      box('#8ea2a2', x + 3, y + 2, 5, 1);
      box('#8ea2a2', x + 2, y + 3, 3, 1);
      box('#cfc5ab', x + w - 11, y + 2, 7, 5);
      box('#8a5a42', x + w - 10, y + 3, 7, 4);
      box('#2b2824', x, fy, w, 1);
      box('#2b2824', x + 1, fy + 1, 2, faceH - 1);
      box('#2b2824', x + w - 3, fy + 1, 2, faceH - 1);
      break;
    }
    case 'oilcloth_table': {
      const legs = () => {
        box('#3d3024', x + 2, fy + 2, 2, faceH - 2);
        box('#3d3024', x + w - 4, fy + 2, 2, faceH - 2);
      };
      if (style === 1) {
        // Goły drewniany stół z deską do krojenia i słoikiem
        box('#5f4b37', x, y, w, topH);
        box('#7b644b', x + 1, y + 1, w - 2, topH - 2);
        for (let py = y + 4; py < fy - 1; py += 4) box('#665240', x + 1, py, w - 2, 1);
        box('#a08057', x + 5, y + 4, 8, 5);
        box('#9aa3a6', x + 7, y + 5, 5, 1);
        box('#6f7e7c', x + w - 9, y + 4, 4, 4);
        box('#a85240', x + w - 8, y + 5, 2, 3);
        box('#4a3a2a', x, fy, w, 2);
      } else {
        // Obrus w pasy z frędzlami i pusty wazon
        box('#a39878', x, y, w, topH);
        for (let px = x + 3; px < x + w - 2; px += 6) box('#8a5a42', px, y, 2, topH);
        box('#c4b89b', x + 1, y + 1, w - 2, 1);
        box('#5c6f73', x + mid - 2, y + 4, 4, 5);
        box('#88989a', x + mid - 1, y + 4, 1, 3);
        box('#83795e', x, fy, w, 2);
        for (let px = x + 1; px < x + w; px += 3) box('#a39878', px, fy + 2, 1, 1);
      }
      legs();
      break;
    }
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
    case 'chair': {
      // Przewrócone krzesło
      box('#735f4a', x + 1, y + 3, 5, h - 5);
      box('#4a3c2d', x + 6, y + 2, 2, h - 3);
      box('#382c21', x, y + 3, 2, 1);
      box('#382c21', x, y + h - 3, 2, 1);
      break;
    }
    case 'stove': {
      // Żeliwna koza na drewno z rurą i żarem dawno wygasłym
      box('#24231f', x + 1, y + 1, w - 2, topH);
      box('#3a3934', x + 2, y + 2, w - 4, topH - 3);
      box('#24231f', x + 3, y + 4, 5, 4);
      box('#4c4a43', x + 4, y + 5, 3, 2);
      box('#4c4a43', x + w - 7, y, 4, 5); // rura
      box('#6b685f', x + w - 7, y, 1, 5);
      box('#2e2d29', x + 1, fy, w - 2, faceH - 1);
      box('#14120f', x + 4, fy + 1, w - 8, faceH - 3);
      box('#6b685f', x + 4, fy + 1, w - 8, 1);
      box('#1b1a17', x + 1, y + h - 1, 2, 1);
      box('#1b1a17', x + w - 3, y + h - 1, 2, 1);
      break;
    }
    case 'wardrobe': {
      // Szafa z lustrem na drzwiach i walizką na wierzchu
      box('#4c3d2f', x, y, w, topH);
      box('#614e3d', x + 1, y + 1, w - 2, 1);
      box('#7a4f3a', x + 4, y + 3, 13, 5);
      box('#94644b', x + 5, y + 3, 11, 1);
      box('#c9b27a', x + 10, y + 7, 2, 1);
      box('#382c21', x, fy, w, faceH);
      box('#4a3b2d', x + 2, fy + 1, mid - 3, faceH - 3);
      box('#7f9391', x + mid + 2, fy + 1, w - mid - 5, faceH - 3);
      box('#b9cac6', x + mid + 3, fy + 1, 3, 1);
      box('#241c15', x + mid, fy, 1, faceH);
      box('#241c15', x, y + h - 2, w, 2);
      break;
    }
    case 'bookshelf': {
      box('#4d3d2f', x, y, w, topH);
      box('#614e3d', x + 1, y + 1, w - 2, 2);
      box('#362b21', x, fy, w, faceH);
      box('#1b150f', x + 2, fy + 1, w - 4, faceH - 2);
      if (style === 1) {
        // Słoiki i puszki
        for (let px = x + 3, i = 0; px < x + w - 4; px += 4, i++) {
          box(['#7c8a74', '#a39173', '#8a5a42'][i % 3], px, fy + 2, 3, 3);
          box('#c2bcab', px, fy + 1, 3, 1);
        }
        box('#a39173', x + 4, y + 4, 4, 3);
      } else {
        // Prawie pusty regał, książki zsunięte na jedną stronę
        box('#8a5a42', x + 3, fy + 1, 2, 4);
        box('#5c6f73', x + 5, fy + 1, 2, 4);
        box('#c9bfa4', x + 7, fy + 3, 5, 2);
        box('#c9bfa4', x + w - 8, y + 4, 5, 3);
      }
      break;
    }
    case 'double_bed':
    case 'child_bed': {
      // Metalowa rama z prętami i goły materac w paski z kocem w nogach
      box('#4a4a46', x, y, w, h);
      for (let px = x + 2; px < x + w - 1; px += 4) box('#8b8a7e', px, y + 1, 1, 3);
      box('#8b8a7e', x + 1, y, w - 2, 1);
      box('#b5ab91', x + 2, y + 5, w - 4, topH - 6);
      for (let px = x + 5; px < x + w - 3; px += 5) box('#8f8a7c', px, y + 5, 1, topH - 6);
      box('#d6ceb8', x + 4, y + 6, kind === 'double_bed' ? mid - 3 : w - 8, 6);
      box('#5b6c70', x + 2, fy - 8, w - 4, 7);
      box('#6f8286', x + 3, fy - 7, w - 8, 2);
      box('#a39173', x + 2, fy - 4, w - 4, 1);
      box('#6b6a63', x, fy, w, 2);
      box('#33332f', x, fy + 2, w, faceH - 3);
      break;
    }
  }
}

/** Drobne różnice na meblach o podstawowym kształcie. */
function drawStyleDetails(ctx, f, tone, topH, fy) {
  const { x, y, w, h, faceH, kind } = f;
  const style = f.style || 0;
  const box = (color, bx, by, bw, bh) => {
    ctx.fillStyle = tone(color);
    ctx.fillRect(bx, by, bw, bh);
  };
  if (!style) return;
  if (kind === 'armchair') {
    // Inne obicie; w drugiej wersji rozpruta poducha
    const [seat, hi, back] = style === 1 ? ['#5c6b58', '#728268', '#4c5a49'] : ['#6a4a40', '#825d50', '#573b33'];
    box(back, x + 3, y, w - 6, 4);
    box(seat, x + 3, y + 4, w - 6, topH - 4);
    box(hi, x + 4, y + 5, w - 8, 1);
    if (style === 2) box('#cfc5ab', x + 6, y + 7, 3, 1);
  } else if (kind === 'sofa' && style === 2) {
    // Dziura z wystającą gąbką i sprężyna
    box('#c4b48c', x + 9, y + 7, 4, 2);
    box('#1f1a14', x + 10, y + 8, 2, 1);
  } else if (kind === 'fridge') {
    if (style === 1) {
      box('#7a5e43', x + 2, y + 2, 7, 4); // chlebak na lodówce
      box('#94754f', x + 3, y + 2, 5, 1);
    } else {
      box('#8a5a42', x + 1, fy + 5, 3, 2); // rdza od dołu
      box('#8a5a42', x + w - 5, y + h - 2, 4, 1);
    }
  } else if (kind === 'stove' && style === 1) {
    box('#3b3a35', x + 9, y + 1, 7, 5); // patelnia
    box('#24221f', x + 10, y + 2, 5, 3);
    box('#24221f', x + 8, y + 5, 2, 3);
  } else if (kind === 'dresser') {
    if (style === 1) {
      box('#382c21', x + Math.floor(w / 2) - 5, y, 10, 5); // lustro na komodzie
      box('#8ba09e', x + Math.floor(w / 2) - 4, y + 1, 8, 3);
      box('#c8d8d0', x + Math.floor(w / 2) - 3, y + 1, 2, 1);
    } else {
      box('#cfc5ab', x + 2, y + 1, w - 4, 5); // serweta i ramka ze zdjęciem
      box('#4a3626', x + 5, y + 1, 5, 4);
      box('#a39173', x + 6, y + 2, 3, 2);
    }
  } else if (kind === 'cupboard') {
    if (style === 1) {
      box('#6e7678', x + 4, y + 2, 5, 4); // garnek i słoje
      box('#9aa3a6', x + 5, y + 2, 3, 1);
      box('#a39173', x + w - 8, y + 2, 3, 4);
    } else {
      box('#dcd6c4', x + 4, y + 2, 5, 3); // stos talerzy, jedne drzwi z siatką
      box('#b5af9d', x + 5, y + 3, 3, 1);
      box('#7d7a6c', x + Math.floor(w / 2) + 3, fy + 4, w - Math.floor(w / 2) - 5, faceH - 5);
    }
  } else if (kind === 'desk') {
    box('#7f6b50', x + 3, y + 1, 10, topH - 2);
    if (style === 1) {
      box('#2b2c2b', x + 4, y + 2, 9, 5); // maszyna do pisania
      box('#cfc5ab', x + 6, y + 1, 5, 2);
      box('#6b6a63', x + 5, y + 5, 7, 1);
    } else {
      box('#55695b', x + 4, y + 3, 6, 4); // stos zeszytów
      box('#8a5a42', x + 5, y + 2, 6, 3);
    }
  } else if (kind === 'nightstand') {
    box('#705b46', x + 2, y + 1, 7, topH - 3);
    if (style === 1) {
      box('#8a5a42', x + 3, y + 2, 4, 3); // budzik i książka
      box('#dcd6c4', x + 8, y + 2, 3, 3);
    } else {
      box('#cfc5ab', x + 4, y + 3, 2, 3); // świeca w spodku
      box('#6b6a63', x + 3, y + 5, 4, 1);
    }
  } else if (kind === 'toy_chest') {
    if (style === 1) {
      box('#55695b', x + 3, y + 1, w - 6, topH - 2); // zielona skrzynia z napisem
      box('#a39878', x + 6, y + 3, w - 12, 1);
    } else {
      box('#c9bfa4', x + 5, y + 1, 5, 4); // pluszak na wieku
      box('#8a5a42', x + 6, y + 2, 1, 1);
      box('#8a5a42', x + 8, y + 2, 1, 1);
    }
  } else if (kind === 'bathtub') {
    if (style === 1) box('#7d6a4c', x + 4, y + Math.floor(h * 0.45), w - 8, 3); // osad i zacieki
    else {
      box('#8a5a42', x + 2, y + h - faceH - 8, w - 4, 3); // deska z ręcznikiem
      box('#5c6f73', x + 4, y + h - faceH - 9, 5, 5);
    }
  } else if (kind === 'toilet' && style === 2) {
    box('#8a5a42', x + 2, y + 4, w - 4, 1); // drewniana deska
    box('#8a5a42', x + 2, y + 8, w - 4, 1);
  } else if (kind === 'towel_shelf' && style === 1) {
    box('#8a5a42', x + 2, y + 1, w - 4, 3);
    box('#6f7e7c', x + 3, y + 5, 2, 3);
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

/**
 * Stan mebla po przeszukaniu (W2.4): bryła przygasa, a szuflady, drzwi i wieka zostają otwarte i puste.
 * Elementy wystają przed front mebla, żeby różnicę było widać z całego pokoju.
 */
function drawSearchedFurnitureMark(ctx, kind, x, y, w, h, fy, faceH) {
  const inside = '#2b2219'; // ciemny brąz zamiast czerni: czarne plamy raziły
  const bottom = y + h;
  ctx.fillStyle = 'rgba(16,14,11,0.30)';
  ctx.fillRect(x, y, w, h);

  // Wysunięta pusta szuflada
  const drawer = (dx, dw, out) => {
    ctx.fillStyle = '#5e4b36';
    ctx.fillRect(dx, bottom - 2, dw, out + 2);
    ctx.fillStyle = inside;
    ctx.fillRect(dx + 1, bottom - 2, dw - 2, out);
    ctx.fillStyle = '#a08057';
    ctx.fillRect(dx, bottom + out, dw, 2);
    ctx.fillStyle = '#d6bf85';
    ctx.fillRect(dx + Math.floor(dw / 2) - 1, bottom + out, 2, 1);
  };
  // Pusta wnęka z drzwiami otwartymi na boki
  const doors = (leaf, leafShade) => {
    ctx.fillStyle = inside;
    ctx.fillRect(x + 2, fy + 1, w - 4, faceH - 1);
    ctx.fillStyle = leaf;
    ctx.fillRect(x - 1, fy + 1, 2, faceH + 3);
    ctx.fillRect(x + w - 1, fy + 1, 2, faceH + 3);
    ctx.fillStyle = leafShade;
    ctx.fillRect(x + 1, fy + 1, 1, faceH + 2);
    ctx.fillRect(x + w - 2, fy + 1, 1, faceH + 2);
  };

  switch (kind) {
    case 'wall_unit':
    case 'cupboard':
    case 'dresser':
      drawer(x + 2, Math.floor(w * 0.42), 4);
      drawer(x + w - 2 - Math.floor(w * 0.34), Math.floor(w * 0.34), 2);
      break;
    case 'nightstand':
      drawer(x + 1, w - 2, 3);
      break;
    case 'desk':
      drawer(x + w - 10, 10, 4);
      break;
    case 'wardrobe':
    case 'sink':
      doors('#7a6147', '#2b2118');
      break;
    case 'fridge':
      doors('#d8d2bf', '#6e6a5f');
      break;
    case 'stove':
      // Opuszczone drzwiczki piekarnika
      ctx.fillStyle = inside;
      ctx.fillRect(x + 2, fy + 2, w - 4, faceH - 2);
      ctx.fillStyle = '#857d6b';
      ctx.fillRect(x + 2, bottom, w - 4, 4);
      ctx.fillStyle = '#c9bda2';
      ctx.fillRect(x + 2, bottom + 3, w - 4, 1);
      break;
    case 'trunk':
    case 'toy_chest':
      // Wieko odchylone do tyłu, skrzynia pusta
      ctx.fillStyle = inside;
      ctx.fillRect(x + 2, y + 1, w - 4, h - faceH - 1);
      ctx.fillStyle = '#9c684d';
      ctx.fillRect(x, y - 3, w, 3);
      ctx.fillStyle = '#6e4733';
      ctx.fillRect(x, y - 1, w, 1);
      break;
    case 'sofa':
      // Poducha zdjęta z siedziska i rzucona na podłogę
      ctx.fillStyle = inside;
      ctx.fillRect(x + 5, y + 5, 9, h - faceH - 6);
      ctx.fillStyle = '#787d5d';
      ctx.fillRect(x + 4, bottom + 1, 9, 5);
      ctx.fillStyle = '#8a906c';
      ctx.fillRect(x + 5, bottom + 1, 7, 2);
      break;
    case 'double_bed':
    case 'child_bed':
      // Ściągnięta narzuta: odsłonięty materac i zwinięty koc w nogach łóżka
      ctx.fillStyle = '#b8ae95';
      ctx.fillRect(x + 2, y + 12, w - 4, h - faceH - 16);
      ctx.fillStyle = '#8f866f';
      ctx.fillRect(x + 4, y + 15, w - 9, 1);
      ctx.fillStyle = '#4f543f';
      ctx.fillRect(x + 1, fy - 5, w - 2, 5);
      ctx.fillStyle = '#7f8565';
      ctx.fillRect(x + 2, fy - 5, w - 6, 2);
      break;
    default:
      ctx.fillStyle = inside;
      ctx.fillRect(x + 2, fy + 1, Math.max(4, w - 4), Math.max(2, faceH - 2));
  }
}

/**
 * Rysuje pojedynczy mebel w rzucie 3/4 (~60°) w bogatym pixel arcie 1:1 lat 90.:
 * 3-tonowe cieniowanie, słoje drewna, witryny, cerata w kratkę, narzucony koc, detale i stan przeszukania.
 */
export function drawFurnitureItem(ctx, f, floor, isHighlighted) {
  const { x, y, w, h, faceH, kind } = f;
  const topH = Math.max(4, h - faceH);
  const fy = y + topH;
  const theme = floor ? floor.theme : null;
  const style = f.style || 0;
  const tone = (hex) => tintColor(hex, f.finish || 0, ENAMEL_KINDS.has(kind));

  const isShop = isShopFurniture(kind);
  // Spójny cień rzucany w lewo-dół
  ctx.fillStyle = FURNITURE_SHADOW;
  if (!isShop) ctx.fillRect(x - 2, y + 2, w + 1, h - 1);

  switch (isShop ? 'shop' : REPLACED_STYLES[kind]?.includes(style) ? 'styled' : kind) {
    case 'shop':
      drawShopFurniture(ctx, f);
      break;
    case 'styled':
      drawStyledFurniture(ctx, f, tone, topH, fy);
      break;
    case 'wall_unit': {
      // Meblościanka z lat 90.: 3-tonowe drewno ze słojami, przeszklona witryna z talerzykami/książkami, mosiężne uchwyty
      ctx.fillStyle = tone('#5c4937');
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = tone('#735c46');
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = tone('#4f3e2e');
      ctx.fillRect(x + 2, y + 4, w - 4, 1);
      // Front 3D
      ctx.fillStyle = tone('#423325');
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = tone('#292017');
      ctx.fillRect(x, y + h - 1, w, 1);
      // 4 segmenty
      const segW = Math.floor(w / 4);
      for (let s = 1; s < 4; s++) {
        ctx.fillStyle = tone('#261d15');
        ctx.fillRect(x + s * segW, y, 1, h);
      }
      // Segment 0 i 3: szuflady/szafki z ramką i mosiężnymi uchwytami
      for (const sIdx of [0, 3]) {
        const sx = x + sIdx * segW + 1;
        const sw = sIdx === 3 ? (w - 3 * segW - 2) : (segW - 2);
        ctx.fillStyle = tone('#524030');
        ctx.fillRect(sx, fy + 1, sw, faceH - 2);
        ctx.fillStyle = tone('#2e241a');
        ctx.fillRect(sx, fy + 3, sw, 1);
        ctx.fillStyle = tone('#c9b27a');
        ctx.fillRect(sx + Math.floor(sw / 2) - 1, fy + 1, 3, 1);
        ctx.fillRect(sx + Math.floor(sw / 2) - 1, fy + 5, 3, 1);
      }
      // Segment 1 i 2: przeszklona witryna z połyskiem i drobniutkimi talerzykami / książkami
      for (let s = 1; s <= 2; s++) {
        const sx = x + s * segW + 2;
        const sw = segW - 3;
        ctx.fillStyle = tone('#6f7e7c');
        ctx.fillRect(sx, fy + 1, sw, faceH - 2);
        // Drobniutkie talerzyki (seg 1) lub kolorowe książki (seg 2) w witrynie
        if (s === 1) {
          ctx.fillStyle = tone('#c7bfa8');
          ctx.fillRect(sx + 1, fy + 2, 2, 2);
          ctx.fillRect(sx + 4, fy + 2, 2, 2);
          ctx.fillStyle = tone('#9aa8a4');
          ctx.fillRect(sx + 7, fy + 2, 2, 2);
        } else {
          ctx.fillStyle = tone('#8a523c');
          ctx.fillRect(sx + 1, fy + 2, 2, 3);
          ctx.fillStyle = tone('#55695b');
          ctx.fillRect(sx + 3, fy + 2, 2, 3);
          ctx.fillStyle = tone('#b59d6b');
          ctx.fillRect(sx + 6, fy + 2, 2, 3);
        }
        // Półka + ukośny blik szyby
        ctx.fillStyle = tone('#3b2e22');
        ctx.fillRect(sx, fy + 4, sw, 1);
        ctx.fillStyle = 'rgba(210,224,218,0.45)';
        ctx.fillRect(sx + 1, fy + 1, 3, 1);
        ctx.fillRect(sx + 2, fy + 2, 2, 1);
      }
      break;
    }
    case 'tv_crt': {
      // Szafka RTV z magnetowidem + obudowa TV CRT z ciemnozielonkawym wypukłym ekranem i czerwoną diodą
      ctx.fillStyle = tone('#47382a');
      ctx.fillRect(x, y + 3, w, h - 3);
      ctx.fillStyle = tone('#33281e');
      ctx.fillRect(x, fy + 3, w, faceH - 3);
      // Magnetowid na dolnej półce (z zielonym punktem zegara)
      ctx.fillStyle = tone('#232220');
      ctx.fillRect(x + 2, fy + faceH - 3, w - 4, 2);
      ctx.fillStyle = tone('#5fa36c');
      ctx.fillRect(x + w - 5, fy + faceH - 2, 2, 1);
      // Obudowa CRT
      ctx.fillStyle = tone('#b8ac8d');
      ctx.fillRect(x + 1, y, w - 2, topH);
      ctx.fillStyle = tone('#cfc4a5');
      ctx.fillRect(x + 2, y + 1, w - 4, 2);
      ctx.fillStyle = tone('#94896e');
      ctx.fillRect(x + 1, fy, w - 2, faceH - 2);
      // Wypukły ciemnozielonkawy ekran CRT
      ctx.fillStyle = tone('#1f2824');
      ctx.fillRect(x + 3, fy + 1, w - 9, faceH - 4);
      ctx.fillStyle = tone('#2d3b35');
      ctx.fillRect(x + 4, fy + 1, w - 11, faceH - 5);
      ctx.fillStyle = tone('#4f635a');
      ctx.fillRect(x + 4, fy + 1, 3, 1);
      ctx.fillRect(x + 4, fy + 2, 2, 1);
      // Panel + czerwona dioda standby
      ctx.fillStyle = tone('#36322c');
      ctx.fillRect(x + w - 5, fy + 1, 3, faceH - 4);
      ctx.fillStyle = tone('#c44234');
      ctx.fillRect(x + w - 4, fy + faceH - 4, 1, 1);
      // Antenka V na górze
      ctx.fillStyle = tone('#2b2824');
      ctx.fillRect(x + Math.floor(w / 2) - 2, y + 2, 4, 1);
      ctx.fillRect(x + Math.floor(w / 2) - 3, y + 1, 1, 1);
      ctx.fillRect(x + Math.floor(w / 2) + 2, y + 1, 1, 1);
      break;
    }
    case 'sofa': {
      // Sofa: zaokrąglone pikselowe podłokietniki, 3 poduchy z cieniowaniem fałd, narzucony koc w innym odcieniu
      const sp = (theme && theme.sofa) || {
        base: '#494c37', back: '#5d6146', backHi: '#727757', cushion: '#787d5d', cushionHi: '#8a906c',
        cushionShade: '#62664b', front: '#555940', plinth: '#3c3f2d', arm: '#64694c', armFront: '#4c5039',
        throwMain: '#8c5a40', throwHi: '#a46d50', throwShade: '#6b432f'
      };
      // Główna bryła (zaokrąglone rogi podłokietników)
      ctx.fillStyle = sp.base;
      ctx.fillRect(x + 1, y, w - 2, h);
      ctx.fillRect(x, y + 1, w, h - 2);
      // Oparcie 3-tonowe
      ctx.fillStyle = sp.back;
      ctx.fillRect(x + 3, y, w - 6, 4);
      ctx.fillStyle = sp.backHi;
      ctx.fillRect(x + 4, y + 1, w - 8, 1);
      // 3 wyraźne poduchy siedziska z cieniami szwów i fałd
      const innerW = w - 8;
      const cushionW = Math.floor(innerW / 3);
      for (let i = 0; i < 3; i++) {
        const cx = x + 4 + i * cushionW;
        const cw = i === 2 ? (innerW - 2 * cushionW) : cushionW;
        ctx.fillStyle = sp.cushion;
        ctx.fillRect(cx, y + 4, cw - 1, topH - 4);
        ctx.fillStyle = sp.cushionHi;
        ctx.fillRect(cx + 1, y + 5, cw - 3, 2);
        ctx.fillStyle = sp.cushionShade;
        ctx.fillRect(cx + 1, fy - 1, cw - 3, 1);
      }
      // Narzucony koc przewieszony przez prawą część oparcia i siedziska
      const tx = x + w - 13;
      ctx.fillStyle = sp.throwMain;
      ctx.fillRect(tx, y + 1, 7, topH);
      ctx.fillStyle = sp.throwHi;
      ctx.fillRect(tx + 1, y + 2, 2, topH - 2);
      ctx.fillRect(tx + 4, y + 3, 2, topH - 4);
      ctx.fillStyle = sp.throwShade;
      ctx.fillRect(tx, fy, 7, 2);
      // Front i cokół
      ctx.fillStyle = sp.front;
      ctx.fillRect(x + 4, fy, w - 8, faceH - 2);
      ctx.fillStyle = sp.plinth;
      ctx.fillRect(x + 1, fy + faceH - 2, w - 2, 2);
      // Zaokrąglone podłokietniki
      ctx.fillStyle = sp.arm;
      ctx.fillRect(x, y + 1, 4, h - 4);
      ctx.fillRect(x + w - 4, y + 1, 4, h - 4);
      ctx.fillStyle = sp.backHi;
      ctx.fillRect(x + 1, y + 2, 2, topH - 3);
      ctx.fillRect(x + w - 3, y + 2, 2, topH - 3);
      ctx.fillStyle = sp.armFront;
      ctx.fillRect(x, fy, 4, faceH - 2);
      ctx.fillRect(x + w - 4, fy, 4, faceH - 2);
      // Nóżki drewniane
      ctx.fillStyle = tone('#2d231a');
      ctx.fillRect(x + 2, y + h - 1, 2, 1);
      ctx.fillRect(x + w - 4, y + h - 1, 2, 1);
      break;
    }
    case 'armchair': {
      // Fotel z zaokrąglonymi podłokietnikami, 3-tonową poduchą i małym jaśkiem
      ctx.fillStyle = tone('#524636');
      ctx.fillRect(x + 1, y, w - 2, h);
      ctx.fillRect(x, y + 1, w, h - 2);
      ctx.fillStyle = tone('#6b5c46');
      ctx.fillRect(x + 3, y, w - 6, 4);
      ctx.fillStyle = tone('#7f6e54');
      ctx.fillRect(x + 4, y + 1, w - 8, 1);
      // Poduszka siedziska
      ctx.fillStyle = tone('#7d6c54');
      ctx.fillRect(x + 3, y + 4, w - 6, topH - 4);
      ctx.fillStyle = tone('#917e63');
      ctx.fillRect(x + 4, y + 5, w - 8, 2);
      // Mała poduszka dekoracyjna
      ctx.fillStyle = tone('#8a5a42');
      ctx.fillRect(x + 4, y + 4, 4, 3);
      // Front i podłokietniki
      ctx.fillStyle = tone('#594c3a');
      ctx.fillRect(x + 3, fy, w - 6, faceH - 1);
      ctx.fillStyle = tone('#3d3326');
      ctx.fillRect(x + 1, fy + faceH - 2, w - 2, 2);
      ctx.fillStyle = tone('#665843');
      ctx.fillRect(x, y + 1, 3, h - 3);
      ctx.fillRect(x + w - 3, y + 1, 3, h - 3);
      break;
    }
    case 'coffee_table': {
      // Ława ze słojami drewna, dolną półką, gazetą, kubkiem i widocznymi nogami
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x + 2, fy + 2, w - 4, faceH - 1);
      ctx.fillStyle = tone('#5e4e3a');
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = tone('#78644b');
      ctx.fillRect(x + 1, y + 1, w - 2, topH - 2);
      ctx.fillStyle = tone('#6b5842');
      ctx.fillRect(x + 2, y + 4, w - 4, 1);
      // Listwa i 2 przednie nogi
      ctx.fillStyle = tone('#473a2b');
      ctx.fillRect(x, fy, w, 2);
      ctx.fillStyle = tone('#362b20');
      ctx.fillRect(x + 1, fy + 2, 2, faceH - 2);
      ctx.fillRect(x + w - 3, fy + 2, 2, faceH - 2);
      // Gazeta + kubek
      ctx.fillStyle = tone('#cfc5ab');
      ctx.fillRect(x + 3, y + 2, 7, 5);
      ctx.fillStyle = tone('#7a7364');
      ctx.fillRect(x + 4, y + 3, 5, 1);
      ctx.fillRect(x + 4, y + 5, 4, 1);
      ctx.fillStyle = tone('#8c553e');
      ctx.fillRect(x + w - 7, y + 3, 3, 3);
      ctx.fillStyle = tone('#c4b89b');
      ctx.fillRect(x + w - 6, y + 3, 1, 1);
      break;
    }
    case 'fridge': {
      // Lodówka z zaokrągloną górą, ciemną uszczelką, uchwytami i kolorowym magnesem
      ctx.fillStyle = tone('#d8d2bf');
      ctx.fillRect(x + 1, y, w - 2, topH);
      ctx.fillRect(x, y + 1, w, topH - 1);
      ctx.fillStyle = tone('#ede8d8');
      ctx.fillRect(x + 2, y + 1, w - 4, 2);
      // Front drzwi
      ctx.fillStyle = tone('#c2bcab');
      ctx.fillRect(x, fy, w, faceH);
      // Ciemna uszczelka krawędziowa i podział zamrażalnika
      ctx.fillStyle = tone('#6e6a5f');
      ctx.fillRect(x, fy, w, 1);
      ctx.fillRect(x, fy + 3, w, 1);
      ctx.fillStyle = tone('#8f897a');
      ctx.fillRect(x, y + h - 1, w, 1);
      // Uchwyty metalowe
      ctx.fillStyle = tone('#57534a');
      ctx.fillRect(x + w - 3, fy + 1, 1, 2);
      ctx.fillRect(x + w - 3, fy + 4, 1, 3);
      // Mały magnes / karteczka na drzwiach
      ctx.fillStyle = tone('#a85240');
      ctx.fillRect(x + 3, fy + 4, 2, 2);
      ctx.fillStyle = tone('#dfd8c3');
      ctx.fillRect(x + 6, fy + 4, 2, 2);
      break;
    }
    case 'stove': {
      // Kuchenka: 4 palniki, garnek z pokrywką + czajnik, pokrętła, szyba piekarnika z uchwytem
      ctx.fillStyle = tone('#aba28e');
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = tone('#c2b9a5');
      ctx.fillRect(x + 1, y + 1, w - 2, 1);
      // 4 palniki
      ctx.fillStyle = tone('#292622');
      ctx.fillRect(x + 2, y + 2, 4, 3);
      ctx.fillRect(x + 11, y + 2, 4, 3);
      ctx.fillRect(x + 2, y + 6, 4, 3);
      ctx.fillRect(x + 11, y + 6, 4, 3);
      // Garnek na lewym górnym palniku
      ctx.fillStyle = tone('#6e7678');
      ctx.fillRect(x + 2, y + 1, 5, 4);
      ctx.fillStyle = tone('#9aa3a6');
      ctx.fillRect(x + 3, y + 1, 3, 2);
      ctx.fillStyle = tone('#2b2824');
      ctx.fillRect(x + 4, y + 2, 1, 1);
      // Czajnik (rdzawy emaliowany) na prawym dolnym palniku
      ctx.fillStyle = tone('#8f4d3b');
      ctx.fillRect(x + 11, y + 5, 4, 4);
      ctx.fillStyle = tone('#b0644f');
      ctx.fillRect(x + 12, y + 5, 2, 2);
      // Przednia ścianka piekarnika
      ctx.fillStyle = tone('#857d6b');
      ctx.fillRect(x, fy, w, faceH);
      // Pokrętła
      ctx.fillStyle = tone('#2e2b26');
      for (let kx = 3; kx <= 13; kx += 3) ctx.fillRect(x + kx, fy + 1, 2, 1);
      // Szyba piekarnika + uchwyt
      ctx.fillStyle = tone('#c9bda2');
      ctx.fillRect(x + 3, fy + 2, w - 6, 1);
      ctx.fillStyle = tone('#24221f');
      ctx.fillRect(x + 3, fy + 3, w - 6, faceH - 4);
      ctx.fillStyle = tone('#48504e');
      ctx.fillRect(x + 4, fy + 3, 4, 1);
      break;
    }
    case 'sink': {
      // Zlew: stalowa komora z głębią, ociekacz z rowkami, chromowany kran i szafka
      ctx.fillStyle = tone('#b7ab8b');
      ctx.fillRect(x, y, w, topH);
      // Ociekacz po lewej
      ctx.fillStyle = tone('#939b9c');
      ctx.fillRect(x + 1, y + 1, 6, topH - 2);
      ctx.fillStyle = tone('#737b7c');
      ctx.fillRect(x + 2, y + 2, 4, 1);
      ctx.fillRect(x + 2, y + 4, 4, 1);
      ctx.fillRect(x + 2, y + 6, 4, 1);
      // Stalowa komora po prawej
      ctx.fillStyle = tone('#687173');
      ctx.fillRect(x + 8, y + 2, w - 10, topH - 3);
      ctx.fillStyle = tone('#4d5557');
      ctx.fillRect(x + 9, y + 2, w - 12, 2);
      ctx.fillStyle = tone('#2b3031');
      ctx.fillRect(x + 12, y + 5, 2, 1); // odpływ
      // Chromowany kran
      ctx.fillStyle = tone('#c2cccd');
      ctx.fillRect(x + 11, y + 1, 2, 3);
      // Szafka pod zlewem
      ctx.fillStyle = tone('#5a4938');
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = tone('#3b2f23');
      ctx.fillRect(x + Math.floor(w / 2), fy, 1, faceH);
      ctx.fillStyle = tone('#c9b27a');
      ctx.fillRect(x + Math.floor(w / 2) - 3, fy + 2, 1, 2);
      ctx.fillRect(x + Math.floor(w / 2) + 2, fy + 2, 1, 2);
      break;
    }
    case 'cupboard': {
      // Kredens kuchenny: blat ze słojami, 2 szuflady, 2 drzwiczki z mosiężnymi uchwytami
      ctx.fillStyle = tone('#6b5942');
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = tone('#806b50');
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = tone('#594a36');
      ctx.fillRect(x + 2, y + 4, w - 4, 1);
      ctx.fillStyle = tone('#4d3e2d');
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = tone('#33281d');
      ctx.fillRect(x, fy + 3, w, 1);
      ctx.fillRect(x + Math.floor(w / 2), fy, 1, faceH);
      ctx.fillStyle = tone('#c9b27a');
      ctx.fillRect(x + 5, fy + 1, 3, 1);
      ctx.fillRect(x + w - 8, fy + 1, 3, 1);
      ctx.fillRect(x + Math.floor(w / 2) - 3, fy + 4, 1, 2);
      ctx.fillRect(x + Math.floor(w / 2) + 2, fy + 4, 1, 2);
      break;
    }
    case 'oilcloth_table': {
      // Stół kuchenny z ceratą w drobną kratkę, falującym brzegiem, wyraźnymi nogami i talerzykiem
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x + 2, fy + 2, w - 4, faceH - 2);
      // Blat z ceratą w drobną kratkę 3×3
      ctx.fillStyle = tone('#85917a');
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = tone('#6e7a65');
      for (let tx = x + 3; tx < x + w; tx += 4) ctx.fillRect(tx, y, 1, topH);
      for (let ty = y + 3; ty < y + topH; ty += 4) ctx.fillRect(x, ty, w, 1);
      ctx.fillStyle = tone('#9ca890');
      for (let ty = y + 1; ty < y + topH - 1; ty += 4) {
        for (let tx = x + 1; tx < x + w - 1; tx += 4) {
          ctx.fillRect(tx, ty, 1, 1);
        }
      }
      // Talerzyk i kubek na stole
      ctx.fillStyle = tone('#dcd6c4');
      ctx.fillRect(x + 6, y + 4, 5, 4);
      ctx.fillStyle = tone('#b5af9d');
      ctx.fillRect(x + 7, y + 5, 3, 2);
      ctx.fillStyle = tone('#8a5a42');
      ctx.fillRect(x + w - 9, y + 6, 3, 3);
      // Zwisający brzeg ceraty + drewniana oskrzynia
      ctx.fillStyle = tone('#66735e');
      ctx.fillRect(x, fy, w, 2);
      ctx.fillStyle = tone('#5a4938');
      ctx.fillRect(x + 1, fy + 2, w - 2, 1);
      // 4 drewniane nogi
      ctx.fillStyle = tone('#3d3024');
      ctx.fillRect(x + 2, fy + 2, 2, faceH - 2);
      ctx.fillRect(x + w - 4, fy + 2, 2, faceH - 2);
      ctx.fillStyle = tone('#2b2219');
      ctx.fillRect(x + 5, fy + 3, 2, faceH - 3);
      ctx.fillRect(x + w - 7, fy + 3, 2, faceH - 3);
      break;
    }
    case 'chair': {
      ctx.fillStyle = tone('#4a3c2d');
      ctx.fillRect(x, y, w, 2);
      ctx.fillStyle = tone('#735f4a');
      ctx.fillRect(x + 1, y + 2, w - 2, topH - 2);
      ctx.fillStyle = tone('#524334');
      ctx.fillRect(x, fy, w, 2);
      ctx.fillStyle = tone('#382c21');
      ctx.fillRect(x + 1, fy + 2, 2, faceH - 2);
      ctx.fillRect(x + w - 3, fy + 2, 2, faceH - 2);
      break;
    }
    case 'bathtub': {
      // Wanna z zaokrąglonym wnętrzem, 3-tonowym połyskiem emalii, odpływem i chromowanym kranem
      ctx.fillStyle = tone('#e0dac7');
      ctx.fillRect(x + 1, y, w - 2, h - faceH + 2);
      ctx.fillRect(x, y + 1, w, h - faceH);
      ctx.fillStyle = tone('#b8b29f');
      ctx.fillRect(x, y + h - faceH, w, faceH);
      ctx.fillStyle = tone('#918b7b');
      ctx.fillRect(x, y + h - 1, w, 1);
      // Zaokrąglone wnętrze wanny
      const inH = h - faceH - 4;
      ctx.fillStyle = tone('#8b9da0');
      ctx.fillRect(x + 3, y + 3, w - 6, inH);
      ctx.fillRect(x + 2, y + 4, w - 4, inH - 2);
      // Cień i połysk emalii
      ctx.fillStyle = tone('#76878a');
      ctx.fillRect(x + 3, y + 3, w - 6, 3);
      ctx.fillStyle = tone('#b2c4c7');
      ctx.fillRect(x + 4, y + 7, w - 8, 5);
      ctx.fillStyle = tone('#d4e2e3');
      ctx.fillRect(x + 5, y + 8, 2, 3);
      // Odpływ i chromowany kran z kurkami
      ctx.fillStyle = tone('#3c4547');
      ctx.fillRect(x + Math.floor(w / 2), y + inH, 1, 1);
      ctx.fillStyle = tone('#c2cccd');
      ctx.fillRect(x + Math.floor(w / 2) - 1, y + 1, 3, 3);
      ctx.fillStyle = tone('#7a8688');
      ctx.fillRect(x + Math.floor(w / 2) - 3, y + 1, 1, 1);
      ctx.fillRect(x + Math.floor(w / 2) + 3, y + 1, 1, 1);
      break;
    }
    case 'bath_sink': {
      // Umywalka z niecką, kranem, mydelniczką z mydłem i postumentem
      ctx.fillStyle = tone('#dcd4bd');
      ctx.fillRect(x + 1, y, w - 2, topH);
      ctx.fillRect(x, y + 1, w, topH - 1);
      ctx.fillStyle = tone('#738285');
      ctx.fillRect(x + 3, y + 2, w - 6, topH - 3);
      ctx.fillStyle = tone('#9aaab0');
      ctx.fillRect(x + 4, y + 3, 3, 1);
      // Kran + różowo-beżowe mydło na rogu
      ctx.fillStyle = tone('#c2cccd');
      ctx.fillRect(x + Math.floor(w / 2) - 1, y + 1, 2, 2);
      ctx.fillStyle = tone('#c29b8a');
      ctx.fillRect(x + w - 4, y + 1, 2, 2);
      // Postument
      ctx.fillStyle = tone('#ada58e');
      ctx.fillRect(x + 1, fy, w - 2, 2);
      ctx.fillStyle = tone('#948d79');
      ctx.fillRect(x + 4, fy + 2, w - 8, faceH - 2);
      break;
    }
    case 'toilet': {
      // Toaleta ze spłuczką, przyciskiem i wyprofilowaną deską
      ctx.fillStyle = tone('#e0dac7');
      ctx.fillRect(x + 1, y, w - 2, 4);
      ctx.fillStyle = tone('#b5c0c2');
      ctx.fillRect(x + Math.floor(w / 2), y + 1, 2, 1); // przycisk spłuczki
      ctx.fillStyle = tone('#d4ccb4');
      ctx.fillRect(x + 2, y + 4, w - 4, topH - 4);
      ctx.fillStyle = tone('#758285');
      ctx.fillRect(x + 4, y + 5, w - 8, 3);
      ctx.fillStyle = tone('#b0a892');
      ctx.fillRect(x + 2, fy, w - 4, 2);
      ctx.fillStyle = tone('#968f7b');
      ctx.fillRect(x + 4, fy + 2, w - 8, faceH - 2);
      break;
    }
    case 'towel_shelf': {
      ctx.fillStyle = tone('#6b5a43');
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = tone('#4c3f2e');
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = tone('#362c1f');
      ctx.fillRect(x + 1, fy + 2, w - 2, 1);
      // Poskładane ręczniki (kremowy i stalowy)
      ctx.fillStyle = tone('#cfc5ab');
      ctx.fillRect(x + 2, y + 1, w - 4, 3);
      ctx.fillStyle = tone('#5c6f73');
      ctx.fillRect(x + 2, y + 5, w - 4, 3);
      break;
    }
    case 'wardrobe': {
      // Szafa dwudrzwiowa z płycinami, słojami, uchwytami i cokołem
      ctx.fillStyle = tone('#4c3d2f');
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = tone('#614e3d');
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = tone('#382c21');
      ctx.fillRect(x, fy, w, faceH);
      const half = Math.floor(w / 2);
      ctx.fillStyle = tone('#4a3b2d');
      ctx.fillRect(x + 2, fy + 1, half - 3, faceH - 3);
      ctx.fillRect(x + half + 1, fy + 1, w - half - 3, faceH - 3);
      ctx.fillStyle = tone('#241c15');
      ctx.fillRect(x + half, fy, 1, faceH);
      ctx.fillRect(x, y + h - 2, w, 2);
      ctx.fillStyle = tone('#c9b27a');
      ctx.fillRect(x + half - 3, fy + 2, 1, 3);
      ctx.fillRect(x + half + 2, fy + 2, 1, 3);
      break;
    }
    case 'nightstand': {
      // Stolik nocny z 2 szufladami i wyraźną lampką z abażurem na blacie
      ctx.fillStyle = tone('#5e4c3a');
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = tone('#705b46');
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = tone('#403327');
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = tone('#2b2219');
      ctx.fillRect(x + 1, fy + 2, w - 2, 1);
      ctx.fillStyle = tone('#c9b27a');
      ctx.fillRect(x + Math.floor(w / 2) - 1, fy + 1, 2, 1);
      ctx.fillRect(x + Math.floor(w / 2) - 1, fy + 3, 2, 1);
      // Lampka nocna z jasnym abażurem
      ctx.fillStyle = tone('#473a2b');
      ctx.fillRect(x + 4, y + 5, 3, 2); // podstawa
      ctx.fillStyle = tone('#d4c8a6');
      ctx.fillRect(x + 3, y + 1, 5, 4); // abażur
      ctx.fillStyle = tone('#efe5c7');
      ctx.fillRect(x + 4, y + 2, 3, 2); // rozświetlony środek abażuru
      break;
    }
    case 'double_bed': {
      // Łóżko małżeńskie w ludzkich proporcjach (~28×34): drewniany zagłówek, 2 poduszki, wywinięte prześcieradło, pognieciona kołdra
      const q = (theme && theme.quilt) || { main: '#6b7054', hi: '#7f8565', shade: '#545841' };
      ctx.fillStyle = tone('#47382b');
      ctx.fillRect(x, y, w, h);
      // Rzeźbiony drewniany zagłówek (3-tonowy)
      ctx.fillStyle = tone('#634f3d');
      ctx.fillRect(x + 1, y + 1, w - 2, 3);
      ctx.fillStyle = tone('#755e49');
      ctx.fillRect(x + 2, y + 1, w - 4, 1);
      ctx.fillStyle = tone('#33281e');
      ctx.fillRect(x + 1, y + 4, w - 2, 1);
      // Prześcieradło
      ctx.fillStyle = tone('#cfc5ab');
      ctx.fillRect(x + 2, y + 5, w - 4, topH - 6);
      // 2 wyraźne poduszki z wgłębieniem i blikiem
      const pw = Math.floor((w - 8) / 2);
      ctx.fillStyle = tone('#e0d8c3');
      ctx.fillRect(x + 3, y + 6, pw, 6);
      ctx.fillRect(x + w - 3 - pw, y + 6, pw, 6);
      ctx.fillStyle = tone('#f0e9d8');
      ctx.fillRect(x + 4, y + 7, pw - 2, 2);
      ctx.fillRect(x + w - 2 - pw, y + 7, pw - 2, 2);
      ctx.fillStyle = tone('#bfb69e');
      ctx.fillRect(x + 4, y + 10, pw - 2, 1);
      ctx.fillRect(x + w - 2 - pw, y + 10, pw - 2, 1);
      // Wywinięty jasny brzeg prześcieradła
      ctx.fillStyle = tone('#dcd4bd');
      ctx.fillRect(x + 2, y + 13, w - 4, 2);
      // Kołdra z subtelnymi fałdami/zagnieceniami
      ctx.fillStyle = q.main;
      ctx.fillRect(x + 2, y + 15, w - 4, topH - 15);
      ctx.fillStyle = q.shade;
      ctx.fillRect(x + 2, y + 15, w - 4, 1);
      ctx.fillRect(x + 6, y + 19, w - 12, 1);
      ctx.fillRect(x + 4, y + 23, w - 10, 1);
      ctx.fillStyle = q.hi;
      ctx.fillRect(x + 4, y + 17, Math.floor((w - 8) / 2), 2);
      ctx.fillRect(x + Math.floor(w / 2), y + 20, Math.floor((w - 8) / 2), 2);
      // Przednia rama łóżka + nóżki
      ctx.fillStyle = tone('#544333');
      ctx.fillRect(x, fy, w, 2);
      ctx.fillStyle = tone('#3b2e23');
      ctx.fillRect(x, fy + 2, w, faceH - 3);
      ctx.fillStyle = tone('#261e16');
      ctx.fillRect(x + 2, y + h - 1, 3, 1);
      ctx.fillRect(x + w - 5, y + h - 1, 3, 1);
      break;
    }
    case 'dresser': {
      ctx.fillStyle = tone('#6b5a43');
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = tone('#806b50');
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = tone('#4d402f');
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = tone('#33291e');
      ctx.fillRect(x + 2, fy + 2, w - 4, 1);
      ctx.fillRect(x + 2, fy + 4, w - 4, 1);
      ctx.fillStyle = tone('#c9b27a');
      for (const dy of [1, 3, 5]) {
        ctx.fillRect(x + 7, fy + dy, 3, 1);
        ctx.fillRect(x + w - 10, fy + dy, 3, 1);
      }
      break;
    }
    case 'bookshelf': {
      ctx.fillStyle = tone('#4d3d2f');
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = tone('#614e3d');
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = tone('#362b21');
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = tone('#241c15');
      ctx.fillRect(x + 2, fy + 1, w - 4, 2);
      ctx.fillRect(x + 2, fy + 4, w - 4, 2);
      // Kolorowe (zgaszone) grzbiety książek
      ctx.fillStyle = tone('#8a5a42');
      ctx.fillRect(x + 3, fy + 1, 3, 2);
      ctx.fillRect(x + 11, fy + 4, 4, 2);
      ctx.fillStyle = tone('#5c6f73');
      ctx.fillRect(x + 7, fy + 1, 4, 2);
      ctx.fillRect(x + 3, fy + 4, 3, 2);
      ctx.fillStyle = tone('#c9bfa4');
      ctx.fillRect(x + 12, fy + 1, 5, 2);
      ctx.fillRect(x + 7, fy + 4, 3, 2);
      break;
    }
    case 'desk': {
      // Biurko z kartką z rysunkiem, małą lampką biurkową i szufladami
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x + 2, fy + 2, w - 12, faceH - 2);
      ctx.fillStyle = tone('#6b5a43');
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = tone('#7f6b50');
      ctx.fillRect(x + 1, y + 1, w - 2, topH - 2);
      ctx.fillStyle = tone('#4a3d2d');
      ctx.fillRect(x, fy, w, 2);
      ctx.fillRect(x + 1, fy + 2, 2, faceH - 2);
      ctx.fillRect(x + w - 10, fy, 10, faceH);
      ctx.fillStyle = tone('#33291e');
      ctx.fillRect(x + w - 9, fy + 3, 8, 1);
      ctx.fillStyle = tone('#c9b27a');
      ctx.fillRect(x + w - 6, fy + 1, 2, 1);
      ctx.fillRect(x + w - 6, fy + 4, 2, 1);
      // Kartka z rysunkiem + mała lampka biurkowa
      ctx.fillStyle = tone('#e0d9c5');
      ctx.fillRect(x + 4, y + 2, 7, 5);
      ctx.fillStyle = tone('#8a5a42');
      ctx.fillRect(x + 5, y + 4, 3, 2);
      ctx.fillStyle = tone('#5c6f73');
      ctx.fillRect(x + w - 7, y + 2, 4, 3);
      ctx.fillStyle = tone('#e8dfc2');
      ctx.fillRect(x + w - 6, y + 3, 2, 1);
      break;
    }
    case 'child_bed': {
      // Łóżko dziecka (~20×32): drewniany zagłówek, poduszka, zgaszona kolorowa narzuta w pasy
      ctx.fillStyle = tone('#5a4938');
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = tone('#705c47');
      ctx.fillRect(x + 1, y + 1, w - 2, 3);
      ctx.fillStyle = tone('#cfc5ab');
      ctx.fillRect(x + 2, y + 4, w - 4, topH - 5);
      // Poduszka
      ctx.fillStyle = tone('#e0d8c3');
      ctx.fillRect(x + 4, y + 5, w - 8, 6);
      ctx.fillStyle = tone('#f0e9d8');
      ctx.fillRect(x + 5, y + 6, w - 10, 2);
      // Narzuta w zgaszone pasy
      ctx.fillStyle = tone('#687862');
      ctx.fillRect(x + 2, y + 12, w - 4, topH - 12);
      ctx.fillStyle = tone('#91604a');
      ctx.fillRect(x + 2, y + 16, w - 4, 3);
      ctx.fillStyle = tone('#a89668');
      ctx.fillRect(x + 2, y + 21, w - 4, 2);
      ctx.fillStyle = tone('#47392b');
      ctx.fillRect(x, fy, w, 2);
      ctx.fillStyle = tone('#382c21');
      ctx.fillRect(x, fy + 2, w, faceH - 2);
      break;
    }
    case 'toy_chest': {
      // Drewniana skrzynia z zabawkami z metalowymi okuciami i deskowaniem
      ctx.fillStyle = tone('#85573f');
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = tone('#9c684d');
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
      ctx.fillStyle = tone('#6e4733');
      ctx.fillRect(x + 1, y + 4, w - 2, 1);
      ctx.fillStyle = tone('#613e2c');
      ctx.fillRect(x, fy, w, faceH);
      ctx.fillStyle = tone('#4a2f21');
      ctx.fillRect(x + 2, fy + 2, w - 4, faceH - 3);
      // Metalowe okucia narożne + mosiężna klamra
      ctx.fillStyle = tone('#3b3833');
      ctx.fillRect(x, y, 2, h);
      ctx.fillRect(x + w - 2, y, 2, h);
      ctx.fillStyle = tone('#c9b27a');
      ctx.fillRect(x + Math.floor(w / 2) - 2, fy + 1, 4, 2);
      break;
    }
    default: {
      ctx.fillStyle = tone('#6b5a43');
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = tone('#4a3d2d');
      ctx.fillRect(x, fy, w, faceH);
      break;
    }
  }

  drawStyleDetails(ctx, f, tone, topH, fy);

  // Wyraźny, estetyczny stan po przeszukaniu (szuflady, drzwi i wieka zostają otwarte)
  if (!isShop && (f.searched || f.ransacked)) drawSearchedFurnitureMark(ctx, kind, x, y, w, h, fy, faceH);

  // Dyskretne podświetlenie aktywnego nieprzeszukany mebla w zasięgu interakcji (ciepła paleta #d4c39a)
  if (isHighlighted && !f.searched) {
    ctx.strokeStyle = 'rgba(212,195,154,0.75)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
    const dotX = x + Math.floor(w / 2) - 1;
    const dotY = y - 3;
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
