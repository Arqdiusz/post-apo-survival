// childTalk.js — krótkie rozmowy, które zaczyna pytanie Dziecka: w marszu i w scenach upływu czasu (js/restScene.js).
// Teksty pochodzą z docs/CHILD_QUESTIONS_SPEC.md, poprawione tak, żeby pasowały do gry. Czysta logika bez DOM.
// Dziecko nie ma imienia ani rodzaju gramatycznego. Kwestia ma najwyżej 60 znaków.

/** Najmniej godzin gry od poprzedniej rozmowy; w scenie rodzina i tak siedzi razem, więc wystarczy mniej. */
const GAP_HOURS = { walk: 5, scene: 3 };
const MAX_PER_DAY = 3;
/** Kolejna odsłona tajemnicy najwcześniej po takim czasie. */
const MYSTERY_GAP_HOURS = 20;
const MIN_MORALE = 25;
const SPEAKERS = { D: 'child', M: 'mother', O: 'father' };

/** Zwykłe pytania. `tags`: kiedy pasują; brak oznacza zawsze. Skróty: D Dziecko, M Matka, O Ojciec. */
const ANYTIME = [
  ['ants', 'D Czy mrówki też mają postój?', 'O Mają. Tylko bez ogniska.', 'M I bez rosołu.'],
  ['grass', 'D Czemu trawa jest zielona?', 'M Bo złapała najwięcej światła.', 'D A my tak nie możemy?'],
  ['sky', 'D Czy niebo jest daleko?', 'O Dość daleko.', 'D Dalej niż jutro?'],
  ['fish', 'D Czy ryby piją wodę?', 'M Piją. I mieszkają w niej.', 'D To wygodne.'],
  ['trees', 'D Czy drzewa śpią?', 'O Zimą prawie.', 'D To kto je budzi?', 'M Wiosna. Podobno.'],
  ['socks', 'D Dlaczego giną skarpetki?', 'O Nie wiem. Ja ich nie chowam.', 'M Ja też nie.'],
  ['cloud', 'D Możemy wziąć jedną chmurę?', 'M Nie zmieści się do plecaka.', 'D A do kieszeni?'],
  ['birds', 'D Czy ptaki mają rodziny?', 'M Mają. Czasem nawet gniazda.', 'D To jak my, tylko mniejsze.'],
  ['stones', 'D Czy kamienie rosną?', 'O Bardzo powoli.', 'D To ja rosnę szybciej.'],
  ['beard', 'D Tato, czemu masz brodę?', 'O Bo nie mam nożyczek.', 'M Ma. Tylko nie chce.'],
  ['potatoes', 'D Czy ziemniaki śnią?', 'M Mam nadzieję, że o ogniu.', 'D Ja wolę sny o maśle.'],
  ['shoes', 'D Czemu buty piszczą?', 'O Bo się kłócą.', 'D A które wygrywa?'],
  ['worms', 'D Czy robaki chodzą do szkoły?', 'M Mają inne zajęcia.', 'D Zazdroszczę.'],
  ['down', 'D Czemu woda zawsze idzie w dół?', 'O Bo szuka najprostszej drogi.', 'D Jak tata.'],
  ['seeds', 'D Czy nasiona pamiętają?', 'M Pamiętają, jak rosnąć.', 'D To dobra pamięć.'],
  ['road', 'D Możemy dać drodze imię?', 'M Możemy.', 'D To będzie Pan Zakręt.'],
  ['hug', 'D Czemu uścisk jest ciepły?', 'M Bo ktoś jest blisko.', 'D To najlepszy grzejnik.'],
  ['roadEnd', 'D Czy droga gdzieś się kończy?', 'O Podobno.', 'D To sprawdźmy.']
];
/** Pytania do tego, co akurat widać. Mają pierwszeństwo przed zwykłymi. */
const SITUATIONAL = {
  clear: [
    ['shadows', 'D Czy cienie marzną?', 'M Chowają się przy nas.', 'D To my je grzejemy.'],
    ['sun', 'D Czy słońce się męczy?', 'O Codziennie zachodzi.', 'D To idzie spać jak my.']
  ],
  night: [
    ['moon', 'D Czemu księżyc idzie za nami?', 'O Bo ma daleko do domu.', 'D A my mamy?'],
    ['stars', 'D Czemu gwiazdy mrugają?', 'M Bo patrzą z daleka.', 'D To ja im pomacham.'],
    ['dark', 'D Czy ciemność jest pusta?', 'M Nie. Tylko nie widać, co w niej jest.', 'D To chodźmy bliżej siebie.']
  ],
  snow: [['snow', 'D Czy śnieg wie, że jest zimny?', 'M Chyba nie.', 'D To mu powiedzmy.']],
  rain: [
    ['rainLegs', 'D Czy deszcz ma nogi?', 'O Ma. Miliony.', 'D To dlatego tak stuka?'],
    ['rainStop', 'D Czy deszcz się kiedyś zmęczy?', 'O Zawsze przestaje.', 'D To czemu nie teraz?']
  ],
  fog: [['fog', 'D Co jest za mgłą?', 'O To samo, co przed nią.', 'D To czemu idziemy tak cicho?']],
  wind: [
    ['whistle', 'D Czemu wiatr gwiżdże?', 'O Bo nie zna słów.', 'D To ja mu zaśpiewam.'],
    ['windHome', 'D Czy wiatr ma dom?', 'M Wszędzie i nigdzie.', 'D To jak my.']
  ],
  heat: [['heat', 'D Czy powietrze może być ciężkie?', 'M Może. Dziś jest.', 'D To ja je niosę.']],
  silence: [['silence', 'D Czemu jest tak cicho?', 'M Świat wstrzymał oddech.', 'D To ja też.']],
  forest: [
    ['forestSees', 'D Czy las nas widzi?', 'O Widzi, ale nie ocenia.', 'D To dobrze.'],
    ['whisper', 'D Czemu w lesie mówimy ciszej?', 'O Bo las słucha.', 'D To niech coś powie.']
  ],
  river: [['river', 'D Dokąd idzie ta woda?', 'M Tam, gdzie nas jeszcze nie było.', 'D To jak my.']],
  deer: [['deer', 'D Czy sarna wie, że jest piękna?', 'M Nie musi wiedzieć.', 'D To ja jej powiem.']],
  hungry: [['hunger', 'D Czy głód ma koniec?', 'O Ma. Jak miska.', 'D To duża miska.']],
  house: [
    ['whoLived', 'D Gdzie są ludzie z tego domu?', 'M Nie wiemy.', 'D Ale dom jeszcze pamięta.'],
    ['sadHouse', 'D Czy dom może być smutny?', 'O Może być pusty.', 'D To nie to samo.', 'M Nie. Nie to samo.']
  ],
  flooded: [['wetHouse', 'D Czy dom pamięta, jak było sucho?', 'O Pamięta.', 'D To mu przykro.']],
  broth: [
    ['brothAlways', 'D Czy można jeść rosół zawsze?', 'M Można. Ale nie trzeba.', 'O Ja bym mógł.'],
    ['steam', 'D Skąd rosół wie, że ma parować?', 'M Bo jest ciepły.', 'D A ja też paruję?'],
    ['brothMemory', 'D Czy rosół pamięta, co w nim było?', 'M Pamięta smakiem.', 'D To ja też zapamiętam.']
  ],
  warmNight: [
    ['dreams', 'D Czy sny zostają rano?', 'M Czasem zostają w nas.', 'D To ja poproszę dobry.'],
    ['houseRemembers', 'D Czy ten dom nas zapamięta?', 'M Może na jedną noc.', 'D To zostawmy go w porządku.']
  ],
  coldNight: [['coldColor', 'D Czy zimno ma kolor?', 'O Ma. Bladoniebieski.', 'M Śpijmy blisko.']]
};
/** Rąbek tajemnicy: stała kolejność, tylko wieczorem i nocą przy ogniu albo pod dachem. */
const MYSTERY = [
  ['D Co się właściwie stało?', 'M Świat przestał nas słuchać.', 'O Albo my jego.'],
  ['D Czy zimy zawsze były takie?', 'M Kiedyś przychodziły co rok.', 'O Teraz przychodzą, kiedy chcą.'],
  ['D Mamo, co jest w twoim zeszycie?', 'M Moje stare pomiary.', 'D Czy one się myliły?', 'M Nie. To my się myliliśmy.'],
  ['D Kto powiedział „sprawdzam”?', 'M Nikt. Ja to tak nazwałam.', 'O Ziemia nie mówi.', 'M Ale odpowiedziała.'],
  ['D To ona jest zła?', 'O Nie jest zła. Jest obojętna.', 'M Albo zmęczona.', 'O To nie to samo.'],
  ['D Czy lato się zgubiło?', 'M Pory roku się rozsypały.', 'O A my układamy je z pamięci.'],
  ['D Czy kiedyś było spokojnie?', 'O Tak nam się wydawało.', 'M A ja widziałam liczby.'],
  ['D Mamo, czemu zapisujesz pogodę?', 'M Żeby jutro miało sens.', 'D A wczoraj?', 'M Wczoraj już ma.'],
  ['D Czy my jesteśmy ostatni?', 'M Nie wiemy.', 'O Jesteśmy tu. To wystarczy.'],
  ['D To po co było sprawdzać?', 'M Żeby zobaczyć, czy umiemy słuchać.', 'D I umiemy?', 'O Uczymy się.']
];

