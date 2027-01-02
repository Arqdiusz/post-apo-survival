// music.js — muzyka zależna od tego, co robi rodzina (życzenie Arka): w domu coś gra, a gdy rodzina rusza w drogę, wchodzi utwór.
// Między utworami zostają cisza i wiatr, a w czasie akcji muzyka cichnie.
// Utwory są z Pixabay, skrócone i przerobione na potrzeby gry; autorzy i licencja: CREDITS.md.
import { mulberry32 } from './world.js';

/**
 * `mood: 'heavy'` gra tylko w nocy i w ciężkiej pogodzie, `'calm'` tylko za dnia w spokojną. `place`: w domu albo w drodze.
 * `weight` mówi, jak często utwór wraca.
 */
export const TRACKS = Object.freeze([
  { id: 'desolation', place: 'road', mood: 'any', weight: 2 },
  { id: 'snow-forest', place: 'road', mood: 'any', weight: 1 },
  { id: 'cello-melancholy', place: 'any', mood: 'any', weight: 1 },
  { id: 'lonely-piano', place: 'home', mood: 'any', weight: 1 },
  { id: 'solo-guitar', place: 'home', mood: 'calm', weight: 1 },
  { id: 'lonely-night', place: 'any', mood: 'heavy', weight: 2 }
]);
/**
 * Ile sekund do utworu: `first` po wejściu do domu albo po wyruszeniu, `next` po poprzednim utworze.
 * W domu liczy się cały czas, w drodze tylko marsz, więc stanie w miejscu nie włącza muzyki.
 */
export const WAITS = Object.freeze({
  home: Object.freeze({ first: [3, 7], next: [40, 90] }),
  road: Object.freeze({ first: [12, 20], next: [180, 300] })
});
/** Tyle ciszy po utworze jest zawsze, także gdy rodzina co chwilę wchodzi i wychodzi. */
const QUIET_SEC = 45;
/** W czasie akcji (ostrzeżenie, strzał, karta zdarzenia, czołganie) muzyka schodzi w tło. */
const ACTION_GAIN = 0.12;
const RETRY_SEC = 120;
const FADE_IN_SEC = 5;
const MUSIC_GAIN = 0.5;

/** Losuje następny utwór do tego miejsca, nigdy dwa razy z rzędu ten sam. */
export function pickTrack(place, isHeavy, lastId, random) {
  const pool = TRACKS.filter((t) => t.id !== lastId && [place, 'any'].includes(t.place) && t.mood !== (isHeavy ? 'calm' : 'heavy'));
  let at = random() * pool.reduce((sum, t) => sum + t.weight, 0);
  return pool.find((t) => (at -= t.weight) < 0) || pool[pool.length - 1];
}

/** Odlicza do następnego utworu. Zmiana miejsca zaczyna odliczanie od nowa, ale nie skraca ciszy po ostatnim utworze. */
export function createMusicClock(random) {
  const between = ([min, max]) => min + random() * (max - min);
  let place = null;
  let waitSec = 0;
  let quietSec = 0;
  return {
    /** Zwraca `true`, gdy pora na utwór. */
    tick(dt, scene) {
      if (scene.place !== place) {
        place = scene.place;
        waitSec = between(WAITS[place].first);
      }
      quietSec -= dt;
      if (place === 'home' || scene.isMoving) waitSec -= dt;
      return waitSec <= 0 && quietSec <= 0;
    },
    onEnd() {
      if (place) waitSec = between(WAITS[place].next);
      quietSec = QUIET_SEC;
    },
    retryIn(sec) {
      waitSec = quietSec = sec;
    },
    hurry() {
      waitSec = quietSec = 0;
    }
  };
}

/**
 * Plik pobiera się dopiero wtedy, gdy ma zagrać, i jest odtwarzany strumieniem, żeby nie zajmował pamięci telefonu.
 * @param {AudioContext} ctx
 * @param {AudioNode} output
 * @param {number} seed
 */
export function createMusic(ctx, output, seed) {
  const random = mulberry32(seed >>> 0);
  const clock = createMusicClock(random);
  const gain = new GainNode(ctx, { gain: 0 });
  const duck = new GainNode(ctx);
  const player = new Audio();
  player.preload = 'none';
  new MediaElementAudioSourceNode(ctx, { mediaElement: player }).connect(gain).connect(duck).connect(output);
  let current = null;
  let lastId = null;

  function fail() {
    current = null;
    clock.retryIn(RETRY_SEC);
  }
  /** Przerwanie przez wyciszenie albo następny utwór to nie awaria, odmowa przeglądarki tak. */
  function start() {
    player.play().catch((error) => { if (error.name !== 'AbortError') fail(); });
  }
  player.addEventListener('ended', () => {
    current = null;
    clock.onEnd();
  });
  player.addEventListener('error', () => { if (current) fail(); });

  return {
    isPlaying: () => Boolean(current) && !player.paused,
    /** `canStart` jest fałszem, gdy gracz czyta albo wybiera: muzyka nie wchodzi komuś w słowo. */
    update(dt, { isHeavy, canStart, isMoving, isAction, isSong, place }) {
      duck.gain.setTargetAtTime(isSong ? 0 : isAction ? ACTION_GAIN : 1, ctx.currentTime, isAction || isSong ? 0.3 : 1.5);
      if (current || !canStart || isAction || isSong) return;
      const where = ['open', 'forest'].includes(place) ? 'road' : 'home';
      if (!clock.tick(dt, { place: where, isMoving })) return;
      current = pickTrack(where, isHeavy, lastId, random);
      lastId = current.id;
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(MUSIC_GAIN, ctx.currentTime + FADE_IN_SEC);
      player.src = `assets/music/${current.id}.ogg`;
      start();
    },
    /** Po graniu na gitarze zostaje cisza, a przerwany utwór nie wraca. */
    rest() {
      player.pause();
      current = null;
      clock.onEnd();
    },
    /** Kończy to, co gra, i zaczyna następny utwór przy pierwszej okazji. */
    skip() {
      player.pause();
      current = null;
      clock.hurry();
    },
    /** Wyciszona albo schowana gra nie pobiera i nie przewija utworu. */
    pause() {
      player.pause();
    },
    resume() {
      if (current && player.paused) start();
    }
  };
}
