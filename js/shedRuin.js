// shedRuin.js — wygląd zrujnowanych szop: zapadnięty dach (wejdzie tylko Dziecko) i szopa, której połowa leży.
// Układ z próby w wet-pixels wybranej przez Arka (2027-01-01), przeniesiony na kod, więc bierze kolory każdej szopy.
// Obrazek powstaje raz na szopę w jej układzie współrzędnych, potem obraca się go z uśrednianiem, jak resztę budynków.

/** @typedef {'caved' | 'half' | 'halfOpen'} ShedRuin `halfOpen`: drzwi już wyważone */

const OX = 46;
const OY = 36;
const W = 92;
const H = 62;
const ZOOM = 4;
const WALL_H = 5;
const SHADOW = 'rgba(0,0,0,0.34)';

function mix(a, b, t) {
  const at = (hex, i) => parseInt(hex.slice(i, i + 2), 16);
  return `rgb(${[1, 3, 5].map((i) => Math.round(at(a, i) * (1 - t) + at(b, i) * t)).join(',')})`;
}

/** Litery jak w szkicu: wielka to kolor szopy, mała jego światło albo cień, cyfry to drewno od najciemniejszego. */
function getPalette({ roofTop, roofBot, ridge, wall, wallShade, roofStyle }) {
  const [light, dark] = ['#c9c2a0', '#15130f'];
  return {
    T: roofTop, t: mix(roofTop, light, 0.08), u: mix(roofTop, dark, 0.15),
    B: roofBot, b: mix(roofBot, light, 0.07), v: mix(roofBot, dark, 0.2),
    R: roofStyle === 'corrugated' ? mix(ridge, roofTop, 0.15) : ridge, r: mix(ridge, dark, 0.35),
    W: wall, w: wallShade, x: mix(wall, '#d6c8a2', 0.16),
    0: '#120f0c', 1: '#1d1713', 2: '#2b221a', 3: '#3d2f22', 4: '#5a442f', 5: '#7b603f', 6: '#9b7d55', 7: '#b89a6d',
    o: '#6b4130', O: '#84533a', g: '#3d4a29', G: '#566437', y: '#77793f', s: SHADOW, d: '#4a3829', e: '#2e241c'
  };
}

const mod = (n, m) => ((n % m) + m) % m;

function createPen(ctx, b) {
  const colors = getPalette(b);
  const hd = Math.floor(b.d / 2);

  function dot(color, x, y, w = 1, h = 1) {
    ctx.fillStyle = colors[color];
    ctx.fillRect(Math.round(x) + OX, Math.round(y) + OY, Math.round(w), Math.round(h));
  }

  function beam(x0, y0, x1, y1, thick = 2, tones = '643') {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    const isFlat = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
    for (let i = 0; i <= steps; i++) {
      const x = x0 + ((x1 - x0) * i) / steps;
      const y = y0 + ((y1 - y0) * i) / steps;
      for (let k = 0; k <= thick; k++) {
        const isKnot = k === 0 && (i % 5 === 1 || i % 5 === 2);
        const tone = k === thick ? 's' : isKnot ? tones[0] : tones[k === 0 ? 1 : 2];
        dot(tone, isFlat ? x : x + k, isFlat ? y + k : y);
      }
    }
    dot('6', x1, y1, thick);
  }

  function weeds(points) {
    for (const [x, y] of points) {
      dot('g', x, y, 2);
      dot('G', x, y - 1);
      if ((x + y) % 3 === 0) dot('y', x + 1, y - 1);
    }
  }

  /** Dach z arkuszy: światło na lewym brzegu, rdza u góry, nierówny okap. `sag`: ugięcie, `skip`: dziura. */
  function roof(x0, x1, skip, sag = () => 0) {
    const mid = -WALL_H;
    const top = -hd - WALL_H;
    const ribStep = b.roofStyle === 'corrugated' ? 3 : 5;
    for (let x = x0; x < x1; x++) {
      const sheet = Math.floor((x + 200) / 6);
      const rib = mod(x, ribStep);
      const drop = sag(x);
      const eave = hd - WALL_H + (mod(sheet * 53, 4) === 0 ? 1 : 0);
      for (let y = top; y < eave; y++) {
        if (skip(x, y)) continue;
        const isUpper = y < mid;
        const [base, light, dark] = isUpper ? 'Ttu' : 'Bbv';
        let tone = rib === 0 ? dark : rib === 1 ? light : base;
        if (y === top || (rib === 2 && mod(sheet * 37, 5) === 0)) tone = light;
        if (rib && y === mid + Math.floor(hd / 2) + 2) tone = 'v';
        if (rib && mod(sheet * 29, 7) === 0 && mod(y - mid, hd) < 4 + mod(x, 3)) tone = mod(x + y, 2) ? 'o' : 'O';
        dot(tone, x, y + Math.round(drop * Math.min(1, (y - top) / hd)), 1, isUpper && drop ? 2 : 1);
      }
      if (!skip(x, mid)) {
        dot('R', x, mid - 1 + drop);
        dot('r', x, mid + drop);
      }
    }
  }

  function wall(x0, x1) {
    for (let x = x0; x < x1; x++) {
      const board = mod(x, 4);
      dot(board ? 'W' : 'w', x, hd - 5, 1, 5);
      dot('w', x, hd - 5);
      dot('w', x, hd - 1);
      if (board === 1) dot('x', x, hd - 4, 1, 2);
      if (mod(x * 13, 7) < 2) dot('g', x, hd - 1);
    }
  }

  function door(isBarred) {
    const { offsetX, w } = b.door;
    const x = offsetX - Math.floor(w / 2);
    dot('e', x - 1, hd - 5, w + 2, 5);
    for (let i = 0; i < w; i++) dot(i % 3 ? 'd' : '3', x + i, hd - 4, 1, 4);
    dot('0', offsetX, hd - 4, 1, 4);
    if (isBarred) {
      dot('6', x - 1, hd - 3, w + 2);
      dot('3', x - 1, hd - 2, w + 2);
      dot('O', offsetX - 1, hd - 3, 3, 2);
    } else dot('0', offsetX - 2, hd - 4, 4, 4); // uchylone
  }

  /** Dziura po dwóch deskach tuż nad ziemią: tędy wejdzie Dziecko. */
  function gap(x) {
    dot('0', x, hd - 4, 5, 4);
    dot('1', x + 1, hd, 3);
    dot('7', x - 1, hd - 4, 1, 2);
    dot('5', x - 1, hd - 2);
    dot('6', x + 5, hd - 4);
    dot('7', x + 5, hd - 3);
    dot('6', x + 1, hd - 4);
    beam(x - 5, hd + 2, x + 1, hd + 3, 1);
  }

  const scatter = (x, pieces) => pieces.forEach(([tone, dx, dy]) => dot(tone, x + dx, hd + dy, 2));
  return { dot, beam, weeds, roof, wall, door, gap, scatter, hd, hw: Math.floor(b.w / 2), over: b.overhang || 1 };
}