const toTalk = (id, lines) => ({ id, lines: lines.map((line) => ({ speakerRole: SPEAKERS[line[0]], text: line.slice(2) })) });
const fromList = ([id, ...lines]) => toTalk(id, lines);
/** Wszystkie rozmowy, do testów. */
export const ALL_TALKS = [...ANYTIME, ...Object.values(SITUATIONAL).flat()].map(fromList)
  .concat(MYSTERY.map((lines, i) => toTalk(`mystery${i + 1}`, lines)));

export function createChildTalkState() {
  return { seen: [], mystery: 0, mysteryAt: null, lastAt: null, day: 0, today: 0 };
}

/** Stan z zapisu gry; złe albo brakujące pola wracają do wartości początkowych. */
export function sanitizeChildTalk(raw) {
  const state = createChildTalkState();
  if (!raw || typeof raw !== 'object') return state;
  for (const key of ['mystery', 'mysteryAt', 'lastAt', 'day', 'today']) if (Number.isFinite(raw[key])) state[key] = raw[key];
  state.mystery = Math.max(0, Math.min(MYSTERY.length, Math.floor(state.mystery)));
  if (Array.isArray(raw.seen)) state.seen = raw.seen.filter((id) => typeof id === 'string').slice(-ALL_TALKS.length);
  return state;
}

