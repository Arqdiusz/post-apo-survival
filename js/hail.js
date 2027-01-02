// hail.js — grad w czasie frontu: kiedy pada, jak odbija się od ziemi, bieleje na niej i topnieje.
// Uderzenia dużych brył i ich skutki: js/hailStrike.js. Pora gradu wynika z numeru frontu, więc po wczytaniu jest ta sama.
import { rand2D } from './world.js';

/** Front dzieli się na odcinki po `slot` godzin, w każdym z szansą `chance` raz sypnie. Śnieżyca i mgła są bez gradu. */
const SHOWERS = Object.freeze({
  storm: { slot: 3.2, chance: 0.85 },
  rain: { slot: 4.5, chance: 0.7 },
  windstorm: { slot: 5, chance: 0.65 }
});
const FIRST_HOUR = 24; // pierwszego dnia gry grad nie pada
const MELT_HOURS = 0.7;
const FALLING = 90;
const BOUNCING = 110;
const BOUNCE_SEC = 0.42;
const CELL = 7;
const TILE_CELLS = 24;
const TILE = CELL * TILE_CELLS;
const STAGES = 24;
const PAINTS_PER_FRAME = 3;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** Wszystkie opady gradu w tym froncie, po kolei (godziny gry). Żaden nie trwa dłużej niż 40 minut. */
export function getHailWindows({ weatherSeed = 0, frontIndex = 0, _cycle: cycle }) {
  const roll = (i) => rand2D(weatherSeed >>> 0, frontIndex, i, 977);
  if (cycle?.hasHail) return [{ id: frontIndex * 16, from: cycle.frontStartHours, to: cycle.frontStartHours + 0.6 }];
  const shower = SHOWERS[cycle?.frontType];
  if (!shower) return [];
  const list = [];
  for (let i = 0; i * shower.slot + 2 < cycle.frontHours && i < 16; i++) {
    const room = Math.min(shower.slot, cycle.frontHours - i * shower.slot) - 1.7;
    const from = cycle.frontStartHours + i * shower.slot + 0.3 + roll(i * 3 + 1) * Math.max(0, room);
    if (roll(i * 3) < shower.chance && from >= FIRST_HOUR) list.push({ id: frontIndex * 16 + i, from, to: from + 0.4 + roll(i * 3 + 2) * 0.26 });
  }
  return list;
}

/** Opad, który trwa, topnieje albo dopiero będzie; `null`, gdy w tym froncie już nic nie spadnie. */
export function getHailWindow(weather) {
  return getHailWindows(weather).find((span) => weather.gameHours <= span.to + MELT_HOURS) ?? null;
}

/** @returns {{ fall: number, lie: number }} ile sypie i ile leży na ziemi, oba 0..1 */
export function getHail(weather) {
  const span = getHailWindow(weather);
  const now = weather.gameHours;
  if (!span || now < span.from || now > span.to + MELT_HOURS) return { fall: 0, lie: 0 };
  const fall = clamp01(Math.min((now - span.from) / 0.05, (span.to - now) / 0.08));
  const grown = clamp01((now - span.from) / (span.to - span.from));
  return { fall, lie: now <= span.to ? Math.sqrt(grown) : 1 - (now - span.to) / MELT_HOURS };
}

/**
 * Ziarna leżące na ziemi. Kafel dostaje tylko nowe ziarna, a od początku rysuje się dopiero przy topnieniu.
 * @param {(x: number, y: number) => boolean} isWater na rzece grad nie leży
 */
