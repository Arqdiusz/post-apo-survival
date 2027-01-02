// audio.js — dźwięk gry (docs/AUDIO_SPEC.md): wiatr robiony w kodzie, głośność i wyciszenie.
// Deszcz: js/rainSound.js, kroki: js/footsteps.js, czynności: js/soundEffects.js, muzyka: js/music.js.
import { createBirdVoices, isBirdWeather } from './birdSound.js';
import { createFootsteps } from './footsteps.js';
import { createMusic } from './music.js';
import { createRain, getRainMix } from './rainSound.js';
import { createSong } from './song.js';
import { createSoundEffects } from './soundEffects.js';
import { mulberry32 } from './world.js';

const AUDIO_STORAGE_KEY = 'postapo.audio.v1';
const DEFAULT_VOLUME = 70;
const UPDATE_SEC = 0.1;
const NOISE_SEC = 6;
const NOISE_SEAM_SEC = 0.5;
const NOISE_RMS = 0.18;
/** Pod muzyką wiatr i deszcz schodzą niżej, ale nie znikają. */
const WEATHER_UNDER_MUSIC = 0.6;
const UNLOCK_EVENTS = ['pointerup', 'click', 'keydown'];

/** Ile wiatru słychać w danym miejscu i jak bardzo ściany go tłumią (`cutoff` w Hz). */
const WIND_PLACES = Object.freeze({
  open: { gain: 1, cutoff: 1 },
  forest: { gain: 0.7, cutoff: 0.85 },
  shed: { gain: 0.6, cutoff: 0.75 },
  attic: { gain: 0.6, cutoff: 0.65 },
  house: { gain: 0.38, cutoff: 0.5 },
  cellar: { gain: 0.1, cutoff: 0.35 }
});

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;

/** Podmuch 0..1: kilka powolnych fal o niewspółmiernych okresach, więc rytm się nie powtarza. */
function getGust(sec) {
  const wave = Math.sin(sec * 0.41) + Math.sin(sec * 0.173 + 1.3) + 0.6 * Math.sin(sec * 0.97 + 4.1);
  return clamp01(0.5 + wave / 4.4);
}

/**
 * Czy akurat wieje (0..1). Przy słabym wietrze są długie ciche odcinki, przy silnym wiatr nie ustaje,
 * więc coraz częstsze podmuchy przed frontem same coś zapowiadają.
 */
function getSpell(sec, power) {
  const wave = (Math.sin(sec * 0.131) + Math.sin(sec * 0.217 + 2)) / 2;
  const from = lerp(0.45, -1.4, clamp01(power / 0.6));
  return clamp01((wave - from) / 0.25);
}

/**
 * Brzmienie wiatru w danej chwili. Słaby wiatr to pojedyncze podmuchy i cisza między nimi, silny nie ustaje.
 * @param {{ speed: number, place: keyof WIND_PLACES, sec: number }} scene prędkość z pogody (2..75) i czas do podmuchów
 * @returns {{ gain: number, cutoff: number, whistle: number }}
 */
export function getWindMix({ speed, place, sec }) {
  const power = clamp01((speed - 2) / 55);
  const gust = getGust(sec * lerp(0.8, 1.5, power));
  const { gain, cutoff } = WIND_PLACES[place];
  const swell = lerp(gust * gust, 0.55 + 0.45 * gust, power);
  return {
    gain: gain * swell * getSpell(sec, power) * lerp(0.2, 0.85, Math.pow(power, 0.8)),
    cutoff: cutoff * lerp(420, 1150, power) * lerp(0.75, 1.2, gust),
    whistle: gain * cutoff * clamp01((power - 0.55) / 0.45) * gust * gust * 0.5
  };
}

/** Zapętlony różowy szum bez słyszalnego szwu. */
export function createNoise(ctx) {
  const rate = ctx.sampleRate;
  const length = Math.round(NOISE_SEC * rate);
  const seam = Math.round(NOISE_SEAM_SEC * rate);
  const random = mulberry32(0x3171);
  const raw = new Float32Array(length + seam);
  let [a, b, c, sum] = [0, 0, 0, 0];
  for (let i = 0; i < raw.length; i++) {
    const white = random() * 2 - 1;
    a = 0.99765 * a + white * 0.099046;
    b = 0.963 * b + white * 0.2965164;
    c = 0.57 * c + white * 1.0526913;
    raw[i] = a + b + c + white * 0.1848;
    sum += raw[i] * raw[i];
  }
  const scale = NOISE_RMS / Math.sqrt(sum / raw.length);
  const buffer = ctx.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const t = i / seam; // początek miesza się z tym, co gra po końcu pętli
    data[i] = scale * (t < 1 ? raw[i] * Math.sqrt(t) + raw[length + i] * Math.sqrt(1 - t) : raw[i]);
  }
  return buffer;
}

/** Wiatr: dwa niskie pasma po bokach i świst w wichurze. Działa też na `OfflineAudioContext`. */
export function createWind(ctx, output, buffer) {
  const layers = [[-0.55, 1, 0], [0.55, 0.87, 2.3], [0.15, 1.1, 4]].map(([pan, rate, offset], i) => {
    const isWhistle = i === 2;
    const source = new AudioBufferSourceNode(ctx, { buffer, loop: true, playbackRate: rate });
    const filter = new BiquadFilterNode(ctx, isWhistle ? { type: 'bandpass', frequency: 1500, Q: 9 } : { type: 'lowpass', frequency: 400, Q: 1.5 });
    const rumbleCut = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 110 });
    const gain = new GainNode(ctx, { gain: 0 });
    source.connect(filter).connect(rumbleCut).connect(gain).connect(new StereoPannerNode(ctx, { pan })).connect(output);
    source.start(0, offset);
    return { filter, gain, isWhistle };
  });
  return {
    set(mix, at) {
      for (const { filter, gain, isWhistle } of layers) {
        gain.gain.setTargetAtTime(isWhistle ? mix.whistle : mix.gain, at, 0.35);
        filter.frequency.setTargetAtTime(isWhistle ? 1050 + mix.cutoff * 0.5 : mix.cutoff, at, 0.35);
      }
    }
  };
}

