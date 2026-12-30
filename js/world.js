// Krok 1: Deterministyczny system chunków + kamera podążająca za rodziną
export const WORLD_CONFIG = Object.freeze({
  viewW: 960,
  viewH: 540,
  chunkW: 960,
  chunkH: 540,
  seed: "post-apo-road-trip",
  cacheLimit: 10,
});

// Szybki, powtarzalny hash (Mulberry32 / string seed)
export function hashCoords(seed, cx, cy) {
  const str = `${seed}:${cx}:${cy}`;
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return function rand() {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class ChunkManager {
  constructor(config = WORLD_CONFIG, chunkFactory = null) {
    this.config = config;
    this.chunkFactory = chunkFactory;
    this.cache = new Map(); // key: "cx,cy" -> HTMLCanvasElement
  }

  getChunkKey(cx, cy) {
    return `${cx},${cy}`;
  }

  createChunkCanvas(cx, cy) {
    const { chunkW, chunkH, seed } = this.config;

    if (this.chunkFactory) {
      const customChunk = this.chunkFactory(cx, cy);
      if (customChunk) return customChunk;
    }

    const rand = hashCoords(seed, cx, cy);
    const canvas = document.createElement("canvas");
    canvas.width = chunkW;
    canvas.height = chunkH;

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Nie udało się utworzyć kontekstu 2D dla chunku.");
    ctx.imageSmoothingEnabled = false;

    // Bazowy dithering suchych pól (spójny z paletą z STYLE_GUIDE.md)
    const palette = ["#5d5c3d", "#666342", "#525136", "#6e6846"];
    const step = 4;

    for (let y = 0; y < chunkH; y += step) {
      const furrowShift = ((y + cy * chunkH) % 24 < 6) ? -1 : 0;
      for (let x = 0; x < chunkW; x += step) {
        const checker = (((x + y) >> 2) & 1) === 0 ? 0 : 1;
        const idx = Math.max(
          0,
          Math.min(
            palette.length - 1,
            Math.floor(rand() * 2.4) + checker + furrowShift
          )
        );
        ctx.fillStyle = palette[idx];
        ctx.fillRect(x, y, step, step);
      }
    }

    // Drobne kępy suchej trawy i kamyki (bez ciężkich obiektów POI)
    const tufts = 90;
    for (let i = 0; i < tufts; i++) {
      const tx = Math.floor(rand() * chunkW);
      const ty = Math.floor(rand() * chunkH);
      ctx.fillStyle = rand() > 0.5 ? "#46452d" : "#7b734e";
      ctx.fillRect(tx, ty, 2, 1);
      if (rand() > 0.65) {
        ctx.fillStyle = "#3a3826";
        ctx.fillRect(tx + 1, ty + 1, 1, 2);
      }
    }

    // Subtelna ramka diagnostyczna tylko do testów (w docelowej grze wyłącz)
    if (cx === 0 && cy === 0) {
      ctx.strokeStyle = "rgba(210, 190, 140, 0.25)";
      ctx.strokeRect(0.5, 0.5, chunkW - 1, chunkH - 1);
    }

    return canvas;
  }

  getChunk(cx, cy) {
    const key = this.getChunkKey(cx, cy);
    if (this.cache.has(key)) {
      const existing = this.cache.get(key);
      this.cache.delete(key);
      this.cache.set(key, existing);
      return existing;
    }

    const chunk = this.createChunkCanvas(cx, cy);
    this.cache.set(key, chunk);

    while (this.cache.size > this.config.cacheLimit) {
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
    }
    return chunk;
  }

  renderVisible(ctx, camX, camY) {
    const { viewW, viewH, chunkW, chunkH } = this.config;
    const minCx = Math.floor(camX / chunkW);
    const maxCx = Math.floor((camX + viewW) / chunkW);
    const minCy = Math.floor(camY / chunkH);
    const maxCy = Math.floor((camY + viewH) / chunkH);

    ctx.imageSmoothingEnabled = false;
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const chunk = this.getChunk(cx, cy);
        const drawX = Math.round(cx * chunkW - camX);
        const drawY = Math.round(cy * chunkH - camY);
        ctx.drawImage(chunk, drawX, drawY);
      }
    }
  }

  clear() {
    this.cache.clear();
  }
}

// Kamera śledząca lidera rodziny (wycentrowana na 960x540).
export function updateCamera(leader, config = WORLD_CONFIG) {
  return {
    camX: Math.round(leader.x) - config.viewW / 2,
    camY: Math.round(leader.y) - config.viewH / 2,
  };
}
