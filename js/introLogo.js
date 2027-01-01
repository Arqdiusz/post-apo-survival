// introLogo.js — rysunek czołówki twórcy (ARQDIUSZ, pad stoi za literę U). Czysta matematyka, bez DOM:
// ten sam czas daje zawsze tę samą klatkę, więc klatki da się oglądać w Node. Odtwarza ją js/intro.js.
//
// Pad spada na drogę, grunt pęka, odpryski zawisają i składają się w litery, a pad odwraca się i wpada
// na swoje miejsce. Guziki wracają ostatnie, potem wiatr rozwiewa całość i odsłania ekran startowy.
// Współrzędne logo są w „pikselach znaku”: tabliczka ma 166×136, lewy górny róg to (0, 0).

const LOGO_W = 166;
const LOGO_H = 136;
const GROUND_Y = 130;

/** Chwile czołówki w sekundach. */
const FALL_AT = 0.3;
const HIT_AT = 0.86;
/** Zatrzymany kadr przy uderzeniu. */
const HIT_STOP = 0.07;
const PLATE_AT = 1.5;
const LETTERS_AT = 1.86;
const LETTER_STEP = 0.085;
const LAND_AT = 2.62;
const BUTTONS_AT = 2.86;
const BUTTON_STEP = 0.11;
const GLINT_AT = 3.5;
const WIND_AT = 4.3;
export const INTRO_SEC = 5.5;
/** Chwila, od której znak jest kompletny i spokojny (obraz przy ograniczonym ruchu). */
export const INTRO_STILL_SEC = 4.2;

const rgb = (r, g, b) => [r, g, b];
const CREAM = rgb(233, 231, 216);
const WHITE = rgb(255, 255, 250);
const PLATE = rgb(5, 5, 6);
const PAD = rgb(165, 122, 212);
const PAD_LIGHT = rgb(206, 174, 240);
const SOCKET = rgb(88, 62, 122);
const STONE = rgb(126, 115, 94);
const DUST = [rgb(54, 48, 39), rgb(84, 75, 60), rgb(122, 110, 88)];
const SKY = [rgb(16, 16, 18), rgb(27, 26, 26), rgb(42, 38, 34), rgb(62, 54, 44)];
const FAR = rgb(15, 14, 13);
/** Tło jest szersze od kadru, żeby wstrząs nie odsłaniał brzegu. */
const EDGE = 8;

/** Kształty liter: prostokąty [x0, y0, x1, y1] zdjęte z logo Arka; `cut` to otwory. Kolejność czytania. */
const LETTERS = [
  { add: [[12, 6, 34, 15], [6, 15, 40, 59]], cut: [[16, 16, 30, 29], [16, 39, 30, 59]] },
  { add: [[46, 6, 74, 15], [46, 15, 80, 34], [46, 34, 67, 40], [46, 40, 56, 59], [62, 40, 74, 49], [70, 49, 80, 59]], cut: [[56, 16, 70, 29]] },
  { add: [[92, 6, 114, 15], [86, 15, 120, 50], [92, 50, 114, 60], [103, 60, 120, 70]], cut: [[96, 16, 110, 49]] },
  { add: [[126, 6, 154, 15], [126, 15, 160, 50], [126, 50, 154, 59]], cut: [[136, 16, 150, 49]] },
  { add: [[6, 76, 18, 86], [6, 92, 18, 130]], cut: [] },
  { add: [[93, 76, 120, 86], [88, 81, 98, 98], [88, 98, 115, 103], [93, 103, 120, 108], [110, 108, 120, 120], [88, 120, 120, 130]], cut: [] },
  { add: [[125, 76, 160, 86], [149, 86, 160, 92], [143, 92, 160, 97], [137, 97, 154, 103], [131, 103, 149, 108], [125, 108, 143, 114], [125, 114, 137, 120], [125, 120, 160, 130]], cut: [] }
];
const PLATE_RECTS = [[12, 0, 155, 6], [0, 5, 166, 136]];

