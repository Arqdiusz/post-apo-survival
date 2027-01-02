// clippingView.js — gazeta z bliska: kartka na tle przyciemnionego pokoju, powolne zbliżenie, rysunek zamiast zdjęcia.
// Teksty i kolejność: js/clippings.js. Style są w css/ui.css (#clipping).

const SIZE = { w: 112, h: 76 };
/** Od jasnego papieru do farby drukarskiej. */
const INK = ['#d3c8a8', '#b3a886', '#8c8266', '#5c5645', '#2c2923'];
const GUARD_MS = 350;

/** Rysunki do gazet: `box(ton, x, y, w, h)`, `mix` kładzie dwa tony w szachownicę. */
const PICTURES = {
  nest({ box, mix, line }) {
    mix(0, 1, 0, 0, 112, 30);
    box(1, 0, 52, 112, 24);
    mix(1, 2, 0, 58, 112, 18);
    box(2, 0, 50, 26, 3);
    box(2, 78, 49, 34, 4);
    box(4, 55, 26, 4, 50);
    box(3, 59, 26, 1, 50);
    for (const [y, w] of [[18, 30], [20, 34], [22, 32], [24, 26]]) box(4, 57 - w / 2, y, w, 2);
    for (let i = 0; i < 9; i++) line(3, 40 + i * 4, 25, 37 + i * 5, 15 + (i % 3) * 2);
    line(4, 0, 34, 55, 30);
    line(4, 59, 30, 112, 36);
    box(0, 48, 17, 18, 1);
  },
  harvester({ box, mix, line }) {
    mix(1, 0, 0, 0, 112, 26);
    box(0, 0, 40, 112, 36);
    for (let x = 1; x < 112; x += 4) box(x % 3 ? 2 : 3, x, 38 - (x * 7) % 5, 1, 9);
    box(0, 0, 45, 112, 2);
    box(3, 34, 22, 40, 20);
    box(2, 36, 24, 20, 8);
    box(4, 60, 14, 14, 14);
    box(1, 62, 16, 10, 8);
    box(4, 74, 36, 22, 7);
    for (let x = 76; x < 96; x += 3) line(4, x, 43, x + 3, 50);
    for (const [x, r] of [[44, 9], [68, 7]]) for (let y = -r; y <= r; y++) box(4, x - Math.round(Math.sqrt(r * r - y * y)), 46 + y, 2 * Math.round(Math.sqrt(r * r - y * y)) + 1, 1);
    box(1, 42, 44, 4, 4);
    box(0, 33, 20, 42, 2);
    box(0, 59, 12, 16, 2);
    for (let i = 0; i < 46; i++) box(0, (i * 37) % 112, (i * 23) % 40, i % 4 ? 1 : 2, 1);
  },
  pitch({ box, mix, line }) {
    box(1, 0, 0, 112, 76);
    mix(1, 2, 0, 0, 112, 22);
    for (let y = 20; y < 76; y++) {
      const x = 46 + Math.round(Math.sin(y / 11) * 8);
      const w = 10 + Math.round((y - 20) / 2.6);
      box(3, x - w / 2, y, w, 1);
      if (y % 3 === 0) box(1, x - w / 4 + (y % 5) * 2, y, Math.round(w / 4), 1);
    }
    for (const [x, y, s] of [[8, 40, 1], [82, 32, 0.8]]) {
      box(0, x, y, 2, 20 * s);
      box(0, x + 24 * s, y, 2, 20 * s);
      box(0, x, y, 24 * s, 2);
      for (let i = 1; i < 6; i++) line(2, x + i * 4 * s, y + 2, x + i * 4 * s, y + 18 * s);
    }
    line(0, 0, 66, 24, 70);
    line(0, 82, 58, 112, 60);
    for (let x = 2; x < 112; x += 9) box(3, x, 14 - (x % 4), 6, 8);
  },
  bicycle({ box, line, ring }) {
    box(0, 0, 0, 112, 76);
    box(1, 0, 62, 112, 14);
    ring(4, 32, 48, 15);
    ring(4, 80, 48, 15);
    for (let i = 0; i < 6; i++) for (const x of [32, 80]) line(2, x, 48, x + Math.cos(i * 1.05) * 13, 48 + Math.sin(i * 1.05) * 13);
    for (const [a, b, c, d] of [[32, 48, 46, 26], [46, 26, 72, 26], [72, 26, 54, 50], [54, 50, 32, 48], [46, 26, 54, 50], [72, 26, 80, 48], [72, 26, 70, 18]]) {
      line(4, a, b, c, d);
      line(4, a + 1, b, c + 1, d);
    }
    box(4, 40, 22, 13, 3);
    box(4, 66, 16, 10, 2);
    box(3, 50, 48, 8, 4);
  },
  researcher({ box, mix, line }) {
    mix(1, 2, 0, 0, 112, 76);
    box(1, 62, 8, 42, 34);
    box(4, 62, 8, 42, 1);
    box(4, 62, 8, 1, 34);
    line(4, 64, 36, 74, 32);
    line(4, 74, 32, 82, 34);
    line(4, 82, 34, 92, 20);
    line(4, 92, 20, 102, 10);
    box(0, 22, 44, 34, 32);
    box(1, 22, 46, 5, 30);
    box(2, 38, 46, 2, 30);
    box(2, 35, 40, 8, 6);
    box(0, 33, 45, 12, 2);
    box(1, 31, 20, 16, 20);
    box(4, 29, 14, 20, 8);
    box(4, 27, 18, 5, 30);
    box(4, 46, 18, 5, 30);
    box(3, 29, 26, 1, 20);
    box(4, 35, 28, 2, 2);
    box(4, 42, 28, 2, 2);
    box(2, 37, 35, 5, 1);
    box(0, 56, 54, 18, 13);
    for (const y of [57, 60, 63]) box(3, 58, y, 13, 1);
    box(1, 52, 58, 6, 5);
  },
  mill({ box, mix, line }) {
    box(0, 0, 0, 112, 54);
    mix(0, 1, 0, 34, 112, 20);
    box(2, 0, 54, 112, 22);
    mix(2, 3, 0, 62, 112, 14);
    for (let y = 26; y < 58; y++) box(4, 52 - Math.round((y - 26) / 5), y, 12 + 2 * Math.round((y - 26) / 5), 1);
    box(4, 50, 20, 16, 7);
    box(1, 56, 38, 4, 6);
    for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      line(4, 58, 24, 58 + dx * 24, 24 + dy * 20);
      line(3, 58 + dx * 7, 24 + dy * 3, 58 + dx * 26, 24 + dy * 18);
      line(3, 58 + dx * 26, 24 + dy * 18, 58 + dx * 24, 24 + dy * 20);
    }
    for (const x of [14, 24, 90]) {
      box(4, x, 46, 1, 9);
      box(3, x - 3, 40, 7, 7);
    }
  },
  candle({ box, mix }) {
    box(4, 0, 0, 112, 76);
    for (const [r, tone] of [[34, 3], [24, 2], [15, 1]]) {
      for (let y = -r; y <= r; y++) {
        const half = Math.round(Math.sqrt(r * r - y * y) * 1.15);
        if (28 + y >= 0) mix(tone, Math.min(4, tone + 1), 56 - half, 28 + y, half * 2, 1);
      }
    }
    box(0, 52, 36, 9, 26);
    box(1, 58, 36, 3, 26);
    box(4, 56, 32, 1, 4);
    box(0, 55, 23, 3, 8);
    box(0, 56, 20, 1, 3);
    box(2, 42, 62, 29, 4);
    box(3, 0, 66, 112, 10);
    box(2, 0, 66, 112, 1);
  },
  press({ box, mix, line }) {
    mix(2, 3, 0, 0, 112, 76);
    box(1, 8, 6, 20, 24);
    box(3, 17, 6, 2, 24);
    box(3, 8, 17, 20, 2);
    box(4, 36, 26, 62, 36);
    for (const x of [46, 64, 82]) {
      box(1, x - 7, 30, 14, 14);
      box(3, x - 5, 32, 10, 10);
      box(4, x - 1, 36, 2, 2);
    }
    box(0, 36, 48, 62, 3);
    line(0, 36, 50, 20, 62);
    line(0, 36, 49, 20, 61);
    box(0, 8, 62, 22, 3);
    box(1, 8, 65, 22, 2);
    box(0, 8, 67, 22, 2);
    box(4, 0, 72, 112, 4);
  }
};

