// nightLesson.js — pierwszy wieczór: rodzina sama mówi, że na noc potrzebny jest dach i opał. Bez okienka z instrukcją.
// Na dworze o zmierzchu krótka scena: rozmowa i, gdy w kadrze stoi budynek, ujęcie na niego. Pod dachem jedno zdanie Matki,
// a podpowiedź sterowania daje js/controlHints.js. Kadr filmowy: js/film.js. Zapis: `prologFlags.firstNight`.

import { createTalkPlayer } from './childTalk.js';

/** Scena zaczyna się, zanim się ściemni (zmierzch od 19:30, noc od 21:00), a ostatni raz może przyjść przed świtem. */
const DUSK_HOUR = 18.3;
const DARK_HOUR = 21;
const DAWN_HOUR = 3;
const CALM_SEC = 2;
const ROOF_SEC = 1;
const HINT = 'znajdźcie na noc dom albo szopę';

const say = (...lines) => ({ lines: lines.map(([speakerRole, text]) => ({ speakerRole, text })) });
const getDuskTalk = (isDark, isClear) => say(
  ['mother', isDark ? 'Jest już ciemno, a będzie coraz zimniej.' : `${isClear ? 'Słońce zachodzi.' : 'Robi się szaro.'} Niedługo będzie ciemno i zimno.`],
  ['child', 'Będziemy spać na dworze?'],
  ['father', 'Nie. Na noc potrzebny jest dach. Opał też się przyda.']
);
const ROOF_TALK = say(['father', 'Tam jest dach. Chodźmy, póki mamy siły.']);
const SEARCH_TALK = say(['father', 'Szukajmy domu albo szopy. Byle z dachem.']);

/** Co mówi Matka, gdy pierwszego wieczoru rodzina jest już pod dachem. */
export function getShelterLine({ mood, hasPower, hasWood, canPower = false }) {
  const stay = 'Tu moglibyśmy zostać na noc.';
  if (hasPower) return `${stay} Grzejnik działa, nie zmarzniemy.`;
  if (canPower) return `${stay} Przy ścianie stoi agregat, jedno paliwo da nam prąd do rana.`;
  if (mood === 'mild') return `${stay} Jest ciepło, obejdzie się bez ognia.`;
  return hasWood ? `${stay} Przy ogniu prześpimy się do rana.` : `${stay} Opału nie starczy, więc będzie zimno. Ale mamy dach.`;
}

export const isFirstNightHour = (gameHours) => gameHours % 24 >= DUSK_HOUR || gameHours % 24 < DAWN_HOUR;

/**
 * @param {object} options
 * @param {ReturnType<import('./film.js').createFilm>} options.film
 * @param {{ firstNight: boolean }} options.flags
 * @param {() => {x: number, y: number}} options.getFather
 * @param {() => number} options.getGameHours
 * @param {() => boolean} options.isClearSky
 * @param {() => 'outdoors' | 'shelter' | null} options.getPlace `null`, gdy to zła chwila na scenę
 * @param {() => {x: number, y: number} | null} options.findRoof najbliższy otwarty budynek w kadrze
 * @param {() => void} options.onShelter rodzina jest pod dachem: zdanie Matki i podpowiedź sterowania
 * @param {() => void} options.onHold zatrzymuje rodzinę
 */
export function createNightLesson({ film, flags, getFather, getGameHours, isClearSky, getPlace, findRoof, onShelter, onHold }) {
  const talk = createTalkPlayer();
  /** 'idle' → 'talk' → 'roof' i 'name' (gdy jest budynek) → 'search' (szukanie dachu, bez filmu) */
  let phase = 'idle';
  let roof = null;
  let sec = 0;
  let wait = CALM_SEC;

  const isCinematic = () => ['talk', 'roof', 'name'].includes(phase);
  function enter(next, lines = null) {
    phase = next;
    sec = 0;
    if (lines) talk.play(lines);
    if (isCinematic()) onHold();
  }
  function reset() {
    talk.stop();
    enter('idle');
    wait = CALM_SEC;
  }

  return {
    talk,
    isActive: () => isCinematic() || (phase === 'search' && talk.isActive()),
    isCinematic,
    skip: () => talk.next(),
    reset,
    update(dt) {
      if (flags.firstNight && phase === 'idle') return;
      const place = getPlace();
      if (!isFirstNightHour(getGameHours())) {
        if (phase !== 'idle') reset();
        return;
      }
      talk.update(dt);
      sec += dt;
      if (phase === 'idle' || phase === 'search') {
        wait = place ? wait - dt : CALM_SEC;
        if (place === 'shelter' && wait <= 0) {
          flags.firstNight = true;
          reset();
          onShelter();
        } else if (phase === 'idle' && place === 'outdoors' && wait <= 0) {
          roof = findRoof();
          const hour = getGameHours() % 24;
          enter('talk', getDuskTalk(hour >= DARK_HOUR || hour < DAWN_HOUR, isClearSky()));
        }
      } else if (phase === 'talk' && !talk.isActive()) {
        if (roof) enter('roof');
        else enter('search', SEARCH_TALK);
      } else if (phase === 'roof' && sec >= ROOF_SEC) enter('name', ROOF_TALK);
      else if (phase === 'name' && !talk.isActive()) enter('search');
    },
    /** Ujęcie i podpowiedź dla js/film.js. Podpowiedź zostaje, aż rodzina znajdzie dach albo gracz ją zamknie. */
    getView: (isHidden) => ({ isCinematic: isCinematic(), text: !isHidden && phase === 'search' && !talk.isActive() ? HINT : '' }),
    moveCamera(dt) {
      if (phase === 'roof' || phase === 'name') return film.aim({ x: roof.x, y: roof.y, zoom: 2, speed: 2.4 }, dt);
      const father = getFather();
      film.aim(phase === 'talk' ? { x: father.x, y: father.y - 6, zoom: 2, speed: 2.4 } : null, dt);
    }
  };
}
