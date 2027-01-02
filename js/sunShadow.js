// sunShadow.js — cienie na dworze idące za słońcem. Kierunek liczy się z godziny, siła z wysokości słońca i chmur.
// Słońce jest umowne i zgodne z oknami (js/skyLight.js): rano świeci od wschodu, w południe od północy, wieczorem od zachodu.
// Sylwetki wszystkich obiektów trafiają jako jednolite plamy na jedną warstwę, którą gra kładzie pod postaciami.

import { drawTreeShadow, isInTreeShadow, isUnderTreeCrown } from './trees.js';
import { drawBuildingShadow, isInBuildingShadow } from './buildings.js';

const SUNRISE = 5.5;
const SUNSET = 20.5;
const MAX_LENGTH = 1.9;
const SOUTH = 0.45;
const MAX_ALPHA = 0.38;
/** Co tyle godzin gry (ok. 10 s) cienie przesuwają się o niecały piksel. */
const STEP_HOURS = 0.125;
/** Zapas warstwy wokół kadru: tyle można przejść, zanim trzeba ją narysować od nowa. */
const MARGIN = 96;
/** Najdłuższy cień razem z koroną: tak daleko za warstwą może stać drzewo, które na nią rzuca. */
const REACH = 40;
const PROP_HEIGHT = 5;
const FENCE_HEIGHT = 4;
const POLE_HEIGHT = 15;

/**
 * Cień na każdy piksel wysokości obiektu i jego siła; `null` po zachodzie.
 * @returns {{ x: number, y: number, alpha: number } | null}
 */
export function getSunShadow(gameHours, clarity = 1) {
  const hour = ((gameHours % 24) + 24) % 24;
  if (hour <= SUNRISE || hour >= SUNSET) return null;
  const angle = ((hour - SUNRISE) / (SUNSET - SUNRISE)) * Math.PI;
  const side = Math.cos(angle);
  return {
    x: -Math.sign(side) * Math.abs(side) ** 1.3 * MAX_LENGTH,
    y: SOUTH,
    alpha: MAX_ALPHA * Math.min(1, Math.sin(angle) * 3) * clarity
  };
}

/** Czy w tym miejscu da się schronić przed słońcem: pod koroną, w jej cieniu albo przy ścianie. */
export function isInShade(x, y, sun, casters) {
  return casters.some(({ trees, buildings }) =>
    trees.some((t) => t.inCore ? isUnderTreeCrown(t, x, y) : isInTreeShadow(t, x, y, sun) || (t.r >= 6 && isUnderTreeCrown(t, x, y)))
    || buildings.some((b) => isInBuildingShadow(b, x, y, sun)));
}

/** Barwa dnia: mnoży kolory świata, biel niczego nie zmienia. Nocą mrok rysuje pogoda. */
const DAY_TINTS = [
  [4.5, [255, 255, 255]],
  [5.6, [196, 205, 222]],
  [7, [247, 226, 200]],
  [9.5, [255, 253, 246]],
  [15.5, [255, 253, 246]],
  [18, [250, 229, 200]],
  [19.4, [228, 196, 178]],
  [20.4, [186, 180, 197]],
  [22, [255, 255, 255]]
];
const OVERCAST = [228, 232, 234];

/** Kolor światła o danej godzinie (RGB); pod chmurami ciepłe barwy gasną do szarości. */
export function getDayTint(gameHours, clarity = 1) {
  const hour = ((gameHours % 24) + 24) % 24;
  const next = DAY_TINTS.findIndex(([from]) => from > hour);
  if (next <= 0) return [255, 255, 255];
  const [h0, a] = DAY_TINTS[next - 1];
  const [h1, b] = DAY_TINTS[next];
  const t = (hour - h0) / (h1 - h0);
  const isNightEdge = next === 1 || next === DAY_TINTS.length - 1;
  return a.map((v, i) => {
    const clear = v + (b[i] - v) * t;
    return Math.round(isNightEdge ? clear : Math.min(clear, OVERCAST[i]) * (1 - clarity) + clear * clarity);
  });
}

/** Chmury co jakiś czas zasłaniają słońce na kilkanaście sekund: 1 to pełne słońce. `seconds` to czas, przez który płynie pogoda. */
export function getSunBreak(seconds) {
  const wave = 0.5 + 0.5 * Math.sin(seconds * 0.11) * Math.sin(seconds * 0.043 + 1.3);
  const t = Math.max(0, Math.min(1, (wave - 0.25) / 0.3));
  return t * t * (3 - 2 * t);
}

