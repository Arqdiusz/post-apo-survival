// birdSound.js — ptasie głosy robione w kodzie: ćwierkanie od czasu do czasu i krakanie samotnego ptaka.
import { mulberry32 } from './world.js';

/** Odstęp między ćwierknięciami (sekundy). Długi, żeby to było zdarzenie, a nie tło. */
export const CHIRP_GAP = Object.freeze({ min: 14, span: 30 });

/** Ptaki odzywają się w dzień, pod gołym niebem, w spokojną pogodę. Przed frontem milkną. */
export function isBirdWeather({ hour, place, phase, approachProgress, rain, speed, type }) {
  if (place !== 'open' && place !== 'forest') return false;
  if (hour < 5 || hour >= 20 || rain > 0 || speed > 30) return false;
  if (type === 'snow' || type === 'storm' || type === 'windstorm') return false;
  return phase === 'WINDOW' || (phase === 'FRONT_APPROACH' && approachProgress < 0.35);
}

export function createBirdVoices(ctx, output) {
  const random = mulberry32(0xb12d);
  let wait = 6;

  /** Jeden głos: ton przesuwający się od `from` do `to` Hz, z krótkim narastaniem i wygaszeniem. */
  function tone({ at, sec, from, to, gain, type = 'sine', band = 0, pan }) {
    const osc = new OscillatorNode(ctx, { type, frequency: from });
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + sec);
    const level = new GainNode(ctx, { gain: 0 });
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(gain, at + sec * 0.2);
    level.gain.linearRampToValueAtTime(0, at + sec);
    const side = new StereoPannerNode(ctx, { pan });
    const last = band ? osc.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: band, Q: 3 })) : osc;
    last.connect(level).connect(side).connect(output);
    osc.onended = () => side.disconnect();
    osc.start(at);
    osc.stop(at + sec + 0.02);
  }

  function chirp() {
    const pan = random() * 1.4 - 0.7;
    const base = 2600 + random() * 1200;
    const notes = 2 + Math.floor(random() * 4);
    let at = ctx.currentTime + 0.05;
    for (let i = 0; i < notes; i++) {
      const sec = 0.05 + random() * 0.07;
      tone({ at, sec, from: base * (0.9 + random() * 0.25), to: base * (1.05 + random() * 0.3), gain: 0.035, pan });
      at += sec + 0.04 + random() * 0.08;
    }
  }

  function caw() {
    const pan = random() * 1.2 - 0.6;
    const base = 520 + random() * 90;
    let at = ctx.currentTime + 0.05;
    for (let i = 0; i < 2 + Math.floor(random() * 2); i++) {
      tone({ at, sec: 0.24, from: base * 1.1, to: base * 0.78, gain: 0.16, type: 'sawtooth', band: 1250, pan });
      at += 0.4;
    }
  }

  /** Niski pomruk wilka: kilka krótkich, opadających drgnień. */
  function growl() {
    let at = ctx.currentTime + 0.03;
    for (let i = 0; i < 9; i++) {
      tone({ at, sec: 0.11, from: 92 - i * 2, to: 70 - i, gain: 0.2 * (1 - i / 12), type: 'sawtooth', band: 260, pan: 0 });
      at += 0.085;
    }
  }

  return {
    caw,
    growl,
    update(dt, isBirdy) {
      if (!isBirdy) return;
      wait -= dt;
      if (wait > 0) return;
      wait = CHIRP_GAP.min + random() * CHIRP_GAP.span;
      chirp();
    }
  };
}
