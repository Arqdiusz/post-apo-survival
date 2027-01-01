// shedRuin.js — wygląd zawalonej szopy (js/childCrawl.js), rysowany na zwykłej szopie w jej układzie współrzędnych.
// Każda wersja zasłania drzwi i zostawia niską, czarną dziurę w ścianie: tędy wejdzie Dziecko.

const DARK = '#15110d';
const INSIDE = '#211a14';
const BEAM = '#7d6344';
const BEAM_SHADE = '#4f3c29';
const SPLINTER = '#a58a61';
const CROWN = ['#2c281c', '#3e3a25', '#554d2f', '#6c603a', '#7e6e44'];

/** Stały ułamek 0..1 dla numeru, żeby gruz nie drgał między klatkami. */
const pick = (b, i) => {
  let h = Math.imul(Math.round(b.x) * 31 + Math.round(b.y) * 17 + i * 101, 2654435761) >>> 0;
  h ^= h >>> 15;
  return (Math.imul(h, 2246822519) >>> 0) / 4294967296;
};

function createPen(c) {
  const dot = (color, x, y, w = 1, h = 1) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  };
  return {
    dot,
    /** Belka: prosta gruba linia z ciemnym spodem i jasnym, złamanym końcem. */
    beam(x0, y0, x1, y1, thick = 2, color = BEAM) {
      const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
      for (const [shift, paint] of [[1, BEAM_SHADE], [0, color]]) {
        for (let i = 0; i <= steps; i++) dot(paint, x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps + shift, thick, shift ? thick : Math.max(1, thick - 1));
      }
      dot(SPLINTER, x1, y1, thick, 1);
    }
  };
}

/** Dziura po dwóch deskach, tuż nad ziemią. */
function drawGap({ dot }, x, hd) {
  dot(DARK, x, hd - 4, 5, 5);
  dot(SPLINTER, x - 1, hd - 4, 1, 3);
  dot(SPLINTER, x + 5, hd - 3, 1, 2);
  dot(BEAM, x - 2, hd + 2, 6, 1); // wyłamana deska na trawie
}

const getGapX = (b, hw) => {
  const door = b.door.offsetX - Math.floor(b.door.w / 2);
  return Math.max(-hw + 2, door - 10);
};

/** A: połać zapadła się do środka, blacha i krokwie wiszą nad drzwiami. */
export function drawCavedRoof(c, b) {
  const pen = createPen(c);
  const { dot, beam } = pen;
  const [hw, hd] = [Math.floor(b.w / 2), Math.floor(b.d / 2)];
  const { offsetX } = b.door;
  const top = -b.wallH - Math.floor(hd * 0.55);
  const eave = hd - b.wallH;
  const half = Math.min(hw - 3, Math.round(b.w * 0.27));
  for (let y = top; y < eave + 1; y++) {
    const t = (y - top) / (eave - top);
    const l = offsetX - half * (0.45 + 0.55 * t) - pick(b, y) * 3;
    const r = offsetX + half * (0.45 + 0.55 * t) + pick(b, y + 50) * 3;
    dot(t < 0.25 ? DARK : INSIDE, l, y, Math.round(r - l), 1);
    dot(b.roofTop, l - 1, y);
    dot(DARK, r, y);
  }
  for (let x = offsetX - half + 2, i = 0; x < offsetX + half; x += 4, i++) {
    const end = top + 3 + pick(b, i + 90) * (eave - top - 4);
    beam(x, top + 1, x + (i % 2 ? 1 : -1), end, 1);
  }
  // Płaty dachu zsunięte na drzwi
  for (let i = 0; i < 9; i++) {
    dot(i % 3 === 2 ? b.ridge : b.roofBot, offsetX - 8 + i, eave - 4 + Math.floor(i * 0.7), 9, 2);
    dot('rgba(0,0,0,0.35)', offsetX - 7 + i, eave - 2 + Math.floor(i * 0.7), 8, 1);
  }
  beam(offsetX - 9, hd - 1, offsetX + 7, hd - 5);
  beam(offsetX - 4, hd + 3, offsetX + 10, hd);
  for (let i = 0; i < 9; i++) dot(i % 2 ? BEAM_SHADE : b.roofBot, offsetX - 8 + pick(b, i + 20) * 20, hd + 1 + pick(b, i + 30) * 5, 2, 1);
  drawGap(pen, getGapX(b, hw) - 2, hd);
}