function drawPicture(canvas, name) {
  Object.assign(canvas, { width: SIZE.w, height: SIZE.h });
  const ctx = canvas.getContext('2d');
  const box = (tone, x, y, w, h) => {
    ctx.fillStyle = INK[tone];
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const line = (tone, x0, y0, x1, y1) => {
    const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1));
    for (let i = 0; i <= steps; i++) box(tone, x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, 1, 1);
  };
  const mix = (a, b, x, y, w, h) => {
    box(a, x, y, w, h);
    for (let py = y; py < y + h; py++) for (let px = x + ((x + py) & 1); px < x + w; px += 2) box(b, px, py, 1, 1);
  };
  const ring = (tone, cx, cy, r) => {
    for (let a = 0; a < 6.283; a += 0.04) box(tone, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2, 2);
  };
  PICTURES[name]({ box, line, mix, ring });
}
export const PICTURE_NAMES = Object.keys(PICTURES);

/** Zamyka dotknięcie, krzyżyk i klawisz czynności. */
export function createClippingView() {
  const root = document.createElement('div');
  root.id = 'clipping';
  root.hidden = true;
  root.setAttribute('data-ui-hit', 'true');
  const sheet = document.createElement('article');
  const add = (tag, className, parent = sheet) => {
    const node = document.createElement(tag);
    node.className = className;
    parent.append(node);
    return node;
  };
  const head = add('header', '');
  const paper = add('b', '', head);
  const day = add('small', '', head);
  const title = add('h2', '');
  const body = add('div', 'clip-body');
  const picture = add('canvas', '', body);
  const text = add('div', 'clip-text', body);
  add('div', 'clip-rest', body);
  const close = document.createElement('button');
  Object.assign(close, { type: 'button', className: 'note-x', ariaLabel: 'Odłóż gazetę' });
  root.append(sheet, close);
  document.body.append(root);

  let onClosed = null;
  let openedAt = 0;
  const view = {
    isOpen: () => !root.hidden,
    /** @param {{ isDark: boolean, onClose: () => void }} options `isDark`: czytają przy latarce albo ogniu */
    open(clipping, { isDark, onClose }) {
      paper.textContent = clipping.paper;
      day.textContent = clipping.day;
      title.textContent = clipping.title;
      text.replaceChildren(...clipping.text.map((line) => Object.assign(document.createElement('p'), { textContent: line })));
      drawPicture(picture, clipping.picture);
      root.classList.toggle('is-dark', isDark);
      root.hidden = false;
      document.body.classList.add('is-reading');
      onClosed = onClose;
      openedAt = performance.now();
    },
    close() {
      // To samo dotknięcie, które otworzyło gazetę, nie może jej od razu odłożyć
      if (root.hidden || performance.now() - openedAt < GUARD_MS) return;
      root.hidden = true;
      document.body.classList.remove('is-reading');
      onClosed?.();
      onClosed = null;
    }
  };
  root.addEventListener('click', view.close);
  return view;
}