function loadSettings() {
  try {
    const { volume, isMuted } = JSON.parse(localStorage.getItem(AUDIO_STORAGE_KEY));
    return { volume: Number.isFinite(volume) ? Math.max(0, Math.min(100, volume)) : DEFAULT_VOLUME, isMuted: Boolean(isMuted) };
  } catch {
    return { volume: DEFAULT_VOLUME, isMuted: false };
  }
}

/**
 * Jeden `AudioContext` na całą grę. Powstaje po pierwszym dotknięciu albo klawiszu, bo wcześniej przeglądarka nie pozwala grać,
 * i zasypia, gdy gra jest w tle albo wyciszona.
 * @param {() => number} getMusicSeed ziarno kolejności utworów, inne po każdym wczytaniu gry
 */
export function createAudio(getMusicSeed) {
  const settings = loadSettings();
  let ctx = null;
  let master = null;
  let wind = null;
  let noise = null;
  let rain = null;
  let footsteps = null;
  let effects = null;
  let music = null;
  let birds = null;
  let song = null;
  let weather = null;
  let sinceUpdate = UPDATE_SEC;

  const isSilent = () => settings.isMuted || settings.volume === 0;
  const getMasterGain = () => (isSilent() ? 0 : Math.pow(settings.volume / 100, 2) * 2);

  /** Wznawia albo usypia dźwięk. Odmowa przeglądarki nie jest błędem: następne dotknięcie spróbuje znowu. */
  function syncContext() {
    if (!ctx) return;
    const shouldPlay = !isSilent() && document.visibilityState === 'visible';
    if (shouldPlay) {
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      music.resume();
    } else {
      music.pause();
      if (ctx.state === 'running') ctx.suspend().catch(() => {});
    }
  }

  function unlock() {
    if (!ctx && !isSilent() && window.AudioContext) {
      ctx = new AudioContext({ latencyHint: 'playback' });
      master = new GainNode(ctx, { gain: getMasterGain() });
      master.connect(new DynamicsCompressorNode(ctx, { threshold: -12 })).connect(ctx.destination);
      noise = createNoise(ctx);
      weather = new GainNode(ctx);
      weather.connect(master);
      wind = createWind(ctx, weather, noise);
      music = createMusic(ctx, master, getMusicSeed());
      effects = createSoundEffects(ctx, master);
      song = createSong(ctx, master, music.rest);
      footsteps = createFootsteps(ctx, master);
      birds = createBirdVoices(ctx, master);
    }
    syncContext();
  }

  function change(next) {
    Object.assign(settings, next);
    try {
      localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Tryb prywatny: ustawienie działa do zamknięcia gry
    }
    unlock();
    if (master) master.gain.setTargetAtTime(getMasterGain(), ctx.currentTime, 0.04);
  }

  for (const type of UNLOCK_EVENTS) {
    window.addEventListener(type, (e) => { if (e.isTrusted) unlock(); }, true);
  }
  document.addEventListener('visibilitychange', syncContext);

  return {
    getSettings: () => ({ ...settings }),
    getState: () => (ctx ? ctx.state : 'none'),
    /** Krótki dźwięk czynności, np. `door`. */
    play(name, loudness = 1) {
      if (!ctx || ctx.state !== 'running') return;
      if (name === 'caw') birds.caw();
      else if (name === 'growl') birds.growl();
      else effects.play(name, loudness);
    },
    /** Ojciec gra na gitarze; muzyka gry wtedy milknie. */
    playSong: () => song?.play(),
    stopSong: () => song?.stop(),
    /** Panel testowy: następny utwór zaraz, bez czekania. */
    skipToMusic() {
      if (music) music.skip();
    },
    setVolume: (volume) => change({ volume, isMuted: false }),
    toggleMute: () => change(settings.volume === 0 ? { volume: DEFAULT_VOLUME, isMuted: false } : { isMuted: !settings.isMuted }),
    /** Wołane co klatkę; brzmienie wiatru zmienia się najwyżej 10 razy na sekundę. */
    update(dt, getScene, family, getSurface) {
      sinceUpdate += dt;
      if (!ctx || ctx.state !== 'running') return;
      footsteps.update(family, family[0].isMoving ? getSurface() : null);
      if (sinceUpdate < UPDATE_SEC) return;
      const scene = getScene();
      music.update(sinceUpdate, { ...scene, isSong: song.isPlaying() });
      birds.update(sinceUpdate, isBirdWeather(scene));
      sinceUpdate = 0;
      weather.gain.setTargetAtTime(music.isPlaying() || song.isPlaying() ? WEATHER_UNDER_MUSIC : 1, ctx.currentTime, 2);
      wind.set(getWindMix({ ...scene, sec: ctx.currentTime }), ctx.currentTime);
      if (!rain && scene.rain > 0) rain = createRain(ctx, weather, noise); // dopiero, gdy naprawdę pada
      if (rain) rain.set(getRainMix(scene), ctx.currentTime);
    }
  };
}
