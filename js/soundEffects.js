// soundEffects.js — krótkie dźwięki czynności. Skąd są nagrania: CREDITS.md.
import { mulberry32 } from './world.js';

/** `files` to liczba wariantów `assets/sfx/<nazwa>-1.ogg`, `-2.ogg`… */
const EFFECTS = Object.freeze({
  door: { files: 3, gain: 0.45 },
  drawer: { files: 3, gain: 0.4 },
  hailHit: { files: 3, gain: 0.5, make: makeHailHit }
});

/** Lodowa bryła o ziemię: krótki trzask i głuche tąpnięcie. Liczone w kodzie, bez nagrania. */
function makeHailHit(ctx, random) {
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.round(rate * 0.28), rate);
  const data = buffer.getChannelData(0);
  const tone = 78 + random() * 26;
  let low = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    const noise = random() * 2 - 1;
    low += (noise - low) * 0.12;
    data[i] = Math.min(1, t * 900) * (Math.sin(2 * Math.PI * tone * t * (1 - t)) * Math.exp(-t * 22) * 0.75 + low * Math.exp(-t * 30) * 1.2 + noise * Math.exp(-t * 120) * 0.45);
  }
  return buffer;
}

/** Pobiera i dekoduje nagranie; bez pliku albo kodeka zwraca `null`, a gra idzie dalej po cichu. */
export async function loadSound(ctx, url) {
  try {
    const res = await fetch(url);
    return res.ok ? await ctx.decodeAudioData(await res.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

export function createSoundEffects(ctx, output) {
  const random = mulberry32(0xd00f);
  const variants = {};
  const last = {};
  for (const [name, { files, make }] of Object.entries(EFFECTS)) {
    variants[name] = Array(files).fill(null);
    variants[name].forEach((_, i) => {
      if (make) {
        variants[name][i] = make(ctx, random);
        return;
      }
      loadSound(ctx, `assets/sfx/${name}-${i + 1}.ogg`).then((buffer) => { variants[name][i] = buffer; });
    });
  }
  return {
    play(name, loudness = 1) {
      const ready = variants[name].filter((buffer) => buffer && buffer !== last[name]);
      if (!ready.length) return;
      const buffer = ready[Math.floor(random() * ready.length)];
      last[name] = buffer;
      const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: 0.92 + random() * 0.14 });
      const gain = new GainNode(ctx, { gain: EFFECTS[name].gain * loudness * (0.8 + random() * 0.3) });
      source.connect(gain).connect(output);
      source.onended = () => gain.disconnect();
      source.start();
    }
  };
}
