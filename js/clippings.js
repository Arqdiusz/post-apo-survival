// clippings.js — stare gazety w domach: teksty, rozmowy rodziny po lekturze i miejsce na podłodze. Czysta logika bez DOM.
// Kolejność jest stała: od pierwszych dziwnych wiadomości do ostatniego numeru, niezależnie od drogi rodziny.
// Gazety niczego nie dają ani nie zabierają. Obraz z bliska: js/clippingView.js.
import { resolveCollision } from './engine.js';
import { mulberry32, seedToUint32 } from './world.js';

const SPEAKERS = { D: 'child', M: 'mother', O: 'father' };
const HOUSE_CHANCE = 0.55;
/** Zasięg czytania i wielkość gazety na podłodze (px). */
export const PAPER_RANGE = 15;
export const PAPER = Object.freeze({ w: 15, h: 11 });

/** `picture` to rysunek z js/clippingView.js. Rozmowy: D Dziecko, M Matka, O Ojciec, kwestia do 60 znaków. */
export const CLIPPINGS = Object.freeze([
  {
    id: 'storks', paper: 'Głos Doliny', day: 'sobota', picture: 'nest',
    title: 'Bociany nie przyleciały',
    text: ['Gniazda na słupach stoją puste. Najstarsi mieszkańcy nie pamiętają takiej wiosny.', 'Ornitolodzy uspokajają: ptaki mogły wybrać inną drogę.'],
    talk: ['D Dokąd poleciały bociany?', 'O Nie wiem. Może znalazły lepsze miejsce.', 'D To mądre bociany.']
  },
  {
    id: 'snow', paper: 'Echo Pól', day: 'czwartek', picture: 'harvester',
    title: 'Śnieg spadł w żniwa',
    text: ['W nocy zboże przykryło dziesięć centymetrów śniegu. Po południu znów było gorąco i kombajny stanęły w błocie.', 'Ubezpieczyciel sprawdza, czy to w ogóle możliwe.'],
    talk: ['O Pamiętam ten dzień. Odśnieżałem w krótkich spodniach.', 'D Zimno ci było?', 'O Tylko w kolana.']
  },
  {
    id: 'river', paper: 'Głos Doliny', day: 'wtorek', picture: 'pitch',
    title: 'Rzeka weszła na boisko',
    text: ['Od niedzieli płynie nowym korytem, przez środek murawy, i nie zamierza wracać.', 'Mecz odwołano. Bramki stoją, każda na innym brzegu.'],
    talk: ['D Rzeka przyszła na mecz?', 'M Przyszła.', 'O I wygrała.']
  },
  {
    id: 'ads', paper: 'Echo Pól', day: 'piątek', picture: 'bicycle',
    title: 'Ogłoszenia drobne',
    text: ['Sprzedam żółty rower. Mało jeżdżony, bo ciągle pada.', 'Oddam parasol. I tak wywraca się na drugą stronę.', 'Kupię kalendarz. Mój się nie zgadza.'],
    talk: ['D Ktoś kupił ten rower?', 'M Mam nadzieję.', 'D Jak go spotkamy, to jest mój.']
  },
  {
    id: 'numbers', paper: 'Głos Doliny', day: 'poniedziałek', picture: 'researcher',
    title: 'Badaczka: liczby przestały się zgadzać',
    text: ['„To nie jest zły rok. To coś, na co nie mamy słowa” – mówi badaczka pogody.', 'Urząd kazał wymienić przyrządy. Wymieniono. Wynik jest ten sam.'],
    talk: ['D Mamo, to ty na zdjęciu?', 'M Ja. Miałam wtedy czysty płaszcz.', 'O I nikt nie chciał słuchać.', 'M Ty słuchałeś.']
  },
  {
    id: 'stillness', paper: 'Echo Pól', day: 'środa', picture: 'mill',
    title: 'Jedenaście minut ciszy',
    text: ['Wczoraj o 14.10 wiatr ustał wszędzie naraz. Nie śpiewał żaden ptak.', 'Po jedenastu minutach wszystko wróciło. Podobno takie samo.'],
    talk: ['D To wtedy się zaczęło?', 'M Nie. Wtedy to usłyszeliśmy.', 'O Kroiłem chleb. Pamiętam, jak głośno.']
  },
  {
    id: 'notice', paper: 'Głos Doliny', day: 'wydanie nadzwyczajne', picture: 'candle',
    title: 'Zostańcie w domach',
    text: ['Szkoły i urzędy zamknięte do odwołania. Prąd rano i wieczorem, po dwie godziny.', 'Nalejcie wody do wanien. Zajrzyjcie do sąsiadów.'],
    talk: ['D Zaglądaliśmy do sąsiadów?', 'O Codziennie.', 'M A oni do nas.']
  },
  {
    id: 'last', paper: 'Głos Doliny', day: 'ostatni numer', picture: 'press',
    title: 'Piszemy, póki jest prąd',
    text: ['Drukarnia ma go jeszcze przez godzinę, więc będzie krótko.', 'Nie wiemy, co będzie jutro. Dziś dbajcie o siebie.', 'Do widzenia.'],
    talk: ['D A gdzie jest jutrzejsza gazeta?', 'M Jutrzejszej już nie było.', 'D To my ją napiszemy.', 'O Mama już pisze. W zeszycie.']
  }
]);

