// introPlayer.js — zegar czołówki: kiedy rysować, czekać na grę i skończyć. Bez DOM, bo działa w wątku
// roboczym (js/introWorker.js); na starszych przeglądarkach uruchamia go wprost js/intro.js.

import { INTRO_SEC, INTRO_STILL_SEC, createIntroLogo } from './introLogo.js';

/** Zacięcie zatrzymuje ruch na chwilę, zamiast przeskakiwać klatki. */
const MAX_STEP_SEC = 0.05;
/** Przy ograniczonym ruchu: sam gotowy znak, bez animacji. */
const STILL_SEC = 1.6;
/** Tyle najdłużej gotowy znak czeka na grę. */
const MAX_WAIT_SEC = 20;

/** @param {{ canvas: HTMLCanvasElement | OffscreenCanvas, isStill: boolean, onStart: () => void, onEnd: () => void }} options */
export function createIntroPlayer({ canvas, isStill, onStart, onEnd }) {
  const ctx = canvas.getContext('2d');
  let draw = null;
  let image = null;
  let pixels = null;
  let sec = isStill ? INTRO_STILL_SEC : 0;
  let shownSec = 0;
  let last = 0;
  let isReady = false;
  let isPaused = false;
  let isOver = false;

  function resize(w, h) {
    if (draw && canvas.width === w && canvas.height === h) return;
    canvas.width = w;
    canvas.height = h;
    draw = createIntroLogo(w, h);
    image = ctx.createImageData(w, h);
    pixels = new Uint32Array(image.data.buffer);
    paint();
  }
  function paint() {
    draw(pixels, sec);
    ctx.putImageData(image, 0, 0);
  }
  function end() {
    isOver = true;
    onEnd();
  }

  function frame(now) {
    if (isOver) return;
    requestAnimationFrame(frame);
    const dt = last ? Math.min(MAX_STEP_SEC, (now - last) / 1000) : 0;
    last = now;
    if (isPaused || !draw) return;
    if (dt && !shownSec) onStart();
    shownSec += dt;
    const canLeave = isReady || shownSec > MAX_WAIT_SEC;
    if (isStill) {
      if (shownSec > STILL_SEC && canLeave) end();
      return;
    }
    sec += dt;
    if (sec > INTRO_STILL_SEC && !canLeave) sec = INTRO_STILL_SEC;
    if (sec >= INTRO_SEC) end();
    else paint();
  }

  requestAnimationFrame(frame);
  return {
    resize,
    /** Gra jest wczytana albo jeszcze nie, telefon stoi w pionie albo leży. */
    setState(state) {
      isReady = state.isReady;
      isPaused = state.isPaused;
    },
    stop() { isOver = true; }
  };
}