export function createHailGround({ isWater }) {
  const tiles = new Map();

  function listGrains(seed, tx, ty) {
    const grains = [];
    for (let cy = ty * TILE_CELLS; cy < (ty + 1) * TILE_CELLS; cy++) {
      for (let cx = tx * TILE_CELLS; cx < (tx + 1) * TILE_CELLS; cx++) {
        const patch = 0.5 + 0.28 * Math.sin(cx / 7 + Math.sin(cy / 9) * 2) + 0.22 * Math.sin(cy / 5 - cx / 13);
        const need = rand2D(seed, cx, cy, 981) / (0.2 + 0.75 * patch);
        if (need > 1) continue;
        const x = Math.floor((cx + rand2D(seed, cx, cy, 982)) * CELL);
        const y = Math.floor((cy + rand2D(seed, cx, cy, 983)) * CELL);
        if (!isWater(x, y)) grains.push({ x: x - tx * TILE, y: y - ty * TILE, need });
      }
    }
    return grains.sort((p, q) => p.need - q.need);
  }

  function paint(tile, stage) {
    const c = tile.canvas.getContext('2d');
    if (stage < tile.stage) {
      c.clearRect(0, 0, TILE, TILE);
      tile.shown = 0;
    }
    const from = tile.shown;
    while (tile.shown < tile.grains.length && tile.grains[tile.shown].need <= stage / STAGES) tile.shown++;
    for (const [color, width, down] of [['rgba(30,34,40,0.35)', 2, 1], ['rgba(222,228,232,0.85)', 1, 0]]) {
      c.fillStyle = color;
      for (let i = from; i < tile.shown; i++) c.fillRect(tile.grains[i].x, tile.grains[i].y + down, width, 1);
    }
    tile.stage = stage;
  }

  return {
    forget: () => tiles.clear(),
    draw(ctx, camX, camY, w, h, lie, seed) {
      if (lie <= 0) {
        if (tiles.size > 0) tiles.clear();
        return;
      }
      const stage = Math.ceil(lie * STAGES);
      let budget = PAINTS_PER_FRAME;
      for (let ty = Math.floor(camY / TILE); ty * TILE < camY + h; ty++) {
        for (let tx = Math.floor(camX / TILE); tx * TILE < camX + w; tx++) {
          const key = `${tx},${ty}`;
          let tile = tiles.get(key);
          if ((!tile || tile.stage !== stage) && budget-- > 0) {
            if (!tile) {
              tile = { grains: listGrains(seed, tx, ty), canvas: Object.assign(document.createElement('canvas'), { width: TILE, height: TILE }), stage: 0, shown: 0 };
              tiles.set(key, tile);
            }
            paint(tile, stage);
          }
          if (tile) ctx.drawImage(tile.canvas, tx * TILE - camX, ty * TILE - camY);
        }
      }
    }
  };
}

/** Ziarna w locie i te, które właśnie odbiły się od ziemi. */
export function drawHailFall(ctx, camX, camY, w, h, { fall, seconds, windX, day = 1 }) {
  if (fall <= 0) return;
  ctx.save();
  ctx.globalAlpha *= 0.12 + 0.88 * day;
  const slope = Math.max(-0.45, Math.min(0.45, windX * 0.009));
  ctx.fillStyle = 'rgba(232,238,242,0.9)';
  for (let i = 0; i < BOUNCING * fall; i++) {
    const turn = seconds / BOUNCE_SEC + rand2D(5, i, 0, 991);
    const n = Math.floor(turn);
    const t = turn - n;
    // Miejsce upadku zależy od świata, więc ziarno nie ślizga się za kamerą
    const px = rand2D(5, i, n, 992) * w;
    const py = rand2D(5, i, n, 993) * h;
    const x = (((px - camX) % w) + w) % w;
    const y = (((py - camY) % h) + h) % h;
    const high = 3 + rand2D(5, i, n, 994) * 5;
    const side = (rand2D(5, i, n, 995) - 0.5) * 8 + slope * 10;
    ctx.fillRect(Math.round(x + side * t), Math.round(y - 4 * high * t * (1 - t)), t < 0.5 ? 2 : 1, 1);
  }
  ctx.fillStyle = 'rgba(214,224,232,0.72)';
  for (let i = 0; i < FALLING * fall; i++) {
    const speed = 560 + rand2D(5, i, 1, 996) * 180;
    const way = rand2D(5, i, 2, 997) * 4000 + seconds * speed;
    const y = way % (h + 20) - 10;
    const lane = rand2D(5, i, Math.floor(way / (h + 20)), 998) * (w + 200) - 100;
    const x = lane + slope * y;
    ctx.fillRect(Math.round(x), Math.round(y), i % 3 ? 1 : 2, 2);
    ctx.fillRect(Math.round(x - slope * 5), Math.round(y - 4), 1, 2);
  }
  ctx.restore();
}