/** B: drzewo złamało dach, a jego korona leży na drzwiach. */
export function drawTreeOnRoof(c, b) {
  const pen = createPen(c);
  const { dot } = pen;
  const [hw, hd] = [Math.floor(b.w / 2), Math.floor(b.d / 2)];
  const { offsetX } = b.door;
  const from = { x: offsetX + Math.min(hw - 1, 26), y: -hd - b.wallH - 9 };
  const to = { x: offsetX + 1, y: hd + 1 };
  const steps = to.y - from.y;
  const at = (y) => from.x + ((to.x - from.x) * (y - from.y)) / steps;
  // Wgnieciony dach pod pniem
  for (let y = -hd - b.wallH; y < hd - b.wallH + 1; y++) {
    const l = 2 + pick(b, Math.floor(y / 3)) * 5;
    const r = 5 + pick(b, Math.floor(y / 4) + 70) * 6;
    dot(DARK, at(y) - l, y, Math.round(l + r), 1);
    dot(y < -b.wallH ? b.ridge : b.roofTop, at(y) - l - 1, y);
    if (y % 6 === 0) dot(BEAM, at(y) + 4, y, Math.round(r - 3), 1);
  }
  for (let y = from.y; y <= to.y; y++) {
    dot('#2b2018', at(y) - 1, y, 5, 1);
    dot('#544030', at(y), y, 3, 1);
    dot('#69523e', at(y), y, 1, 1);
  }
  // Wyrwane korzenie
  for (const [dx, dy] of [[-4, -1], [-3, -3], [0, -4], [3, -3], [5, -1], [-5, 1], [6, 1]]) dot('#3b2d22', from.x + 1 + dx, from.y + dy, 2, 2);
  dot('#a38963', from.x + 1, from.y, 2, 1);
  // Gałęzie rozłożone na trawie przed szopą
  for (const [dx, dy] of [[-15, 1], [-9, 8], [1, 10], [11, 7], [14, 0]]) pen.beam(offsetX + 1, hd - 1, offsetX + dx, hd + dy, 1, '#544030');
  // Korona z suchych liści: kępy od ciemnych do jasnych
  for (let layer = 0; layer < CROWN.length; layer++) {
    for (let i = 0; i < 15; i++) {
      const angle = i * 2.4 + layer * 1.3;
      const reach = Math.sqrt((i + 0.5) / 15);
      const size = Math.max(1, 5 - layer);
      dot(CROWN[layer], offsetX + Math.cos(angle) * reach * (13 - layer) - size / 2, hd + 1 + Math.sin(angle) * reach * (7 - layer * 0.6) - layer, size, Math.max(1, size - 1));
    }
  }
  drawGap(pen, Math.max(-hw + 1, offsetX - 20), hd);
}

/** C: połowa szopy leży. `drawStanding` rysuje tę, która jeszcze stoi. */
export function drawHalfCollapsed(c, b, drawStanding) {
  const hw = Math.floor(b.w / 2);
  const hd = Math.floor(b.d / 2);
  const cut = Math.min(hw - 8, Math.round(b.door.offsetX + b.door.w / 2 + 3)); // stoi część z drzwiami: da się je wyważyć
  const standing = Math.floor((cut + hw) / 2) * 2;
  const middle = -hw + standing / 2;
  c.save();
  c.translate(b.x, b.y);
  c.rotate(b.angle);
  const pen = createPen(c);
  const { dot, beam } = pen;
  // Dach leży płasko na ziemi, połamany na płaty
  for (let i = 0; i < 5; i++) {
    const w = Math.ceil((hw - cut) / 4) + 3;
    const x = cut + ((hw - cut - w + 3) * i) / 4;
    const y = -hd + 1 + pick(b, i) * 5;
    const h = Math.round(b.d * (0.55 + pick(b, i + 9) * 0.2));
    dot(DARK, x + 1, y + 2, w, h);
    dot(i % 2 ? b.roofTop : b.roofBot, x, y, w, h);
    dot(b.ridge, x, y, w, 1);
    for (let rib = 2; rib < w; rib += 3) dot('rgba(0,0,0,0.2)', x + rib, y + 1, 1, h - 1);
  }
  for (let i = 0; i < 7; i++) {
    const x = cut + 2 + pick(b, i + 40) * (hw - cut - 6);
    const y = -hd + 4 + pick(b, i + 50) * (b.d - 5);
    beam(x, y, x + 8 - pick(b, i + 60) * 16, y + 5 - pick(b, i + 70) * 7, i % 3 ? 1 : 2);
  }
  for (let i = 0; i < 14; i++) dot(i % 2 ? BEAM_SHADE : b.wall, cut + pick(b, i + 80) * (hw - cut + 4), hd - 1 + pick(b, i + 100) * 5, 2, 1);
  c.restore();
  const cos = Math.cos(b.angle);
  const sin = Math.sin(b.angle);
  drawStanding({ ...b, x: b.x + cos * middle, y: b.y + sin * middle, w: standing, door: { ...b.door, offsetX: b.door.offsetX - middle }, windows: [], holes: [], rust: [] });
  c.save();
  c.translate(b.x, b.y);
  c.rotate(b.angle);
  // Poszarpany brzeg i belki oparte o stojącą część
  for (let y = -hd - b.wallH; y < hd; y++) {
    const w = 1 + Math.floor(pick(b, y + 200) * 4);
    dot(DARK, cut - w, y, w + 1, 1);
    if (y % 5 === 0) dot(SPLINTER, cut - w, y, 3, 1);
  }
  beam(cut - 2, -hd + 3, cut + 12, hd - 4);
  beam(cut + 1, hd - 7, cut + 13, hd + 1);
  c.restore();
}
