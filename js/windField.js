// windField.js — wiatr widać na polach: podmuch biegnie po trawie i zbożu i kładzie źdźbła falą.
// Zmienia tylko wygląd. Kępy wynikają z miejsca, więc po powrocie rosną tam, gdzie rosły.
import { FIELD_CONFIG, getFieldInfo, getGlobalMainRoadX, rand2D } from './world.js';

const CELL = 6;
const TILE_CELLS = 16;
const TILE = CELL * TILE_CELLS;
const TILES_PER_FRAME = 4;
const MAX_TILES = 160;
const PAD = 8;
const PAINTS_PER_SEC = 12;

/** Wysokość źdźbeł oraz kolory: poświata całej fali (`sheen`), cień u nasady, jasny spód pochylonego źdźbła i najjaśniejszy grzbiet fali. */
const PLANTS = Object.freeze({
  stubble: { chance: 0.9, height: 3, sheen: 'rgba(232,212,150,0.1)', stem: 'rgba(58,46,26,0.34)', tip: 'rgba(206,182,122,0.42)', crest: 'rgba(226,206,150,0.62)' },
  fallow: { chance: 0.85, height: 4, sheen: 'rgba(176,184,118,0.1)', stem: 'rgba(28,32,18,0.36)', tip: 'rgba(146,150,96,0.42)', crest: 'rgba(178,180,124,0.6)' },
  meadow: { chance: 0.8, height: 3, sheen: 'rgba(196,192,128,0.1)', stem: 'rgba(38,40,22,0.32)', tip: 'rgba(168,162,108,0.4)', crest: 'rgba(200,192,138,0.58)' }
});
const KINDS = Object.keys(PLANTS);

/** Siła fali 0..1 z prędkości wiatru: w ciszy trawa stoi, w burzy kładzie się cała. */
export const getWavePower = (speed) => Math.max(0, Math.min(1, (speed - 4) / 38));

/**
 * Jak mocno podmuch kładzie trawę w tym miejscu: 0..1.
 * @param {number} along położenie z wiatrem (px)
 * @param {number} across położenie w poprzek wiatru (px)
 * @param {number} travel droga, którą podmuch już przebył (px)
 */
export function getGustAt(along, across, travel) {
  const s = along - travel;
  const bend = Math.sin(across / 83 + travel / 900) * 1.3 + Math.sin(across / 31) * 0.35;
  const wave = 0.5 + 0.5 * Math.sin(s / 34 + bend);
  const group = 0.5 + 0.5 * Math.sin(s / 151 - across / 210 + bend * 0.6);
  return wave * wave * (0.35 + 0.65 * group);
}