export const getClipping = (id) => CLIPPINGS.find((c) => c.id === id) ?? null;
export const getClippingTalk = ({ id, talk }) => ({ id: `paper:${id}`, lines: talk.map((line) => ({ speakerRole: SPEAKERS[line[0]], text: line.slice(2) })) });

/** `read`: przeczytane po kolei, `houses`: który wycinek leży w którym domu. */
export const createClippingState = () => ({ read: [], houses: {} });

export function sanitizeClippings(raw) {
  const state = createClippingState();
  const isKnown = (id) => Boolean(getClipping(id));
  if (Array.isArray(raw?.read)) state.read = [...new Set(raw.read.filter(isKnown))];
  for (const [house, id] of Object.entries(raw?.houses ?? {})) if (isKnown(id)) state.houses[house] = id;
  return state;
}

const isShop = (floor) => floor.rooms.some((room) => room.role === 'shop');
/** Wolne miejsce na podłodze, z dala od drzwi, schodów i szczeliny. Zawsze to samo w tym samym domu. */
function findSpot(floor, rng) {
  const gapAt = (o) => (o ? [o] : []);
  const keepAway = [...floor.links, ...floor.doors ?? [], ...gapAt(floor.exitZone), ...gapAt(floor.gap && { ...floor.gap, h: 1 })];
  const isFar = (x, y) => keepAway.every((o) => Math.hypot(x - Math.max(o.x, Math.min(x, o.x + o.w)), y - Math.max(o.y, Math.min(y, o.y + o.h))) > 16);
  const rooms = floor.rooms.filter((room) => room.role !== 'bathroom');
  for (let i = 0; i < 60; i++) {
    const room = rooms[Math.floor(rng() * rooms.length)];
    const x = Math.round(room.x + 12 + rng() * (room.w - 24));
    const y = Math.round(room.y + 12 + rng() * (room.h - 22));
    const free = resolveCollision(x, y, 9, floor.colliders);
    if (Math.hypot(free.x - x, free.y - y) < 0.01 && isFar(x, y)) return { x, y };
  }
  return null;
}

/** Miejsca liczy się raz na dom i piętro, bo pyta o nie każda klatka. */
const spots = new WeakMap();
/**
 * Gazeta leżąca na tym piętrze albo `null`. Przeczytana zostaje tam, gdzie leżała.
 * @returns {{ x: number, y: number, clipping: object, isRead: boolean, house: string } | null}
 */
export function getPaper(state, interior, worldSeed) {
  const floor = interior?.floors?.[0];
  if (!floor || interior.currentFloor !== 0) return null;
  const house = interior.locationId;
  const known = state.houses[house];
  const clipping = known ? getClipping(known) : CLIPPINGS.find((c) => !state.read.includes(c.id));
  if (!clipping) return null;
  if (!spots.has(floor)) {
    const rng = mulberry32(seedToUint32(`${worldSeed}:paper:${house}`));
    const isHere = rng() < HOUSE_CHANCE && !isShop(floor);
    spots.set(floor, isHere ? findSpot(floor, rng) : null);
  }
  const spot = spots.get(floor);
  return spot && { ...spot, clipping, isRead: state.read.includes(clipping.id), house };
}

/** Zapamiętuje lekturę. Zwraca `true`, gdy to pierwszy raz. */
export function readPaper(state, { clipping, house }) {
  const isFirst = !state.read.includes(clipping.id);
  if (isFirst) state.read.push(clipping.id);
  state.houses[house] = clipping.id;
  return isFirst;
}

/** Gazeta na podłodze: większa i jaśniejsza niż śmieci przy przeszukanych meblach. */
export function drawPaper(ctx, { x, y, isRead }, { isNear, timeSec }) {
  const left = Math.round(x - PAPER.w / 2);
  const top = Math.round(y - PAPER.h / 2);
  const box = (color, dx, dy, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(left + dx, top + dy, w, h);
  };
  box('rgba(11,11,9,0.42)', -1, 2, 16, 10);
  box('#d9cfae', 0, 0, 8, 11);
  box('#c8bd9b', 8, 1, 7, 10);
  box('#eae1c3', 0, 0, 8, 1);
  box('#9c9276', 8, 1, 1, 10);
  box('#2f2c26', 1, 2, 6, 1);
  box('#2f2c26', 1, 4, 4, 1);
  box('#6b6555', 1, 6, 4, 4);
  for (const k of [6, 8]) box('#8f876f', 6, k, 1, 1);
  for (const k of [3, 5, 7, 9]) box('#8f876f', 10, k, 4, 1);
  if (!isRead && Math.sin(timeSec * 1.7) > 0.86) {
    box('#fff8de', 12, -1, 1, 3);
    box('#fff8de', 11, 0, 3, 1);
  }
  if (!isNear) return;
  ctx.strokeStyle = 'rgba(232,212,162,0.8)';
  ctx.lineWidth = 1;
  ctx.strokeRect(left - 2.5, top - 2.5, PAPER.w + 5, PAPER.h + 5);
}
