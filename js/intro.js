// intro.js — odtwarza czołówkę twórcy (rysunek: js/introLogo.js), gdy reszta gry się wczytuje.
// Osobny moduł w index.html przed js/game.js, więc rusza, zanim pobierze się cały kod gry.
// Dotknięcie albo dowolny klawisz ją pomija. Gra raz na otwarcie strony: F5 i „nowa droga” jej nie powtarzają.

import { createIntroPlayer } from './introPlayer.js';

const SEEN_KEY = 'postapo_intro_seen';
/** Najmniejsza scena, w której znak ma oddech z każdej strony. */
const MIN_W = 300;
const MIN_H = 176;
const LEAVE_MS = 260;
/** Gra czeka z układaniem świata na pierwszą klatkę czołówki, ale najwyżej tyle. */
const START_WAIT_MS = 1200;

let isGameReady = false;
let tellReady = () => {};
let markStarted = null;
/** Spełnia się, gdy czołówka już się rusza (albo jej nie ma): dopiero wtedy gra może zająć główny wątek. */
export const introStarted = new Promise((resolve) => { markStarted = resolve; });

/** Świat jest ułożony: gotowy znak nie musi dłużej czekać. */
export function markGameReady() {
  isGameReady = true;
  tellReady();
}

function wasSeen() {
  try {
    const isSeen = sessionStorage.getItem(SEEN_KEY) === '1';
    sessionStorage.setItem(SEEN_KEY, '1');
    return isSeen;
  } catch {
    return false;
  }
}

function playIntro(canvas) {
  const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let isOver = false;
  let send = null;
  let stop = null;

  /** Jeden piksel rysunku to całkowita liczba pikseli ekranu, więc brzegi są ostre na każdym telefonie. */
  function fit() {
    const ratio = window.devicePixelRatio || 1;
    const screenW = Math.round(window.innerWidth * ratio);
    const screenH = Math.round(window.innerHeight * ratio);
    const scale = Math.max(1, Math.floor(Math.min(screenW / MIN_W, screenH / MIN_H)));
    const size = [Math.ceil(screenW / scale), Math.ceil(screenH / scale)];
    canvas.style.width = `${size[0] * scale / ratio}px`;
    canvas.style.height = `${size[1] * scale / ratio}px`;
    return size;
  }

  function end() {
    if (isOver) return;
    isOver = true;
    markStarted();
    window.removeEventListener('keydown', skip, true);
    window.removeEventListener('resize', onResize);
    watcher.disconnect();
    canvas.classList.add('is-leaving');
    setTimeout(() => {
      stop();
      canvas.remove();
    }, LEAVE_MS);
  }
  function skip(e) {
    e.preventDefault();
    e.stopImmediatePropagation();
    end();
  }
  const onResize = () => send({ size: fit() });
  // Klasę `is-portrait` ustawia gra, gdy prosi o obrót telefonu
  const getState = () => ({
    isReady: isGameReady,
    isPaused: document.body.classList.contains('is-portrait')
  });
  tellReady = () => { if (!isOver) send({ state: getState() }); };
  const watcher = new MutationObserver(tellReady);

  function playHere() {
    const player = createIntroPlayer({ canvas, isStill, onStart: markStarted, onEnd: end });
    send = ({ size, state }) => {
      if (size) player.resize(...size);
      if (state) player.setState(state);
    };
    stop = player.stop;
  }
  function playInWorker() {
    const worker = new Worker(new URL('./introWorker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { 
      if (data === 'start') markStarted();
      if (data === 'end') end();
    };
    // Bez wątku roboczego gra po prostu zaczyna się od ekranu startowego
    worker.onerror = end;
    const offscreen = canvas.transferControlToOffscreen();
    worker.postMessage({ canvas: offscreen, isStill }, [offscreen]);
    send = (message) => worker.postMessage(message);
    stop = () => worker.terminate();
  }

  if (window.Worker && canvas.transferControlToOffscreen) playInWorker();
  else playHere();
  send({ size: fit(), state: getState() });
  canvas.hidden = false;
  watcher.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', onResize);
  window.addEventListener('keydown', skip, true);
  // Dopiero `click`: po samym naciśnięciu puszczony palec trafiłby w ekran startowy
  canvas.addEventListener('click', skip);
}

const canvas = document.getElementById('intro');
if (new URLSearchParams(window.location.search).has('test') || wasSeen()) {
  canvas.remove();
  markStarted();
} else {
  playIntro(canvas);
  setTimeout(markStarted, START_WAIT_MS);
}
