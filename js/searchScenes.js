// searchScenes.js — krótkie scenki przy zdarzeniu podczas przeszukiwania: kto sięga, co wtedy widać i komentarz Matki.
// Ruch i kadr prowadzi js/childCrawl.js; tu są tylko zdania i ustawienie „Scenki” z menu. Zasad gry nie zmieniają.

const SCENES_KEY = 'postapo.scenes.v1';

/** Co mówi Matka, gdy wróci Dziecko, Ojciec albo ona sama. Zdanie czeka na ×. */
const COMMENTS = Object.freeze({
  car: {
    child: 'Pokaż ręce. Całe? To dobrze.',
    father: 'Trudno, część poszła. Ważne, że coś ocalało.',
    mother: 'Głębiej nie sięgnę. Musi wystarczyć.'
  },
  truck: {
    child: 'Powoli, tu jest wysoko. Świetna robota.',
    father: 'Ależ to runęło. Bierzmy, co się da.',
    mother: 'Tylko tyle było pod ręką. Reszta niech zostanie.'
  },
  crates: {
    child: 'Już, wystarczy. Drugi raz tam nie wchodź.',
    father: 'Uważaj na plecy. Pozbierajmy, co nie pękło.',
    mother: 'Do samego dna nie sięgnę. Chodźmy.'
  },
  container: {
    child: 'Jesteś. Przez chwilę nic nie było słychać.',
    father: 'Ale huk. Dobrze, że staliśmy z tyłu.',
    mother: 'Mam. Dalej już nie sięgnę.'
  },
  shed: {
    child: 'Otrzep się. Cały kurz masz we włosach.',
    father: 'Zostaw już te belki, zanim zleci reszta.',
    mother: 'Co było przy ścianie, jest nasze. Dalej nie dosięgnę.'
  },
  silo: {
    child: 'Ale zimne dłonie. Daj, rozgrzeję.',
    father: 'Szkoda worka. Pozbierajmy, co zostało czyste.',
    mother: 'Kijem też się da. Trochę przynajmniej mamy.'
  },
  tractor: {
    child: 'Małe dłonie, a ile potrafią.',
    father: 'Uparta ta osłona. Dobrze, że coś zostało.',
    mother: 'Jedna śruba puściła. Dobre i to.'
  }
});

/** Pod osłonę silnika mieści się tylko ręka, wszędzie indziej Dziecko wchodzi do środka. */
const REACH_ONLY = new Set(['tractor']);

/** Scena dla js/childCrawl.js. @param {'child'|'father'|'mother'} role kto sięga */
export function getSearchScene(place, role) {
  const text = COMMENTS[place]?.[role];
  if (!text) return null;
  return {
    role,
    isQuick: true,
    isInside: role === 'child' && !REACH_ONLY.has(place),
    workSec: role === 'father' ? 1 : 1.5,
    breaks: role === 'father',
    after: { isHeld: true, lines: [{ speakerRole: 'mother', text }] }
  };
}

/** „Scenki” w menu: ustawienie gry, jak głośność. */
export function loadSceneSetting() {
  try {
    return localStorage.getItem(SCENES_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function saveSceneSetting(isOn) {
  try {
    localStorage.setItem(SCENES_KEY, isOn ? 'on' : 'off');
  } catch {
    // Tryb prywatny: wybór działa do zamknięcia gry
  }
}
