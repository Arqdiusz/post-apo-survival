// footsteps.js — kroki rodziny. Nagranie żwiru wybrał i zrobił Arek (CREDITS.md); inne podłoża to ten sam krok przez filtr.
import { mulberry32 } from './world.js';

const STEPS_URL = 'assets/sfx/steps-gravel.ogg';
/** Plik to pojedyncze kroki ułożone co `SLOT_SEC`. */
const SLOT_SEC = 0.25;
const STEP_COUNT = 9;
const STEP_SEC = 0.22;
/** Krótsza droga między krokami oznacza, że rodzina tylko przebiera nogami przy ścianie. */
const MIN_STRIDE_PX = 3;

/** Brzmienie podłoża: głośność, tempo odtwarzania i filtr w Hz. Pod dachem jest cicho, dopóki nie ma nagrania desek. */
const SURFACES = Object.freeze({
  gravel: { gain: 1, rate: 1, type: 'lowpass', frequency: 7000 },
  asphalt: { gain: 0.5, rate: 1.2, type: 'bandpass', frequency: 1500 },
  grass: { gain: 0.55, rate: 0.85, type: 'lowpass', frequency: 850 },
  snow: { gain: 0.8, rate: 0.75, type: 'lowpass', frequency: 2200 }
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
  let buffer = null;
  let lastSlot = -1;
  fetch(STEPS_URL)
    .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(String(res.status)))))
    .then((data) => ctx.decodeAudioData(data))
    .then((decoded) => { buffer = decoded; })
    .catch(() => {}); // bez pliku albo kodeka rodzina idzie po cichu

  function play({ role }, surface) {
    const walker = WALKERS[role];
    const ground = SURFACES[surface];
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
    /** Wołane co klatkę. Bez `surface` (pod dachem) kroków nie słychać. */
    update(family, surface) {
      const stepping = takeSteps(family);
      if (!buffer || !surface) return;
      for (const member of stepping) play(member, surface);
    }
  };
}