/**
 * Wybiera rozmowę na teraz i od razu ją zapamiętuje. Wynik zależy tylko od numeru świata i dotychczasowych rozmów.
 * @param {{ mode: 'walk'|'scene', gameHours: number, seed: number, tags: string[], morale: number, isCrisis: boolean, isIntimate?: boolean }} context
 *   `isIntimate`: wieczór przy ogniu albo pod dachem, pora na odsłonę tajemnicy
 */
export function pickChildTalk(state, { mode, gameHours, seed, tags, morale, isCrisis, isIntimate = false }) {
  const day = Math.floor(gameHours / 24);
  const today = state.day === day ? state.today : 0;
  if (isCrisis || morale < MIN_MORALE || today >= MAX_PER_DAY) return null;
  if (state.lastAt !== null && gameHours - state.lastAt < GAP_HOURS[mode]) return null;
  const remember = (talk) => {
    Object.assign(state, { lastAt: gameHours, day, today: today + 1 });
    return talk;
  };
  const isMysteryDue = isIntimate && state.mystery < MYSTERY.length && (state.mysteryAt === null || gameHours - state.mysteryAt >= MYSTERY_GAP_HOURS);
  if (isMysteryDue) {
    state.mysteryAt = gameHours;
    state.mystery++;
    return remember(toTalk(`mystery${state.mystery}`, MYSTERY[state.mystery - 1]));
  }
  const isNew = ([id]) => !state.seen.includes(id);
  let pool = tags.flatMap((tag) => SITUATIONAL[tag] ?? []).filter(isNew);
  if (!pool.length) pool = ANYTIME.filter(isNew);
  if (!pool.length) {
    // Wszystko już było: najstarsza połowa może wrócić, bo dzieci pytają o to samo po kilku dniach
    state.seen = state.seen.slice(Math.ceil(state.seen.length / 2));
    pool = ANYTIME.filter(isNew);
    if (!pool.length) return null;
  }
  const roll = Math.imul((seed ^ Math.imul(state.seen.length + 1, 0x9e3779b1)) >>> 0, 0x85ebca6b) >>> 0;
  const talk = fromList(pool[(roll >>> 8) % pool.length]);
  state.seen.push(talk.id);
  return remember(talk);
}

/** Czas czytania jednej kwestii w sekundach. */
export const getLineSec = (text) => 2.4 + text.length * 0.055;

/** Odtwarza rozmowę kwestia po kwestii. `view` ma kształt, którego oczekuje js/dialogueView.js. */
export function createTalkPlayer() {
  const view = { active: null, queue: [], stackPeak: 0, isHeld: false };
  let lines = [];
  let elapsed = 0;
  const next = () => {
    const line = lines.shift();
    elapsed = 0;
    view.active = line ? { ...line, alpha: 0 } : null;
  };
  return {
    view,
    isActive: () => Boolean(view.active),
    /** `talk.isHeld`: kwestia nie znika sama, czeka na × */
    play(talk) {
      lines = [...talk.lines];
      view.isHeld = Boolean(talk.isHeld);
      next();
    },
    stop() {
      lines = [];
      view.active = null;
    },
    next,
    update(dt) {
      if (!view.active) return;
      elapsed += dt;
      const left = view.isHeld ? Infinity : getLineSec(view.active.text) - elapsed;
      view.active.alpha = Math.max(0, Math.min(1, elapsed / 0.25, left / 0.3));
      if (left <= 0) next();
    }
  };
}
