// weatherOmen.js — przeczucie Matki przed zmianą pogody: pasy, zbliżenie na Matkę i jej zdanie.
// Kadr: js/film.js. Samą kwestię układa getMotherWeatherLine() w js/weather.js.
import { createTalkPlayer } from './childTalk.js';

/** Czekamy na spokojną chwilę najwyżej tyle; potem zdanie idzie zwykłą drogą. */
const PATIENCE_SEC = 20;

/**
 * @param {object} options
 * @param {ReturnType<import('./film.js').createFilm>} options.film
 * @param {() => {x: number, y: number} | null} options.getMother `null` pod dachem: tam kadr i tak jest blisko
 * @param {() => boolean} options.isCalm nic ważniejszego akurat się nie dzieje
 * @param {() => void} options.onHold zatrzymuje rodzinę
 * @param {(text: string) => void} options.onShown zdanie poszło na ekran
 * @param {(text: string) => void} options.onMissed nie było kiedy: zdanie do zwykłej kolejki
 */
export function createWeatherOmen({ film, getMother, isCalm, onHold, onShown, onMissed }) {
  const talk = createTalkPlayer();
  let pending = '';
  let waited = 0;
  return {
    talk,
    isActive: () => talk.isActive(),
    isCinematic: () => talk.isActive(),
    skip: () => talk.next(),
    say(text) {
      pending = text;
      waited = 0;
    },
    reset() {
      pending = '';
      talk.stop();
    },
    update(dt) {
      talk.update(dt);
      if (!pending) return;
      if (isCalm()) {
        talk.play({ lines: [{ speakerRole: 'mother', text: pending }] });
        onHold();
        onShown(pending);
        pending = '';
        return;
      }
      waited += dt;
      if (waited >= PATIENCE_SEC) {
        onMissed(pending);
        pending = '';
      }
    },
    getView: () => ({ isCinematic: talk.isActive(), text: '' }),
    moveCamera(dt) {
      const mother = talk.isActive() ? getMother() : null;
      film.aim(mother ? { x: mother.x, y: mother.y - 6, zoom: 2, speed: 2.4 } : null, dt);
    }
  };
}
