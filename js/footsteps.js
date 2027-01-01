// footsteps.js — kroki rodziny z dwóch nagrań: żwiru i desek (CREDITS.md). Pozostałe podłoża to te same kroki przez filtr.
import { loadSound } from './soundEffects.js';
import { mulberry32 } from './world.js';

/** Każdy plik to pojedyncze kroki ułożone co `SLOT_SEC`. */
const RECORDINGS = ['gravel', 'wood'];
const SLOT_SEC = 0.25;
const STEP_COUNT = 9;
const STEP_SEC = 0.22;
/** Krótsza droga między krokami oznacza, że rodzina tylko przebiera nogami przy ścianie. */
const MIN_STRIDE_PX = 3;

/** Brzmienie podłoża: nagranie, głośność, tempo odtwarzania i filtr w Hz. Nazwy pod dachem to `floorType` pokoju. */
export const SURFACES = Object.freeze({
  gravel: { file: 'gravel', gain: 1, rate: 1, type: 'lowpass', frequency: 7000 },
  asphalt: { file: 'gravel', gain: 0.5, rate: 1.2, type: 'bandpass', frequency: 1500 },
  grass: { file: 'gravel', gain: 0.55, rate: 0.85, type: 'lowpass', frequency: 850 },
  snow: { file: 'gravel', gain: 0.8, rate: 0.75, type: 'lowpass', frequency: 2200 },
  wood: { file: 'wood', gain: 1, rate: 1, type: 'lowpass', frequency: 6000 },
  linoleum: { file: 'wood', gain: 0.6, rate: 1.1, type: 'lowpass', frequency: 1600 },
  tile: { file: 'wood', gain: 0.6, rate: 1.35, type: 'highpass', frequency: 420 },
  concrete: { file: 'wood', gain: 0.55, rate: 1.2, type: 'highpass', frequency: 260 }
});

/** Ojciec prowadzi i słychać każdy jego krok; Matkę i Dziecko co drugi, ciszej. */
const WALKERS = Object.freeze({
  father: { gain: 0.5, rate: 0.95, every: 1, pan: 0 },
  mother: { gain: 0.24, rate: 1.05, every: 2, pan: -0.2 },
  child: { gain: 0.16, rate: 1.25, every: 2, pan: 0.2 }
});

/** Zwraca osoby, które właśnie postawiły stopę. Pamięta fazę kroku z poprzedniej klatki. */
export function createStepWatch() {
  const seen = new Map();
  return (family) => family.filter(({ role, walkPhase, isMoving, x, y }) => {
    const last = seen.get(role);
    const half = Math.floor(walkPhase / Math.PI);
    if (last && last.half === half) return false;
    seen.set(role, { half, x, y });
    return Boolean(last) && isMoving && half % WALKERS[role].every === 0 && Math.hypot(x - last.x, y - last.y) >= MIN_STRIDE_PX;
  });
}

export function createFootsteps(ctx, output) {
  const random = mulberry32(0x57e9);
  const takeSteps = createStepWatch();
  const buffers = {};
  let lastSlot = -1;
  for (const name of RECORDINGS) loadSound(ctx, `assets/sfx/steps-${name}.ogg`).then((decoded) => { buffers[name] = decoded; });

  function play({ role }, surface) {
    const walker = WALKERS[role];
    const ground = SURFACES[surface];
    const buffer = buffers[ground.file];
    if (!buffer) return;
    const slot = (lastSlot + 1 + Math.floor(random() * (STEP_COUNT - 1))) % STEP_COUNT; // nigdy ten sam dwa razy z rzędu
    lastSlot = slot;
    const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: ground.rate * walker.rate * (0.94 + random() * 0.12) });
    const filter = new BiquadFilterNode(ctx, { type: ground.type, frequency: ground.frequency, Q: 0.6 });
    const gain = new GainNode(ctx, { gain: ground.gain * walker.gain * (0.75 + random() * 0.4) });
    const pan = new StereoPannerNode(ctx, { pan: walker.pan });
    source.connect(filter).connect(gain).connect(pan).connect(output);
    source.onended = () => pan.disconnect();
    source.start(0, slot * SLOT_SEC, STEP_SEC);
  }

  return {
    /** Wołane co klatkę. Bez `surface` kroków nie słychać. */
    update(family, surface) {
      const stepping = takeSteps(family);
      if (!surface) return;
      for (const member of stepping) play(member, surface);
    }
  };
}
