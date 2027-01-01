// nightWeather.js — na jaką noc się zanosi. Rodzina ocenia to po niebie i kościach, a pogoda idzie swoim cyklem
// (js/weather.js), więc ocena czasem zawodzi: front potrafi przyjść w środku snu. Bez osobnego losowania.

const SLEEP_HOURS = 6;
const MILD_SKY = ['clear', 'heat', 'silence'];
/** Front tuż przed świtem nikogo już nie wybudza. */
const WAKE_BEFORE_HOURS = 5.4;
/** Opał na resztę nocy, gdy ogień rozpala się dopiero po przebudzeniu. */
export const WAKE_WOOD = 2;

/** `mood`: 'mild' ciepła noc bez ognia, 'front' coś idzie, 'cold' zwykły chłód. `breaksIn`: za ile godzin snu przyjdzie front. */
export function getNightSign(weather, isSnowy) {
  if (isSnowy) return { mood: 'cold', breaksIn: null };
  if (weather.phase === 'FRONT_APPROACH') return { mood: 'front', breaksIn: null };
  if (weather.phase !== 'WINDOW' || !MILD_SKY.includes(weather.type)) return { mood: 'cold', breaksIn: null };
  const frontIn = weather.nextFront.etaHours - weather.gameHours;
  if (frontIn > WAKE_BEFORE_HOURS) return { mood: 'mild', breaksIn: null };
  // Dwa razy na trzy ktoś w porę wyczuje zmianę
  return (weather.weatherSeed + weather.frontIndex) % 3 ? { mood: 'front', breaksIn: null } : { mood: 'mild', breaksIn: frontIn };
}

export const getHoursAfterBreak = (breaksIn) => SLEEP_HOURS - breaksIn;

const EVENING_LINES = {
  mild: [
    'Matka: Powietrze stoi. Chyba obejdzie się bez ognia.',
    'Ojciec: Ściany jeszcze grzeją. To będzie ciepła noc, tak myślę.',
    'Dziecko: Mogę spać bez kurtki? Jest ciepło.'
  ],
  front: [
    'Ojciec: Kolano mnie rwie. Coś idzie.',
    'Matka: Ptaki ucichły. Lepiej mieć w nocy ogień.',
    'Matka: Wiatr się odwrócił. Ta noc nie będzie spokojna.'
  ],
  cold: [
    'Matka: Ciągnie od podłogi. Bez ognia zmarzniemy.',
    'Ojciec: Widać oddech. Trzeba by rozpalić.',
    'Dziecko: Mam zimne ręce.'
  ]
};

/** Zdanie na wieczór albo `null` w dzień. W ciągu jednego wieczoru się nie zmienia. */
export function getEveningLine(mood, gameHours) {
  const hour = gameHours % 24;
  if (hour >= 4 && hour < 17) return null;
  const evening = Math.floor((gameHours + 7) / 24);
  return EVENING_LINES[mood][evening % EVENING_LINES[mood].length];
}

/** To samo wprost, do wiersza „Noc” w panelu: jaka będzie i czy trzeba ognia. Od popołudnia do świtu, poza tym `null`. */
export function getNightForecast(mood, gameHours, hasPower) {
  const hour = gameHours % 24;
  if (hour >= 4 && hour < 16) return null;
  if (hasPower) return { text: 'prąd ogrzeje dom do rana', isLow: false };
  return {
    mild: { text: 'zapowiada się ciepła, ogień niepotrzebny', isLow: false },
    front: { text: 'pogoda się popsuje, lepiej rozpalić', isLow: true },
    cold: { text: 'zimna, bez ognia zmarzniecie', isLow: true }
  }[mood];
}

/** Karta po przebudzeniu, zależnie od tego, co przyszło. */
export const NIGHT_BREAKS = Object.freeze({
  rain: { title: 'W nocy zaczęło padać', text: 'Ojciec budzi się pierwszy. Deszcz bębni o dach i robi się przenikliwie zimno. Dziecko drży przez sen.' },
  storm: { title: 'Burza w środku nocy', text: 'Grzmot budzi wszystkich. Wiatr wciska zimno każdą szparą, a Dziecko szuka po ciemku ręki Matki.' },
  snow: { title: 'W nocy spadł śnieg', text: 'Matkę budzi cisza. Widać oddech, a pod drzwiami leży już biała smuga.' },
  windstorm: { title: 'Zerwał się wiatr', text: 'Coś łomocze o ścianę. Ojciec wstaje sprawdzić drzwi i czuje, że całe ciepło uciekło.' }
});
