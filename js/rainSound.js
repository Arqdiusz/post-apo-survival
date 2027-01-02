// rainSound.js — deszcz robiony w kodzie, bez plików: szum w powietrzu i pojedyncze krople na ziemi albo na dachu.
import { mulberry32 } from './world.js';

const LOOP_SEC = 5;
const DROPS_RATE = 24000; // wystarcza na krople, a liczy się dwa razy szybciej
/** Krople: ile na sekundę, jak długo brzmi jedna (s) i jej barwa (Hz). Dach dudni niżej i dłużej niż ziemia, a grad stuka twardo. */
const DROPS = Object.freeze({
  ground: { perSec: 160, decay: 0.006, tone: [1400, 4200], rms: 0.06 },
  roof: { perSec: 90, decay: 0.018, tone: [260, 900], rms: 0.09 },
  hailGround: { perSec: 55, decay: 0.01, tone: [900, 2600], rms: 0.07 },
  hailRoof: { perSec: 45, decay: 0.03, tone: [380, 1500], rms: 0.1 }
});

/** Co słychać w danym miejscu: szum (`air`, `cutoff` w Hz), krople na ziemi i na dachu. */
const PLACES = Object.freeze({
  open: { air: 1, cutoff: 6500, ground: 1, roof: 0 },
  forest: { air: 0.75, cutoff: 4200, ground: 1.1, roof: 0 },
  shed: { air: 0.35, cutoff: 1800, ground: 0.15, roof: 1 },
  attic: { air: 0.25, cutoff: 1300, ground: 0, roof: 1.1 },
  house: { air: 0.22, cutoff: 1100, ground: 0, roof: 0.4 },
  cellar: { air: 0.06, cutoff: 500, ground: 0, roof: 0.06 }
});

/** @param {{ rain: number, hail?: number, place: keyof PLACES }} scene `rain` i `hail` 0..1 z pogody */
export function getRainMix({ rain, hail = 0, place }) {
  const { air, cutoff, ground, roof } = PLACES[place];
  const power = Math.max(0, Math.min(1, rain));
  const drops = Math.pow(power, 0.6); // w mżawce słychać krople, w ulewie przykrywa je szum
  return { air: air * Math.pow(power, 1.3) * 0.42, cutoff, ground: ground * drops * 0.5, roof: roof * drops * 0.8, hailGround: ground * hail * 0.6, hailRoof: roof * hail * 0.9 };
}

/** Zapętlone krople: krótkie, gasnące tony o losowej wysokości i sile. */
function createDrops(ctx, { perSec, decay, tone, rms }, seed) {
  const random = mulberry32(seed);
  const rate = DROPS_RATE;
  const buffer = ctx.createBuffer(1, LOOP_SEC * rate, rate);
  const data = buffer.getChannelData(0);
  for (let n = 0; n < perSec * LOOP_SEC; n++) {
    const at = Math.floor(random() * data.length);
    const size = Math.pow(random(), 3) + 0.05; // dużo drobnych, mało ciężkich
    const step = 2 * Math.PI * (tone[0] + random() * (tone[1] - tone[0])) / rate;
    const fade = Math.exp(-1 / (decay * (0.5 + random()) * rate));
    let level = size;
    for (let i = 0; level > 0.004; i++, level *= fade) {
      data[(at + i) % data.length] += level * Math.sin(step * i) * (0.7 + 0.3 * random());
    }
  }
  const sum = data.reduce((total, v) => total + v * v, 0);
  const scale = rms / Math.sqrt(sum / data.length);
  for (let i = 0; i < data.length; i++) data[i] *= scale;
  return buffer;
}

/** `noise` to gotowy szum z audio.js. Działa też na `OfflineAudioContext`. */
export function createRain(ctx, output, noise) {
  const air = [-0.6, 0.6].map((pan, i) => {
    const source = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true, playbackRate: i ? 1.31 : 1.5 });
    const highpass = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 500 });
    const lowpass = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 4000 });
    const gain = new GainNode(ctx, { gain: 0 });
    source.connect(highpass).connect(lowpass).connect(gain).connect(new StereoPannerNode(ctx, { pan })).connect(output);
    source.start(0, i * 2.7);
    return { lowpass, gain };
  });
  const drops = Object.entries(DROPS).map(([name, options], i) => {
    const buffer = createDrops(ctx, options, 0xa11 + i);
    const gain = new GainNode(ctx, { gain: 0 });
    for (const [pan, rate, offset] of [[-0.5, 1, 0], [0.5, 0.91, 2.1]]) {
      const source = new AudioBufferSourceNode(ctx, { buffer, loop: true, playbackRate: rate });
      source.connect(new StereoPannerNode(ctx, { pan })).connect(gain);
      source.start(0, offset);
    }
    gain.connect(output);
    return { name, gain };
  });
  return {
    set(mix, at) {
      for (const { lowpass, gain } of air) {
        gain.gain.setTargetAtTime(mix.air, at, 0.3);
        lowpass.frequency.setTargetAtTime(mix.cutoff, at, 0.3);
      }
      for (const { name, gain } of drops) gain.gain.setTargetAtTime(mix[name], at, 0.3);
    }
  };
}