/** Pad w układzie własnym, środek w (0, 0), uchwytami do góry, czyli tak, jak czyta się go jako U. */
const PAD_RECTS = [[-27, -23, -15, -7], [-27, -14, -9, -7], [15, -23, 27, -7], [9, -14, 27, -7], [-27, -7, 27, 17], [-26, 17, 26, 21], [-22, 21, 22, 25]];
const DPAD_RECTS = [[12, -1, 17, 16], [6, 5, 23, 10]];
const BUTTONS = [
  { x: -12, y: 2, color: rgb(8, 136, 217) },
  { x: -6, y: 8, color: rgb(119, 199, 68) },
  { x: -12, y: 14, color: rgb(253, 203, 54) },
  { x: -18, y: 8, color: rgb(232, 43, 56) }
];
const BUTTON_R = 2.6;
const PAD_R = 38;
const PAD_HOME = { x: 54.5, y: 95, turn: -16 * Math.PI / 180 };
const PAD_HIT = { x: 62, y: 99, turn: 200 * Math.PI / 180 };
const PAD_START_TURN = 75 * Math.PI / 180;
/** Ile pad obraca się w odbiciu: półtora obrotu kończy się dokładnie w pozie z logo. */
const PAD_FLIP = PAD_HOME.turn + 4 * Math.PI - PAD_HIT.turn;
const HIT_X = 62;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const part = (t, from, length) => clamp01((t - from) / length);
const lerp = (a, b, k) => a + (b - a) * k;
const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const smooth = (k) => k * k * (3 - 2 * k);
const isInside = (rects, x, y) => rects.some(([x0, y0, x1, y1]) => x >= x0 && x < x1 && y >= y0 && y < y1);
const pack = (c) => (0xff000000 | (Math.round(c[2]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[0])) >>> 0;

/** Skośny odblask przebiega przez gotowy znak. */
function isGlint(t, x, y) {
  const k = (t - GLINT_AT) * 420 - x - y * 0.5;
  return (k > 0 && k < 15) || (k > 20 && k < 24);
}

/** Powtarzalny szum 0–1 z dwóch liczb całkowitych. */
function hash(a, b) {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Dzieli literę na nieregularne odpryski: każdy piksel należy do najbliższego z rozrzuconych punktów. */
function breakLetter(letter, index) {
  const pixels = [];
  for (let y = 0; y < LOGO_H; y++) {
    for (let x = 0; x < LOGO_W; x++) {
      if (isInside(letter.add, x, y) && !isInside(letter.cut, x, y)) pixels.push([x, y]);
    }
  }
  const count = Math.round(pixels.length / 58);
  const seeds = Array.from({ length: count }, (_, i) => pixels[Math.floor((i + hash(i, index * 31 + 7)) / count * pixels.length)]);
  const groups = seeds.map(() => []);
  for (const p of pixels) {
    let best = 0;
    let bestD = Infinity;
    seeds.forEach(([sx, sy], i) => {
      const d = (p[0] - sx) ** 2 + (p[1] - sy) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    });
    groups[best].push(p);
  }
  const lockAt = LETTERS_AT + index * LETTER_STEP;
  const center = pixels.reduce((sum, p) => [sum[0] + p[0] / pixels.length, sum[1] + p[1] / pixels.length], [0, 0]);
  const shards = groups.filter((g) => g.length).map((group, i) => {
    const x = Math.round(group.reduce((s, p) => s + p[0], 0) / group.length);
    const y = Math.round(group.reduce((s, p) => s + p[1], 0) / group.length);
    const r = Math.ceil(Math.max(...group.map((p) => Math.hypot(p[0] - x, p[1] - y)))) + 1;
    const size = r * 2 + 1;
    const mask = new Uint8Array(size * size);
    for (const p of group) mask[(p[1] - y + r) * size + p[0] - x + r] = 1;
    const key = index * 100 + i;
    const angle = -Math.PI / 2 + (hash(key, 1) - 0.5) * 2.7;
    const reach = 45 + hash(key, 2) * 105;
    return {
      x, y, r, size, mask,
      fromX: HIT_X + (hash(key, 3) - 0.5) * 46,
      // Zawisają w chmurze nad miejscem uderzenia, trochę już po swojej stronie
      hangX: lerp(HIT_X + Math.cos(angle) * reach * 1.25, x, 0.3),
      hangY: Math.min(GROUND_Y - 5, lerp(GROUND_Y + Math.sin(angle) * reach, y, 0.25)),
      spin: (hash(key, 4) - 0.5) * 15,
      lockAt: lockAt - hash(key, 5) * 0.07
    };
  });
  return { shards, lockAt, x: center[0], y: center[1] };
}

/** Tabliczka pod literami składa się z kafli 8×8, od miejsca uderzenia na zewnątrz. */
function buildPlate() {
  const tiles = new Map();
  for (let y = 0; y < LOGO_H; y++) {
    for (let x = 0; x < LOGO_W; x++) {
      if (!isInside(PLATE_RECTS, x, y)) continue;
      const bx = x >> 3;
      const by = y >> 3;
      const key = by * 100 + bx;
      if (!tiles.has(key)) tiles.set(key, { at: PLATE_AT + Math.hypot(bx * 8 - HIT_X, by * 8 - GROUND_Y) / 520 + hash(bx, by + 70) * 0.06, pixels: [] });
      tiles.get(key).pixels.push([x, y]);
    }
  }
  return [...tiles.values()];
}

/** Pęknięcia rozchodzące się w gruncie od miejsca uderzenia: [x, y, odległość od początku]. */
function buildCracks() {
  const cracks = [];
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1;
    let x = HIT_X + side * i * 1.5;
    let y = GROUND_Y + 1;
    const steep = 0.12 + hash(i, 51) * 0.5;
    const length = 50 + hash(i, 52) * 110;
    for (let step = 0; step < length; step++) {
      cracks.push([Math.round(x), Math.round(y), step]);
      x += side;
      if (hash(i * 400 + step, 53) < steep) y += hash(step, i + 54) < 0.82 ? 1 : -1;
      y = Math.max(GROUND_Y + 1, y);
    }
  }
  return cracks;
}

/** Nieruchome tło: brudne niebo, słupy na horyzoncie i droga w przekroju. */
function paintBackdrop(w, h, oy) {
  const out = new Uint32Array(w * h);
  const ground = oy + GROUND_Y;
  const set = (x, y, c) => { if (x >= 0 && x < w && y >= 0 && y < h) out[y * w + x] = pack(c); };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dither = BAYER[(y & 3) * 4 + (x & 3)];
      if (y < ground) {
        // Najjaśniej nisko, za miejscem upadku
        const side = Math.abs(x - w / 2) / (w / 2);
        const level = clamp01((y / ground) ** 1.5 * (1.1 - side * 0.5)) * 3;
        set(x, y, SKY[Math.min(3, Math.floor(level + dither))]);
      } else {
        const depth = (y - ground) / Math.max(1, h - ground);
        const grain = hash(x, y);
        const base = mix(rgb(40, 36, 30), rgb(14, 13, 12), clamp01(depth * 1.1 + (dither - 0.5) * 0.22));
        set(x, y, y === ground ? mix(rgb(78, 70, 56), rgb(50, 45, 37), grain) : mix(base, grain > 0.5 ? STONE : PLATE, grain > 0.96 || grain < 0.05 ? 0.3 : 0));
      }
    }
  }
  // Rząd słupów: dalej mniejszy, przewody zwisają
  const poles = [-0.02, 0.1, 0.9, 1.04].map((k, i) => ({ x: Math.round(w * k), tall: [66, 52, 58, 76][i], lean: [0, 2, -1, 0][i] }));
  for (const { x, tall, lean } of poles) {
    for (let i = 0; i < tall; i++) set(x + Math.round(lean * i / tall), ground - 1 - i, FAR);
    for (let i = -6; i <= 6; i++) set(x + lean + i, ground - tall + 4, FAR);
    for (const i of [-6, 6]) set(x + lean + i, ground - tall + 3, FAR);
  }
  for (const [a, b] of [[poles[0], poles[1]], [poles[2], poles[3]]]) {
    for (const off of [-6, 6]) {
      for (let x = a.x + a.lean + off; x <= b.x + b.lean + off; x++) {
        const k = (x - a.x - a.lean - off) / (b.x + b.lean - a.x - a.lean);
        set(x, Math.round(ground + 3 - lerp(a.tall, b.tall, k) + Math.sin(k * Math.PI) * 9), FAR);
      }
    }
  }
  // Sucha trawa na poboczu, z dala od znaku
  for (let x = 0; x < w; x++) {
    const away = Math.abs(x - w / 2) - LOGO_W / 2;
    if (hash(x, 90) > 0.34 + clamp01(away / 70) * 0.2 - 0.3 * (hash(x >> 4, 91) > 0.6 ? 0 : 1) * 0.5) continue;
    const tall = 1 + Math.floor(hash(x, 92) * (2 + clamp01(away / 50) * 4));
    for (let i = 1; i <= tall; i++) set(x + (i > 2 ? 1 : 0), ground - i, mix(rgb(34, 31, 25), rgb(72, 64, 47), i / 7));
  }
  return out;
}

