// soundEffects.js — krótkie dźwięki czynności. Skąd są nagrania: CREDITS.md.
import { mulberry32 } from './world.js';

/** `files` to liczba wariantów `assets/sfx/<nazwa>-1.ogg`, `-2.ogg`… */
const EFFECTS = Object.freeze({
  door: { files: 3, gain: 0.45 },
  drawer: { files: 3, gain: 0.4 }
});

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
  for (const [name, { files }] of Object.entries(EFFECTS)) {
    variants[name] = Array(files).fill(null);
    variants[name].forEach((_, i) => {
      loadSound(ctx, `assets/sfx/${name}-${i + 1}.ogg`).then((buffer) => { variants[name][i] = buffer; });
    });
  }
  return {
    play(name) {
      const ready = variants[name].filter((buffer) => buffer && buffer !== last[name]);
      if (!ready.length) return;
      const buffer = ready[Math.floor(random() * ready.length)];
      last[name] = buffer;
      const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: 0.92 + random() * 0.14 });
      const gain = new GainNode(ctx, { gain: EFFECTS[name].gain * (0.8 + random() * 0.3) });
      source.connect(gain).connect(output);
      source.onended = () => gain.disconnect();
      source.start();
    }
  };
}
