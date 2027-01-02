// frontShadow.js — cień frontu: wielka chmura nasuwa się na pole od strony wiatru i zjeżdża z niego, gdy front odchodzi.
// Zmienia tylko wygląd. O pogodzie decyduje js/weather.js.

const CLOUDY = new Set(['rain', 'storm', 'snow', 'windstorm', 'flood']);
const SPEED = 46; // px na sekundę: cały ekran w ok. 25 s
const SOFT = 90;
const STEP = 12; // maska jest dwanaście razy mniejsza od ekranu, a wygładzanie daje miękki brzeg
const COLOR = [16, 21, 34];
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** Jak głęboki jest cień przy tej pogodzie (0 = nie ma chmury). W samej ulewie ciemność robi już js/weather.js. */
export function getFrontShade({ phase, type, approachProgress = 0, nextFront }) {
  if (phase === 'FRONT_APPROACH' && CLOUDY.has(nextFront?.type)) return 0.3 + 0.08 * approachProgress;
  if (phase === 'FRONT_ACTIVE' && CLOUDY.has(type)) return 0.14;
  return 0;
}

/** Nierówny brzeg chmury. */
const getEdgeWobble = (across) => Math.sin(across / 170) * 34 + Math.sin(across / 67 + 1.7) * 15 + Math.sin(across / 29 + 0.6) * 6;

export function createFrontShadow() {
  let mask = null;
  let image = null;
  /** `edge` to brzeg na osi wiatru; przed nim jest jeszcze jasno (`in`) albo już jasno (`out`). */
  let state = { mode: 'none', edge: 0, cos: 1, sin: 0 };
  let depth = 0;
  let lastHours = null;
  const project = ({ x, y }) => x * state.cos + y * state.sin;

  function begin(mode, center, distance, dir) {
    state = { mode, edge: 0, cos: Math.cos(dir), sin: Math.sin(dir) };
    state.edge = project(center) - distance;
  }
  /** 0..1: ile cienia jest w tym punkcie świata. */
  function getCover(x, y) {
    if (state.mode === 'none') return 0;
    if (state.mode === 'full') return 1;
    const distance = state.edge - (x * state.cos + y * state.sin);
    // Daleko od brzegu jego nierówności nic nie zmieniają
    const gap = Math.abs(distance) > 110 ? distance : distance + getEdgeWobble(y * state.cos - x * state.sin);
    const t = clamp01(gap / SOFT + 0.5);
    const cover = t * t * (3 - 2 * t);
    return state.mode === 'in' ? cover : 1 - cover;
  }

  return {
    getCover,
    getMode: () => state.mode,
    forget() {
      state.mode = 'none';
      lastHours = null;
    },
    /** Scena przed burzą nie czeka: cień rusza tuż zza kadru. */
    enter(weather, center, distance) {
      if (state.mode === 'none' && getFrontShade(weather) > 0) begin('in', center, distance, weather.nextFront.windDir);
    },
    /** Podmuch idący przed chmurą: 0..1. Działa tylko, gdy brzeg jest w pobliżu. */
    getSquall: () => (state.mode !== 'in' ? null : (x, y) => {
      const ahead = x * state.cos + y * state.sin - state.edge;
      return ahead < -160 || ahead > 120 ? 0 : 0.75 * (1 - Math.abs(ahead + 20) / 140);
    }),
    /** @param {{x: number, y: number}} center środek ekranu w świecie, `reach` połowa jego przekątnej */
    advance(dt, weather, center, reach) {
      const target = getFrontShade(weather);
      const isJump = lastHours === null || Math.abs(weather.gameHours - lastHours) > 0.3;
      lastHours = weather.gameHours;
      const far = reach + SOFT + 60;
      if (isJump) {
        state.mode = target > 0 && !(weather.phase === 'FRONT_APPROACH' && weather.approachProgress < 0.25) ? 'full' : 'none';
        depth = target;
      } else if (target > 0) {
        if (state.mode === 'none' && (weather.phase === 'FRONT_ACTIVE' || weather.approachProgress > 0.2)) begin('in', center, far, (weather.nextFront ?? weather.wind).windDir ?? weather.wind.dir);
        if (state.mode === 'out') state.mode = 'full';
      } else if (state.mode === 'full' || state.mode === 'in') {
        begin('out', center, far, weather.wind.dir);
      }
      if (target > 0) depth += (target - depth) * Math.min(1, dt * 0.25);
      if (state.mode !== 'in' && state.mode !== 'out') return;
      state.edge += SPEED * dt;
      if (state.edge > project(center) + far) state.mode = state.mode === 'in' ? 'full' : 'none';
    },
    /** @param {number} day w nocy chmura nie rzuca cienia */
    draw(ctx, camX, camY, w, h, day) {
      const alpha = depth * day;
      if (state.mode === 'none' || alpha < 0.01) return;
      if (state.mode === 'full') {
        ctx.fillStyle = `rgba(${COLOR.join(',')},${alpha.toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
        return;
      }
      // Maska trzyma się świata, a nie ekranu, żeby brzeg nie drgał w marszu
      const x0 = Math.floor(camX / STEP);
      const y0 = Math.floor(camY / STEP);
      const mw = Math.ceil(w / STEP) + 2;
      const mh = Math.ceil(h / STEP) + 2;
      if (!mask || mask.width !== mw || mask.height !== mh) {
        mask = Object.assign(document.createElement('canvas'), { width: mw, height: mh });
        image = new ImageData(mw, mh);
        for (let i = 0; i < mw * mh; i++) image.data.set(COLOR, i * 4);
      }
      for (let i = 0; i < mw * mh; i++) {
        const cover = getCover((x0 + (i % mw) + 0.5) * STEP, (y0 + Math.floor(i / mw) + 0.5) * STEP);
        image.data[i * 4 + 3] = Math.round(cover * alpha * 255);
      }
      mask.getContext('2d').putImageData(image, 0, 0);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(mask, x0 * STEP - camX, y0 * STEP - camY, mw * STEP, mh * STEP);
      ctx.restore();
    }
  };
}