/** Dach zapadł się nad drzwiami, a jego płat zasunął wejście. */
function drawCaved(pen, b) {
  const { dot, beam, hd, hw, over } = pen;
  const { offsetX } = b.door;
  const reach = b.w * 0.25;
  const top = -hd + Math.round(hd * 0.35);
  const sag = (x) => Math.round(4 * Math.exp(-(((x - offsetX) / (reach * 0.95)) ** 2)));
  const fray = (y, k) => 1.6 * Math.sin(y * 1.3 + k) + 1.2 * Math.sin(y * 0.55 + k * 2);
  const isHole = (x, y) => {
    if (y < top) return false;
    const half = reach * (0.62 + (0.42 * (y - top)) / (hd - WALL_H - top));
    return x > offsetX - half + fray(y, 1) && x < offsetX + half + fray(y, 4);
  };

  pen.wall(-hw, hw);
  pen.door(false);
  for (let y = top; y < hd - 3; y++) {
    for (let x = -hw; x < hw; x++) if (isHole(x, y)) dot(y < top + 4 ? '0' : mod(x + y, 2) || y < top + 8 ? '1' : '2', x, y + 2);
  }
  const lengths = [8, 13, 6, 11, 15, 7];
  for (let i = 0, x = Math.round(offsetX - reach) + 2; x < offsetX + reach; x += 6, i++) {
    if (isHole(x, top + 3)) beam(x, top + sag(x) + 1, x + (i % 2 ? 1 : -1), Math.min(hd - 6, top + sag(x) + (lengths[i % 6] * hd) / 12), 2, '543');
  }
  for (let i = 0; i < Math.round(reach * 1.1); i++) { // arkusz, który wpadł do środka
    for (let k = 0; k < 5; k++) dot(k === 4 || i % 3 === 0 ? 'v' : k ? 'B' : 't', offsetX - reach * 0.15 + i, -3 + hd * 0.1 + k + i * 0.35);
  }
  pen.roof(-hw - over, hw + over, isHole, sag);

  const length = Math.round(b.w * 0.3);
  const x0 = offsetX - Math.floor(length / 2) + 1;
  for (let i = 0; i < length; i++) {
    const y = hd - 7 + Math.round(i * 0.22) + (i % 7 === 0 ? 1 : 0);
    for (let k = 0; k < 7; k++) dot(k === 6 ? 's' : i % 3 === 0 ? 'v' : i % 3 === 1 && k < 5 ? 't' : 'B', x0 + i, y + k);
    dot('R', x0 + i, y);
  }
  dot('O', x0 + 4, hd - 4, 3, 2);
  dot('o', x0 + length - 5, hd - 2, 2, 2);
  beam(x0 - 3, hd + 2, x0 + length - 5, hd - 4);
  beam(x0 + 5, hd + 4, x0 + length + 4, hd + 1);
  pen.scatter(x0, [['5', -2, 4], ['B', 3, 5], ['6', length + 5, 3], ['4', length - 6, 5], ['v', length + 3, 5]]);
  pen.gap(Math.max(-hw + 2, x0 - 9));
  pen.weeds([[-hw + 1, hd], [hw - 3, hd], [hw - 7, hd + 1], [x0 + length + 1, hd + 4], [x0 + 2, hd + 5]]);
}