/** @param {(x: number, y: number) => boolean} isGrassAt drogi i woda odpadają */
export function createWindField({ isGrassAt }) {
  const tiles = new Map();
  let travel = 0;
  let calls = 0;
  let seconds = 0;
  let lastDt = 0;

  function bake(seed, tx, ty) {
    const plants = [];
    for (let i = 0; i < TILE_CELLS * TILE_CELLS; i++) {
      const cx = tx * TILE_CELLS + (i % TILE_CELLS);
      const cy = ty * TILE_CELLS + Math.floor(i / TILE_CELLS);
      const x = Math.round((cx + rand2D(seed, cx, cy, 901)) * CELL);
      const y = Math.round((cy + rand2D(seed, cx, cy, 902)) * CELL);
      const u = x - getGlobalMainRoadX(y);
      const field = getFieldInfo(seed, u, y + u * FIELD_CONFIG.vSlope, x, y);
      const type = field.isMiedza ? 'meadow' : field.type;
      const plant = PLANTS[type];
      if (!plant || rand2D(seed, cx, cy, 903) > plant.chance || !isGrassAt(x, y)) continue;
      plants.push({ x, y, kind: KINDS.indexOf(type), stiff: 0.12 + rand2D(seed, cx, cy, 904) * 0.3 });
    }
    return plants;
  }

  function paint(tile, { speed, dir, getBoost }) {
    const size = TILE + PAD * 2;
    tile.canvas ??= Object.assign(document.createElement('canvas'), { width: size, height: size });
    tile.paintedAt = seconds;
    const c = tile.canvas.getContext('2d');
    c.clearRect(0, 0, size, size);
    const power = getWavePower(speed);
    const cos = Math.cos(dir);
    const sin = Math.sin(dir);
    const marks = PLANTS_ORDER.map(() => []);
    for (const plant of tile.plants) {
      const force = power + (getBoost ? getBoost(plant.x, plant.y) : 0);
      const lean = getGustAt(plant.x * cos + plant.y * sin, plant.y * cos - plant.x * sin, travel) * Math.min(1.25, 0.35 + force) - plant.stiff;
      if (lean <= 0.08) continue;
      const { height } = PLANTS[KINDS[plant.kind]];
      const reach = lean > 0.45 ? 3 : lean > 0.24 ? 2 : 1;
      const x = plant.x - tile.tx * TILE + PAD;
      const y = plant.y - tile.ty * TILE + PAD;
      const tipX = Math.round(cos * reach);
      const tipY = Math.round(sin * reach * 0.6) - height + (reach > 1 ? 1 : 0);
      if (reach > 1) marks[plant.kind * 4].push(x - 4, y - height - 1, 9, 6);
      marks[plant.kind * 4 + 1].push(x, y - height + 1, 1, height);
      marks[plant.kind * 4 + (reach > 2 ? 3 : 2)].push(x + Math.min(0, tipX), y + tipY, Math.max(1, Math.abs(tipX)), 1);
    }
    marks.forEach((list, i) => {
      if (list.length === 0) return;
      c.fillStyle = PLANTS_ORDER[i];
      for (let k = 0; k < list.length; k += 4) c.fillRect(list[k], list[k + 1], list[k + 2], list[k + 3]);
    });
  }

  return {
    forget: () => tiles.clear(),
    /** @param {number} speed prędkość wiatru z pogody */
    advance(dt, speed) {
      seconds += dt;
      lastDt = dt;
      travel += dt * (26 + speed * 1.7);
    },
    /**
     * @param {{ seed: number, speed: number, dir: number, isSnowy: boolean, getBoost?: (x: number, y: number) => number }} wind
     *   `getBoost` dokłada siły tam, gdzie właśnie wchodzi front
     */
    draw(ctx, camX, camY, w, h, wind) {
      const { seed, speed, isSnowy, getBoost = null } = wind;
      const isMoving = !isSnowy && (speed > 4 || getBoost);
      if (!isMoving) return;
      calls++;
      const seen = [];
      let budget = TILES_PER_FRAME;
      for (let ty = Math.floor((camY - PAD) / TILE); ty * TILE - PAD < camY + h; ty++) {
        for (let tx = Math.floor((camX - PAD) / TILE); tx * TILE - PAD < camX + w; tx++) {
          const key = `${tx},${ty}`;
          let tile = tiles.get(key);
          if (!tile) {
            if (budget-- <= 0) continue;
            tile = { tx, ty, plants: bake(seed, tx, ty), canvas: null, paintedAt: -1, used: 0 };
            tiles.set(key, tile);
          }
          tile.used = calls;
          if (tile.plants.length > 0) seen.push(tile);
        }
      }
      // Trawa porusza się kilkanaście razy na sekundę, a nie co klatkę: najpierw kafle malowane najdawniej
      const due = seen.filter((tile) => seconds - tile.paintedAt > 1 / PAINTS_PER_SEC || !tile.canvas);
      due.sort((p, q) => p.paintedAt - q.paintedAt).slice(0, Math.max(4, Math.ceil(seen.length * lastDt * PAINTS_PER_SEC))).forEach((tile) => paint(tile, wind));
      for (const tile of seen) if (tile.canvas) ctx.drawImage(tile.canvas, tile.tx * TILE - PAD - camX, tile.ty * TILE - PAD - camY);
      if (tiles.size > MAX_TILES) for (const [key, tile] of tiles) if (tile.used < calls) tiles.delete(key);
    }
  };
}
/** Kolejność rysowania: najpierw poświata, na niej źdźbła. */
const PLANTS_ORDER = KINDS.flatMap((kind) => [PLANTS[kind].sheen, PLANTS[kind].stem, PLANTS[kind].tip, PLANTS[kind].crest]);
