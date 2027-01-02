// weatherOmen.js — przeczucie Matki przed zmianą pogody: pasy, zbliżenie na Matkę i jej zdanie.
// Kadr: js/film.js. Samą kwestię układa getMotherWeatherLine() w js/weather.js.
import { createTalkPlayer } from './childTalk.js';

/** Kamera powoli odjeżdża od Matki w stronę, z której idzie front, i staje. */
const PAN = Object.freeze({ delaySec: 0.8, pxPerSec: 16, maxX: 84, maxY: 44 });
/** Czekamy na spokojną chwilę najwyżej tyle; potem zdanie idzie zwykłą drogą. */
const PATIENCE_SEC = 20;

/**
 * @param {object} options
 * @param {ReturnType<import('./film.js').createFilm>} options.film
 * @param {() => {x: number, y: number} | null} options.getMother `null` pod dachem: tam kadr i tak jest blisko
 * @param {() => boolean} options.isEnabled „Scenki” w menu; bez nich zdanie idzie zwykłą drogą
 * @param {() => boolean} options.isCalm nic ważniejszego akurat się nie dzieje
 * @param {() => void} options.onHold zatrzymuje rodzinę
 * @param {(text: string) => void} options.onShown zdanie poszło na ekran
 * @param {() => number} options.getFrontDir dokąd wieje front (radiany)
 * @param {(text: string) => void} options.onMissed nie było kiedy: zdanie do zwykłej kolejki
 */
export function createWeatherOmen({ film, getMother, isEnabled, isCalm, onHold, onShown, getFrontDir, onMissed }) {
  const talk = createTalkPlayer();
  let pending = '';
  let waited = 0;
  let shownSec = 0;
  return {
    talk,
    isActive: () => talk.isActive(),
    isCinematic: () => talk.isActive(),
    /** Dotknięcie obok niczego nie zamyka: zdanie czeka na × */
    skip(isTap = false) {
      if (!isTap) talk.next();
    },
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
      if (!isEnabled()) {
        onMissed(pending);
        pending = '';
        return;
      }
      if (isCalm()) {
        shownSec = 0;
        talk.play({ isHeld: true, lines: [{ speakerRole: 'mother', text: pending }] });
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
      if (!mother) return film.aim(null, dt);
      shownSec += dt;
      const way = film.isStill() ? 0 : Math.max(0, shownSec - PAN.delaySec) * PAN.pxPerSec;
      const dir = getFrontDir();
      const cos = Math.cos(dir);
      const sin = Math.sin(dir);
      const pan = Math.min(way, PAN.maxX / Math.max(0.01, Math.abs(cos)), PAN.maxY / Math.max(0.01, Math.abs(sin)));
      film.aim({ x: mother.x - cos * pan, y: mother.y - 6 - sin * pan, zoom: 2, speed: 2.4 }, dt);
    }
  };
}