/** Przesuwa ten sam kształt od podstawy do czubka, żeby cień był jedną bryłą. */
function sweep(c, sun, height, drawAt) {
  const dx = sun.x * height;
  const dy = sun.y * height;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), dy) / 1.5));
  for (let i = 0; i <= steps; i++) {
    c.save();
    c.translate((dx * i) / steps, (dy * i) / steps);
    drawAt(c);
    c.restore();
  }
}

/** Słup z poprzeczką: długa, cienka kreska. */
function drawPoleShadow(c, pole, sun) {
  const dx = sun.x * POLE_HEIGHT;
  const dy = sun.y * POLE_HEIGHT;
  const steps = Math.ceil(Math.max(Math.abs(dx), dy));
  for (let i = 0; i <= steps; i++) c.fillRect(Math.round(pole.x + (dx * i) / steps), Math.round(pole.y + 1 + (dy * i) / steps), 2, 1);
  c.fillRect(Math.round(pole.x + dx) - 5, Math.round(pole.y + 1 + dy), 11, 2);
}

function drawFenceShadow(c, { x1, y1, x2, y2 }, sun) {
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x1 + sun.x * FENCE_HEIGHT, y1 + sun.y * FENCE_HEIGHT);
  c.lineTo(x2 + sun.x * FENCE_HEIGHT, y2 + sun.y * FENCE_HEIGHT);
  c.stroke();
}

/** Warstwa cieni zakotwiczona w świecie, rysowana od nowa po ruchu słońca, wyjściu poza zapas albo dojściu nowego terenu. */
export function createSunShadowLayer() {
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d');
  let key = '';
  let x0 = 0;
  let y0 = 0;

  function redraw(sun, casters) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.translate(-x0, -y0);
    c.fillStyle = '#05070a';
    c.strokeStyle = '#05070a';
    const isNear = (o) => o.x > x0 - REACH && o.x < x0 + canvas.width + REACH && o.y > y0 - REACH && o.y < y0 + canvas.height + REACH;
    for (const { trees, buildings, props, fences, poles } of casters) {
      for (const f of fences) if (!f.broken) drawFenceShadow(c, f, sun);
      for (const p of poles) if (isNear(p)) drawPoleShadow(c, p, sun);
      for (const p of props) if (isNear(p)) sweep(c, sun, PROP_HEIGHT, (g) => p.drawShadow(g, '#05070a'));
      for (const b of buildings) if (isNear(b)) drawBuildingShadow(c, b, sun, sweep);
      for (const t of trees) if (!t.inCore && isNear(t)) drawTreeShadow(c, t, sun); // pod zwartymi koronami dno i tak jest ciemne
    }
  }

  return {
    /** Cienie narysują się od nowa w następnej klatce. */
    forget() {
      key = '';
    },
    /**
     * @param {(x: number, y: number, w: number, h: number) => { key: string, casters: object[] }} getCasters obiekty z przygotowanego terenu
     */
    draw(ctx, camX, camY, viewW, viewH, gameHours, clarity, getCasters) {
      const light = getSunShadow(gameHours, clarity);
      if (!light || light.alpha < 0.01) return;
      const w = Math.ceil(viewW) + 2 * MARGIN;
      const h = Math.ceil(viewH) + 2 * MARGIN;
      const isOutside = canvas.width !== w || canvas.height !== h || camX < x0 || camY < y0 || camX > x0 + 2 * MARGIN || camY > y0 + 2 * MARGIN;
      if (isOutside) {
        if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
        x0 = Math.floor(camX) - MARGIN;
        y0 = Math.floor(camY) - MARGIN;
      }
      const ground = getCasters(x0, y0, w, h);
      const step = Math.round(gameHours / STEP_HOURS);
      const nextKey = `${x0},${y0},${w},${h}|${step}|${ground.key}`;
      if (nextKey !== key) {
        key = nextKey;
        redraw(getSunShadow(step * STEP_HOURS) ?? light, ground.casters);
      }
      ctx.save();
      ctx.globalAlpha = light.alpha;
      ctx.drawImage(canvas, Math.round(x0 - camX), Math.round(y0 - camY));
      ctx.restore();
    }
  };
}