/** Prawa połowa leży płasko na ziemi, lewa z drzwiami stoi. */
function drawHalf(pen, b, isOpen) {
  const { dot, beam, hd, hw, over } = pen;
  const { door } = b;
  const cut = Math.min(hw - 9, door.offsetX + Math.floor(door.w / 2) + 4);
  const length = hw - cut;

  dot('2', cut, -hd + 1, length, b.d - 1);
  for (let y = -hd + 2; y < hd; y += 3) dot('3', cut, y, length);
  for (let x = cut + 2; x < hw; x += 7) {
    dot('4', x, -hd - 1, 1, 4);
    dot('6', x, -hd - 1);
  }
  dot('w', cut, -hd, length);
  dot('w', hw - 1, -hd, 1, b.d);

  const slab = (x, y, h, slope, tones) => {
    for (let i = 0; i <= length; i++) {
      const drop = Math.round(i * slope) + (i % 6 === 5 ? 1 : 0);
      dot('s', x + i + 1, y + drop + h, 1, 2);
      for (let k = 0; k < h; k++) {
        const isRust = Math.floor(i / 6) % 3 === 1 && k < 3 + (i % 2);
        const tone = isRust ? ((i + k) % 2 ? 'O' : 'o') : k === h - 1 ? 'r' : k === 0 ? 't' : tones[i % 3];
        dot(tone, x + i, y + drop + k);
      }
    }
  };
  slab(cut + 2, -hd + 1, Math.round(hd * 0.75), 0.18, 'utT');
  slab(cut + 5, 0, Math.round(hd * 0.8), -0.2, 'vbB');
  for (let i = 0; i < length; i++) dot(i % 5 ? 'R' : '0', cut + 3 + i, Math.round(-1 + Math.sin(i * 0.5) * 1.2));
  beam(cut + 5, -hd + 4, hw - 2, -3);
  if (hw >= 20) beam(cut + 12, 4, hw + 5, hd - 4);
  for (let i = 0; i < Math.round(length * 0.55); i++) { // ściana szczytowa z desek
    dot(i % 3 ? 'W' : 'w', hw - length * 0.35 + i, hd - 2 + i * 0.2, 1, 5);
    dot('x', hw - length * 0.35 + i, hd - 2 + i * 0.2);
  }

  pen.wall(-hw, cut);
  pen.door(!isOpen);
  const tear = (y) => cut + Math.round(1.5 * Math.sin(y * 1.1) + Math.sin(y * 0.47));
  pen.roof(-hw - over, cut + 3, (x, y) => x >= tear(y));
  for (let y = -hd - WALL_H; y < hd; y++) {
    dot('0', tear(y), y, 2);
    if (mod(y, 5) === 0) dot('5', tear(y), y, 3);
  }
  beam(cut + 2, hd - 7, cut + 2 + length * 0.5, hd + 1);
  pen.scatter(cut, [['5', 2, 3], ['B', length - 3, 5], ['6', length * 0.5, 4], ['4', length + 3, 2], ['W', length * 0.3, 5], ['5', length + 2, -6]]);
  pen.weeds([[-hw + 1, hd], [cut - 1, hd + 1], [hw, hd + 4], [cut + Math.floor(length / 2), hd + 3], [hw + 2, -hd + 3]]);
}

const createCanvas = (width, height) => {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  return { canvas, ctx: canvas.getContext('2d') };
};

/** Obraca obrazek i zmniejsza go dwa razy o połowę, co daje miękkie brzegi bez prześwitów. */
function createRotated(b, ruin) {
  const flat = createCanvas(W, H);
  const pen = createPen(flat.ctx, b);
  if (ruin === 'caved') drawCaved(pen, b);
  else drawHalf(pen, b, ruin === 'halfOpen');

  const size = 2 * Math.ceil(Math.hypot(OX, OY));
  const big = createCanvas(size * ZOOM, size * ZOOM);
  big.ctx.imageSmoothingEnabled = false;
  big.ctx.translate((size * ZOOM) / 2, (size * ZOOM) / 2);
  big.ctx.rotate(b.angle);
  big.ctx.drawImage(flat.canvas, -OX * ZOOM, -OY * ZOOM, W * ZOOM, H * ZOOM);
  let image = big.canvas;
  for (let scale = ZOOM / 2; scale >= 1; scale /= 2) {
    const next = createCanvas(size * scale, size * scale);
    next.ctx.drawImage(image, 0, 0, size * scale, size * scale);
    image = next.canvas;
  }
  return image;
}

let sprites = new WeakMap();
/** Po utracie płócien (js/canvasLoss.js). */
export const forgetShedRuins = () => { sprites = new WeakMap(); };

/** @param {ShedRuin} ruin */
export function drawShedRuin(ctx, b, ruin) {
  const made = sprites.get(b) ?? {};
  if (!made[ruin]) sprites.set(b, { ...made, [ruin]: createRotated(b, ruin) });
  const image = sprites.get(b)[ruin];
  ctx.drawImage(image, Math.round(b.x) - image.width / 2, Math.round(b.y) - image.height / 2);
}
