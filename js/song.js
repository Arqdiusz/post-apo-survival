// song.js — piosenka Ojca na gitarze (js/together.js). Utwór od Arka, przerobiony w tools/guitar-song.sh (CREDITS.md).
import { loadSound } from './soundEffects.js';

const URL = 'assets/sfx/guitar-song.ogg';
const GAIN = 0.55;
const FADE_SEC = 0.9;

/**
 * Plik pobiera się przy pierwszym graniu.
 * @param {AudioContext} ctx
 * @param {AudioNode} output
 * @param {() => void} onEnd po ostatnim dźwięku albo po pominięciu sceny
 */
export function createSong(ctx, output, onEnd) {
  let buffer = null;
  let voice = null;
  let isWanted = false;

  async function play() {
    isWanted = true;
    buffer ??= await loadSound(ctx, URL);
    if (!buffer || !isWanted || voice) return; // brak pliku albo scena skończyła się przed wczytaniem
    const source = new AudioBufferSourceNode(ctx, { buffer });
    const gain = new GainNode(ctx, { gain: GAIN });
    source.connect(gain).connect(output);
    voice = { source, gain };
    source.onended = () => {
      gain.disconnect();
      voice = null;
      isWanted = false;
      onEnd();
    };
    source.start();
  }
  return {
    play,
    isPlaying: () => isWanted,
    stop() {
      if (!voice) {
        isWanted = false;
        return;
      }
      voice.gain.gain.setTargetAtTime(0, ctx.currentTime, FADE_SEC / 4);
      voice.source.stop(ctx.currentTime + FADE_SEC);
    }
  };
}
