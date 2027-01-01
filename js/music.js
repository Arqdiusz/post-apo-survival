// music.js — muzyka, która odzywa się tylko co jakiś czas (życzenie Arka). Podstawą dźwięku są cisza i wiatr.
// Utwory są z Pixabay, skrócone i przerobione na potrzeby gry; autorzy i licencja: CREDITS.md.
import { mulberry32 } from './world.js';

/** `mood: 'heavy'` gra tylko w nocy i w ciężkiej pogodzie, `'calm'` tylko za dnia w spokojną. `weight` mówi, jak często utwór wraca. */
export const TRACKS = Object.freeze([
  { id: 'desolation', mood: 'any', weight: 2 },
  { id: 'cello-melancholy', mood: 'any', weight: 1 },
  { id: 'snow-forest', mood: 'any', weight: 1 },
  { id: 'lonely-piano', mood: 'any', weight: 1 },
  { id: 'solo-guitar', mood: 'calm', weight: 1 },
  { id: 'lonely-night', mood: 'heavy', weight: 3 }
]);
const FIRST_WAIT_SEC = [180, 300];
const WAIT_SEC = [720, 1200];
const RETRY_SEC = 120;
const FADE_IN_SEC = 5;
const MUSIC_GAIN = 0.5;

/** Losuje następny utwór, nigdy dwa razy z rzędu ten sam. */
export function pickTrack(isHeavy, lastId, random) {
  const pool = TRACKS.filter((t) => t.id !== lastId && t.mood !== (isHeavy ? 'calm' : 'heavy'));
  let at = random() * pool.reduce((sum, t) => sum + t.weight, 0);
  return pool.find((t) => (at -= t.weight) < 0) || pool[pool.length - 1];
}

/**
 * Plik pobiera się dopiero wtedy, gdy ma zagrać, i jest odtwarzany strumieniem, żeby nie zajmował pamięci telefonu.
 * @param {AudioContext} ctx
 * @param {AudioNode} output
 * @param {number} seed
 */
export function createMusic(ctx, output, seed) {
  const random = mulberry32(seed >>> 0);
  const between = ([min, max]) => min + random() * (max - min);
  const gain = new GainNode(ctx, { gain: 0 });
  const player = new Audio();
  player.preload = 'none';
  new MediaElementAudioSourceNode(ctx, { mediaElement: player }).connect(gain).connect(output);
  /** Ile sekund gry do następnego utworu; płynie tylko podczas marszu i w domu, nie w menu. */
  let waitSec = between(FIRST_WAIT_SEC);
  let current = null;
  let lastId = null;

  function stop(nextWaitSec) {
    current = null;
    waitSec = nextWaitSec;
  }
  /** Przerwanie przez wyciszenie albo następny utwór to nie awaria, odmowa przeglądarki tak. */
  function start() {
    player.play().catch((error) => { if (error.name !== 'AbortError') stop(RETRY_SEC); });
  }
  player.addEventListener('ended', () => stop(between(WAIT_SEC)));
  player.addEventListener('error', () => { if (current) stop(RETRY_SEC); });

  return {
    isPlaying: () => Boolean(current) && !player.paused,
    /** `canStart` jest fałszem, gdy gracz czyta albo wybiera: muzyka nie wchodzi komuś w słowo. */
    update(dt, { isHeavy, canStart }) {
      if (current || !canStart) return;
      waitSec -= dt;
      if (waitSec > 0) return;
      current = pickTrack(isHeavy, lastId, random);
      lastId = current.id;
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(MUSIC_GAIN, ctx.currentTime + FADE_IN_SEC);
      player.src = `assets/music/${current.id}.ogg`;
      start();
    },
    /** Kończy to, co gra, i zaczyna następny utwór przy pierwszej okazji. */
    skip() {
      player.pause();
      stop(0);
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
