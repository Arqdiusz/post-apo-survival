// guitarScene.js — rodzina znajduje gitarę: zbliżenie pod dachem i rozmowa Ojca z Matką. Dziecko pyta dopiero później.
// Gitara i miejsce przy ścianie: js/guitar.js. Granie w Postoju: js/together.js. Kadr filmowy: js/film.js.

import { createTalkPlayer } from './childTalk.js';

const LOOK_SEC = 1.3;
const ASK_AFTER_SEC = 22; // tyle spokojnej chwili w domu, zanim Dziecko zapyta

const say = (...lines) => ({ lines: lines.map(([speakerRole, text]) => ({ speakerRole, text })) });
const FOUND_TALK = say(
  ['father', 'Patrz. Ma wszystkie struny.'],
  ['mother', 'Ile to już lat nie grałeś?']
);
const TAKE_TALK = say(
  ['father', 'Kiedyś z tego żyłem. Palce pewnie nic już nie pamiętają.'],
  ['mother', 'Pamiętają. Zabierzmy ją.']
);
export const GUITAR_QUESTION = Object.freeze({ speakerRole: 'child', text: 'Tato… Zagrasz?' });

/**
 * @param {object} options
 * @param {ReturnType<import('./film.js').createFilm>} options.film
 * @param {(role: 'father' | 'mother') => {x: number, y: number}} options.getPoint postać w kadrze
 * @param {(spot: {x: number, y: number}) => {x: number, y: number}} options.toPoint miejsce na piętrze w kadrze
 * @param {() => {x: number, y: number}} options.getFather Ojciec na piętrze
 * @param {() => void} options.onHold zatrzymuje rodzinę
 */
export function createGuitarScene({ film, getPoint, toPoint, getFather, onHold }) {
  const talk = createTalkPlayer();
  /** 'idle' → 'look' (gitara) → 'found' → 'take' (Ojciec ją trzyma) → 'idle' */
  let phase = 'idle';
  let sec = 0;
  let spot = null;
  let onDone = null;
  let calmSec = 0;
  const isActive = () => phase !== 'idle';
  return {
    talk,
    isActive,
    play(place, done) {
      spot = { x: place.x, y: place.y };
      onDone = done;
      phase = 'look';
      sec = 0;
      onHold();
    },
    skip: () => talk.next(),
    stop() {
      talk.stop();
      phase = 'idle';
    },
    update(dt) {
      if (!isActive()) return;
      talk.update(dt);
      sec += dt;
      if (phase === 'look' && sec >= LOOK_SEC) {
        phase = 'found';
        talk.play(FOUND_TALK);
      } else if (phase === 'found' && !talk.isActive()) {
        phase = 'take';
        talk.play(TAKE_TALK);
      } else if (phase === 'take' && !talk.isActive()) {
        phase = 'idle';
        onDone();
      }
    },
    /** Gitara w czasie sceny: najpierw przy ścianie, potem przy Ojcu. */
    getGuitar() {
      if (!isActive()) return null;
      if (phase !== 'take') return spot;
      const { x, y } = getFather();
      return { x: Math.round(x) + 6, y: Math.round(y) + 1 };
    },
    /** `true` raz, gdy rodzina spędziła w domu spokojną chwilę i gitara jeszcze milczy. */
    isTimeToAsk(together, isCalm, dt) {
      if (!together.hasGuitar || together.isAsked) return false;
      if (isCalm) calmSec += dt;
      if (calmSec < ASK_AFTER_SEC || !isCalm) return false;
      together.isAsked = true;
      return together.songs === 0;
    },
    getView: () => ({ isCinematic: isActive(), text: '' }),
    moveCamera(dt) {
      if (!isActive()) return film.aim(null, dt);
      const [father, mother] = [getPoint('father'), getPoint('mother')];
      const at = phase === 'look' ? toPoint(spot) : { x: (father.x + mother.x) / 2, y: (father.y + mother.y) / 2 };
      film.aim({ x: at.x, y: at.y - 14, zoom: 2, speed: 2.4 }, dt);
    }
  };
}
