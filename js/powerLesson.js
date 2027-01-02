// powerLesson.js — pierwszy wieczór na ranczu uczy, po co jest agregat. Bez okienka z instrukcją.
// Pod domem Dziecko nie chce wejść w ciemność, Ojciec świeci latarką na agregat, a po zatankowaniu kamera pokazuje okna
// i Matka mówi, kiedy warto zużyć Paliwo. Naprawa i bak to zwykłe karty (js/interactions.js). Kadr filmowy: js/film.js.
// Zapis: `prologFlags.firstPower`. Kto odejdzie z rancza albo prześpi noc bez prądu, temu lekcja więcej nie przeszkadza.

import { createTalkPlayer } from './childTalk.js';

/** Początek nowej gry: o zmierzchu, żeby w domu było już ciemno. Demo i testy zaczynają rano. */
export const EVENING_START_HOUR = 20.25;
const LAST_HOUR = 27; // 3 w nocy
const HOUSE_REACH = 78; // px od środka domu
const GENERATOR_REACH = 40;
const HOME_REACH = 480;
const CALM_SEC = 0.4;
const SHOW_SEC = 1.1;
const HINTS = Object.freeze({ search: 'obejrzyjcie agregat przy ścianie domu', home: 'wejdźcie do domu i prześpijcie noc' });

const say = (...lines) => ({ lines: lines.map(([speakerRole, text]) => ({ speakerRole, text })) });
const DOOR_TALK = say(
  ['child', 'W środku jest zupełnie ciemno. Nie chcę tam iść.'],
  ['father', 'Poczekajcie. Przy ścianie stoi chyba agregat.']
);
const NAME_TALK = say(['father', 'Jeśli ruszy, będziemy mieli światło na całą noc.']);
const LIGHT_TALK = say(['child', 'Świeci się! Patrzcie na dom!']);
/** Najważniejsze zdanie lekcji czeka na × */
const WORTH_TALK = { isHeld: true, ...say(['mother', 'Na krótki postój szkoda paliwa. Ale na całą noc warto.']) };

/**
 * @param {object} options
 * @param {ReturnType<import('./film.js').createFilm>} options.film
 * @param {{ firstPower: boolean }} options.flags
 * @param {{x: number, y: number}} options.house
 * @param {() => {x: number, y: number} | null} options.getGenerator
 * @param {() => {x: number, y: number}} options.getFather
 * @param {() => number} options.getGameHours
 * @param {() => boolean} options.isDark
 * @param {() => boolean} options.isIndoors
 * @param {() => boolean} options.hasPower prąd w domu na ranczu
 * @param {() => boolean} options.canPower starczy Części i Paliwa, żeby go uruchomić
 * @param {() => boolean} options.isCalm dobra chwila na scenę na dworze
 * @param {(target: {x: number, y: number}) => void} options.onShow Ojciec świeci na agregat
 * @param {() => void} options.onHold zatrzymuje rodzinę
 */
export function createPowerLesson({ film, flags, house, getGenerator, getFather, getGameHours, isDark, isIndoors, hasPower, canPower, isCalm, onShow, onHold }) {
  const talk = createTalkPlayer();
  /** 'idle' → 'door' → 'show' → 'name' → 'search' (gracz naprawia) → 'light' → 'worth' → 'home' → koniec */
  let phase = 'idle';
  let sec = 0;
  let calm = 0;

  const isCinematic = () => ['door', 'show', 'name', 'light', 'worth'].includes(phase);
  const isNear = (place, reach) => Math.hypot(place.x - getFather().x, place.y - getFather().y) < reach;
  function enter(next, lines = null) {
    phase = next;
    sec = 0;
    if (lines) talk.play(lines);
    if (isCinematic()) onHold();
  }
  function finish() {
    flags.firstPower = true;
    talk.stop();
    enter('idle');
  }

  return {
    talk,
    isActive: isCinematic,
    isCinematic,
    /** Trwa pierwszy wieczór na ranczu: inne sceny o dachu i latarce nie mówią tego samego drugi raz. */
    isEvening: () => getGameHours() < LAST_HOUR && (!flags.firstPower || hasPower()) && isNear(house, HOME_REACH),
    /** @param {boolean} [isTap] dotknięcie obok kwestii: zdanie Matki dalej czeka na × */
    skip(isTap = false) {
      if (!isTap || phase !== 'worth') talk.next();
    },
    reset() {
      talk.stop();
      enter('idle');
    },
    update(dt) {
      if (flags.firstPower && phase === 'idle') return;
      talk.update(dt);
      sec += dt;
      if (isCinematic()) {
        if (phase === 'show' && sec >= SHOW_SEC) enter('name', NAME_TALK);
        else if (phase === 'door' && !talk.isActive()) {
          onShow(getGenerator());
          enter('show');
        } else if (phase === 'name' && !talk.isActive()) enter('search');
        else if (phase === 'light' && !talk.isActive()) enter('worth', WORTH_TALK);
        else if (phase === 'worth' && !talk.isActive()) {
          flags.firstPower = true;
          enter('home');
        }
        return;
      }
      if (getGameHours() >= LAST_HOUR || (!isIndoors() && !isNear(house, HOME_REACH))) return finish();
      if (phase === 'home') {
        if (isIndoors()) finish();
        return;
      }
      calm = isCalm() && !isIndoors() ? calm + dt : 0;
      if (calm < CALM_SEC) return;
      if (hasPower()) return enter('light', LIGHT_TALK);
      if (phase === 'search' || !isDark()) return;
      const generator = getGenerator();
      if (!generator || !canPower()) return finish();
      if (isNear(house, HOUSE_REACH) || isNear(generator, GENERATOR_REACH)) enter('door', DOOR_TALK);
    },
    getView: (isHidden) => ({ isCinematic: isCinematic(), text: isHidden ? '' : HINTS[phase] ?? '' }),
    moveCamera(dt) {
      const spot = { door: getFather, show: getGenerator, name: getGenerator, light: () => house, worth: () => house }[phase]?.();
      film.aim(spot ? { x: spot.x, y: spot.y - 6, zoom: 2, speed: 2.4 } : null, dt);
    }
  };
}