/** Przygotowuje scenę w rozmiarze `w`×`h`. Zwraca funkcję rysującą chwilę `t` do bufora ABGR. */
export function createIntroLogo(w, h) {
  const ox = Math.round((w - LOGO_W) / 2);
  const oy = Math.round((h - LOGO_H) / 2) - 2;
  const backdrop = paintBackdrop(w + EDGE * 2, h + EDGE * 2, oy + EDGE);
  const letters = LETTERS.map(breakLetter);
  const cracks = buildCracks();
  const plate = buildPlate();
  const logo = new Uint32Array(w * h);
  let out = null;
  let shakeX = 0;
  let shakeY = 0;

  function put(x, y, color) {
    const px = Math.round(x) + ox + shakeX;
    const py = Math.round(y) + oy + shakeY;
    if (px >= 0 && px < w && py >= 0 && py < h) out[py * w + px] = color;
  }
  /** Przezroczystość w stylu pixel-art: rzadsza siatka pikseli zamiast mieszania barw. */
  function putSoft(x, y, color, alpha) {
    const px = Math.round(x);
    const py = Math.round(y);
    if (alpha > BAYER[(py & 3) * 4 + (px & 3)]) put(px, py, color);
  }

  function drawBackdrop(t) {
    const lit = part(t, 0, 0.3);
    for (let y = 0; y < h; y++) {
      const from = (y + EDGE - shakeY) * (w + EDGE * 2) + EDGE - shakeX;
      for (let x = 0; x < w; x++) {
        out[y * w + x] = lit === 1 || lit > BAYER[(y & 3) * 4 + (x & 3)] ? backdrop[from + x] : 0xff090a0a;
      }
    }
  }

  function drawCracks(t) {
    const reach = Math.max(0, t - HIT_AT) * 620;
    const deep = pack(rgb(7, 7, 7));
    const edge = pack(rgb(92, 82, 65));
    for (const [x, y, at] of cracks) {
      if (at > reach) continue;
      put(x, y, deep);
      if (at % 3 && y > GROUND_Y + 1) put(x, y + 1, edge);
    }
    if (t < HIT_AT) return;
    for (let x = -13; x <= 13; x++) {
      for (let y = 0; y < 4 - Math.abs(x) / 4 + hash(x, 60); y++) put(HIT_X + x, GROUND_Y + y, deep);
    }
  }

  /** Cień zbiera się pod spadającym padem. */
  function drawFallShadow(t) {
    const k = part(t, FALL_AT, HIT_AT - FALL_AT);
    if (!k || t > HIT_AT + 0.2) return;
    const half = lerp(46, 24, k);
    for (let x = -half; x <= half; x++) {
      for (let y = 0; y < 3; y++) putSoft(HIT_X + x, GROUND_Y + y, 0xff080808, k * k * (1.1 - Math.abs(x) / half));
    }
  }

  function drawDust(t, at, x0, power, seed, stay) {
    const age = t - at;
    if (age < 0 || age > 1.6) return;
    for (let i = 0; i < 30; i++) {
      const side = i % 2 ? 1 : -1;
      const life = (0.6 + hash(i, seed) * 0.9) * stay;
      const k = age / life;
      if (k >= 1) continue;
      const spread = 1 - Math.exp(-4.2 * k);
      const x = x0 + side * (6 + spread * (14 + hash(i, seed + 1) * 105 * power));
      const y = GROUND_Y - 2 - spread * hash(i, seed + 2) * 26 * power - k * 6;
      const r = (2.5 + spread * (5 + hash(i, seed + 3) * 10)) * (0.55 + 0.45 * power);
      const alpha = (1 - k) ** 1.4 * 0.95;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const d = Math.hypot(dx, dy) / r;
          if (d > 1 || y + dy >= GROUND_Y + 1) continue;
          const tone = (dx - dy) / r * 0.7 + (BAYER[(Math.round(y + dy) & 3) * 4 + (Math.round(x + dx) & 3)] - 0.5);
          putSoft(x + dx, y + dy, pack(DUST[tone > 0.45 ? 2 : tone > -0.35 ? 1 : 0]), alpha * (1.25 - d * d));
        }
      }
    }
  }

  /** Kawałki asfaltu i iskry: zwykły rzut z odbiciem od drogi. */
  function drawDebris(t, at, x0, count, power, seed, isStaying) {
    const age = t - at;
    if (age < 0) return;
    for (let i = 0; i < count; i++) {
      const isSpark = i % 4 === 0;
      const vx = (hash(i, seed) - 0.5) * 340 * power;
      let vy = -(70 + hash(i, seed + 1) * 200) * power;
      const gravity = 430;
      let sec = age;
      let y = vy * sec + gravity * sec * sec / 2;
      let x = x0 + vx * 0.9 * (1 - Math.exp(-1.6 * age));
      const fall = -2 * vy / gravity;
      if (sec > fall) {
        sec -= fall;
        vy *= 0.35;
        y = sec < -2 * vy / gravity ? vy * sec + gravity * sec * sec / 2 : 0;
        x = x0 + vx * 0.9 * (1 - Math.exp(-1.6 * Math.min(age, fall * 1.4)));
      }
      if (isSpark) {
        if (age > 0.5) continue;
        const color = pack(age < 0.12 ? rgb(255, 244, 205) : age < 0.28 ? rgb(244, 190, 96) : rgb(176, 96, 44));
        put(x, GROUND_Y - 1 + y, color);
        put(x - vx * 0.012, GROUND_Y - 1 + y - vy * 0.008, color);
        continue;
      }
      if (!isStaying && age > 0.35 + hash(i, seed + 4) * 0.35) continue;
      const size = 1 + Math.floor(hash(i, seed + 2) * 3);
      const color = pack(mix(rgb(38, 34, 28), STONE, hash(i, seed + 3)));
      for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) put(x + dx, GROUND_Y - size + y + dy, color);
    }
  }

  /** Błysk uderzenia: krótki, rozsiany krąg, bez rozjaśniania całego ekranu. */
  function drawFlash(t, at, x0, y0, radius, length) {
    const k = (t - at) / length;
    if (k < 0 || k >= 1) return;
    const r = radius * (0.45 + 0.55 * Math.sqrt(k));
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const d = Math.hypot(dx, dy * 1.5) / r;
        if (d < 1 && y0 + dy < GROUND_Y + 3) putSoft(x0 + dx, y0 + dy, pack(d < 0.4 ? WHITE : d < 0.7 ? CREAM : PAD_LIGHT), (1 - k) * (1 - d) * 1.5);
      }
    }
  }

  /** Fala po gruncie odsuwa się od uderzenia. */
  function drawWave(t, at, x0, power) {
    const k = part(t, at, 0.34);
    if (!k || k === 1) return;
    const r = 12 + k * 190 * power;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 16; i++) {
        const tall = (1 - k) * 7 * power * Math.sin(i / 16 * Math.PI);
        for (let y = 0; y < tall; y++) put(x0 + side * (r - i), GROUND_Y - y, pack(y > tall - 1.5 ? DUST[2] : DUST[1]));
      }
    }
  }

  function drawPlate(t) {
    if (t < PLATE_AT) return;
    for (const tile of plate) {
      if (t <= tile.at) continue;
      const color = pack(t - tile.at < 0.045 ? SOCKET : PLATE);
      for (const [x, y] of tile.pixels) put(x, y, color);
    }
  }

  /** Po wpadnięciu pada litery podskakują: najpierw te najbliżej. */
  function getHop(t, x, y) {
    const age = t - LAND_AT - Math.hypot(x - PAD_HOME.x, y - PAD_HOME.y) / 900;
    return age > 0 && age < 0.26 ? -Math.round(Math.sin(age / 0.26 * Math.PI) * 4) : 0;
  }

  function drawLetters(t) {
    if (t < HIT_AT + HIT_STOP) return;
    const age = t - HIT_AT - HIT_STOP;
    for (const letter of letters) {
      const since = t - letter.lockAt;
      const dy = since > 0 && since < 0.07 ? 2 : getHop(t, letter.x, letter.y);
      for (const shard of letter.shards) {
        const pull = part(t, shard.lockAt - 0.42, 0.42) ** 3;
        const burst = 1 - Math.exp(-5.5 * age);
        const float = Math.sin(age * 2.2 + shard.spin) * 2 + age * age * 5;
        const x = lerp(lerp(shard.fromX, shard.hangX, burst), shard.x, pull);
        const y = lerp(lerp(GROUND_Y + 3, shard.hangY, burst) + float, shard.y, pull) + (pull === 1 ? dy : 0);
        // Obrót zwalnia w zawieszeniu i gaśnie dokładnie na miejscu
        const turn = shard.spin * (0.25 + 0.75 * burst + age * 0.16) * (1 - pull);
        const color = pack(pull === 1 && since < 0.05 ? WHITE : mix(STONE, CREAM, 0.25 + 0.75 * clamp01(pull * 1.4 + age * 0.3)));
        drawShard(shard, x, y, turn, color, t);
        // Smuga pędu w ostatniej chwili lotu
        if (pull > 0.1 && pull < 1) {
          const back = part(t - 0.03, shard.lockAt - 0.42, 0.42) ** 3;
          const bx = lerp(shard.hangX, shard.x, back);
          const by = lerp(shard.hangY + float, shard.y, back);
          for (let i = 1; i <= 8; i++) putSoft(lerp(x, bx, i / 8), lerp(y, by, i / 8), pack(CREAM), 0.8 - i * 0.08);
        }
      }
    }
  }

  function drawShard(shard, x, y, turn, color, t) {
    const white = pack(WHITE);
    const { r, size, mask } = shard;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const u = Math.round(dx * cos + dy * sin) + r;
        const v = Math.round(dy * cos - dx * sin) + r;
        if (u >= 0 && u < size && v >= 0 && v < size && mask[v * size + u]) put(x + dx, y + dy, isGlint(t, x + dx, y + dy) ? white : color);
      }
    }
  }

  /** Położenie pada w chwili `t`. */
  function getPad(t) {
    if (t < HIT_AT) {
      const k = Math.max(0, (t - FALL_AT) / (HIT_AT - FALL_AT));
      return { x: lerp(PAD_HIT.x + 16, PAD_HIT.x, k), y: lerp(-oy - PAD_R - 4, PAD_HIT.y, k * k), turn: lerp(PAD_START_TURN, PAD_HIT.turn, k) };
    }
    const k = part(t, HIT_AT + HIT_STOP, LAND_AT - HIT_AT - HIT_STOP);
    // W górze czas zwalnia, a potem pad spada szybciej, niż się wznosił
    const slow = k < 0.5 ? 0.5 - 0.5 * (1 - 2 * k) ** 1.7 : 0.5 + 0.5 * (2 * k - 1) ** 2.1;
    const rise = 4 * slow * (1 - slow);
    return {
      x: lerp(PAD_HIT.x, PAD_HOME.x, k),
      y: lerp(PAD_HIT.y, PAD_HOME.y, smooth(k)) - rise * 78,
      turn: k === 1 ? PAD_HOME.turn : PAD_HIT.turn + PAD_FLIP * lerp(k, slow, 0.45)
    };
  }

  function drawPad(t) {
    if (t < FALL_AT) return;
    const pad = getPad(t);
    const isHit = (t >= HIT_AT && t < HIT_AT + HIT_STOP * 0.6) || (t >= LAND_AT && t < LAND_AT + 0.045);
    const isMoving = t < HIT_AT || (t > HIT_AT + HIT_STOP && t < LAND_AT);
    if (isMoving) {
      for (let i = 4; i >= 1; i--) drawPadShape(getPad(t - i * 0.014), 0.5 - i * 0.1, t, false);
    }
    drawPadShape(pad, 1, t, isHit);
    drawButtons(t, pad);
  }

  function drawPadShape({ x, y, turn }, alpha, t, isHit) {
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const cx = Math.round(x);
    const cy = Math.round(y);
    const body = pack(isHit ? WHITE : PAD);
    const isGhost = alpha < 1;
    for (let dy = -PAD_R; dy <= PAD_R; dy++) {
      for (let dx = -PAD_R; dx <= PAD_R; dx++) {
        const u = dx * cos + dy * sin;
        const v = dy * cos - dx * sin;
        if (!isInside(PAD_RECTS, u, v)) continue;
        if (isGhost) {
          putSoft(cx + dx, cy + dy, body, alpha);
          continue;
        }
        const isSocket = t >= HIT_AT && BUTTONS.some((b) => Math.abs(u - b.x) < BUTTON_R && Math.abs(v - b.y) < BUTTON_R);
        put(cx + dx, cy + dy, isInside(DPAD_RECTS, u, v) ? pack(PLATE) : isSocket && !isHit ? pack(SOCKET) : isGlint(t, cx + dx, cy + dy) ? pack(PAD_LIGHT) : body);
      }
    }
  }

  /** Guziki wypadają przy uderzeniu i wracają na koniec, jeden po drugim. */
  function drawButtons(t, pad) {
    const at = (p, u, v) => [Math.round(p.x) + u * Math.cos(p.turn) - v * Math.sin(p.turn), Math.round(p.y) + u * Math.sin(p.turn) + v * Math.cos(p.turn)];
    BUTTONS.forEach((button, i) => {
      const lockAt = BUTTONS_AT + i * BUTTON_STEP;
      let [x, y] = at(pad, button.x, button.y);
      let { turn } = pad;
      const isLoose = t > HIT_AT + HIT_STOP && t < lockAt;
      if (isLoose) {
        const from = at(PAD_HIT, button.x, button.y);
        const home = at(PAD_HOME, button.x, button.y);
        const age = t - HIT_AT - HIT_STOP;
        const pull = part(t, lockAt - 0.34, 0.34) ** 2.4;
        const burst = 1 - Math.exp(-4 * age);
        const float = Math.sin(age * 3 + i * 1.7) * 3;
        x = lerp(lerp(from[0], [20, 74, 98, -14][i], burst), home[0], pull);
        y = lerp(lerp(from[1], [-8, -18, 2, 22][i], burst) + float, home[1], pull);
        turn = lerp(age * (i % 2 ? 7 : -6), PAD_HOME.turn, pull);
      }
      const since = t - lockAt;
      const r = BUTTON_R + (since > 0 && since < 0.09 ? 1.4 : 0) + (isLoose ? 0.5 : 0);
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      const color = pack(since > 0 && since < 0.045 ? WHITE : button.color);
      for (let dy = -6; dy <= 6; dy++) {
        for (let dx = -6; dx <= 6; dx++) {
          const px = Math.round(x) + dx;
          const py = Math.round(y) + dy;
          const u = (px - x) * cos + (py - y) * sin;
          const v = (py - y) * cos - (px - x) * sin;
          if (Math.abs(u) < r && Math.abs(v) < r) put(px, py, color);
        }
      }
      // Kliknięcie: cztery iskry w kolorze guzika
      if (since > 0 && since < 0.2) {
        const d = 6 + since * 60;
        for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          for (let j = 0; j < 3; j++) putSoft(x + sx * (d + j), y + sy * (d + j), pack(button.color), 1.2 - since * 5);
        }
      }
    });
  }

  function drawMotes(t) {
    for (let i = 0; i < 26; i++) {
      const x = ((hash(i, 80) * w + t * (5 + hash(i, 81) * 9)) % w) - ox;
      const y = hash(i, 82) * (oy + GROUND_Y) - oy + Math.sin(t * 0.9 + i) * 3;
      putSoft(x, y, pack(DUST[1]), part(t, 0.1, 0.4) * (0.3 + hash(i, 83) * 0.7));
    }
  }

  function drawMark(t) {
    drawPlate(t);
    drawLetters(t);
    drawPad(t);
  }

  /** Wiatr z lewej rozwiewa znak, a tło przeciera się i odsłania ekran pod spodem. */
  function drawWind(t) {
    const age = t - WIND_AT;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const front = (age - 0.22) * 1.5 - x / w * 0.62 - hash(x >> 2, y >> 1) * 0.16;
        if (front > BAYER[(y & 3) * 4 + (x & 3)] * 0.3) out[y * w + x] = 0;
      }
    }
    for (let y = 0; y < LOGO_H; y += 2) {
      for (let x = 0; x < LOGO_W; x += 2) {
        const sx = x + ox;
        const sy = y + oy;
        if (sx < 0 || sy < 0 || sx >= w - 1 || sy >= h - 1) continue;
        const gone = age - x / LOGO_W * 0.42 - hash(x >> 1, y >> 1) * 0.2 - hash(x >> 4, y >> 3) * 0.1;
        const isBlown = gone > 0;
        if (gone > 0.5) continue;
        const k = Math.max(0, gone) / 0.5;
        const blow = isBlown ? gone * 60 + gone * gone * (260 + hash(x, y) * 300) : 0;
        const lift = isBlown ? gone * gone * (hash(y, x) - 0.72) * 190 + Math.sin(gone * 9 + y * 0.12) * gone * 12 : 0;
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            const color = logo[(sy + dy) * w + sx + dx];
            if (!color || (isBlown && hash(x + dx, y * 3 + dy) < k * 1.1)) continue;
            put(x + dx + blow, y + dy + lift, color);
          }
        }
      }
    }
  }

  /** Rysuje chwilę `t` do `target` (Uint32Array w×h, kolejność bajtów RGBA; 0 = przezroczyste). */
  return function draw(target, t) {
    out = target;
    const shake = Math.max(6 * (1 - (t - HIT_AT) / 0.42) * (t >= HIT_AT), 3.4 * (1 - (t - LAND_AT) / 0.26) * (t >= LAND_AT), 0);
    const tick = Math.floor(t * 40);
    shakeX = Math.round((hash(tick, 11) - 0.5) * shake * 1.3);
    shakeY = Math.round((hash(tick, 12) - 0.5) * shake * 2);
    drawBackdrop(t);
    drawMotes(t);
    drawFallShadow(t);
    drawCracks(t);
    // Kawałki drogi lecą przed padem, a gdy stanie tabliczka, leżą za nią
    const drawChips = () => drawDebris(t, HIT_AT + 0.02, HIT_X, 54, 1, 30, true);
    if (t >= PLATE_AT) drawChips();
    if (t >= WIND_AT) {
      // Sam znak na pustym tle, żeby wiatr niósł tylko jego piksele
      out = logo;
      logo.fill(0);
      drawMark(t);
      out = target;
      drawWind(t);
      return;
    }
    drawWave(t, HIT_AT, HIT_X, 1);
    drawFlash(t, HIT_AT, HIT_X, GROUND_Y, 92, 0.16);
    drawDust(t, HIT_AT, HIT_X, 1, 20, 1);
    drawMark(t);
    if (t < PLATE_AT) drawChips();
    drawWave(t, LAND_AT, PAD_HOME.x, 0.5);
    drawDust(t, LAND_AT, PAD_HOME.x, 0.6, 40, 0.6);
    drawDebris(t, LAND_AT, PAD_HOME.x, 18, 0.55, 45, false);
  };
}
