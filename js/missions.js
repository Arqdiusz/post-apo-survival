// Małe misje rodziny (docs/QUESTS_SPEC.md). Na razie jedna: „Ubrania”.
// Zaczyna się sama przy zwykłym przeszukiwaniu, nie daje zasobu i niczego nie blokuje.

/** `coldAfter`: po tylu godzinach z dziurą Dziecko marznie szybciej (`coldFactor`), aż do naprawy. */
export const CLOTHES = Object.freeze({ pieces: 2, mendMinutes: 20, coldAfter: 48, coldFactor: 1.35 });
/** Łata z ciemnej zasłony, dobrze widoczna na musztardowej kurtce. */
export const PATCH_COLOR = '#4d6470';

/** W czym rodzina szuka materiału i co tam znajduje. Misję zaczyna tylko szafa albo komoda. */
const CLOTH = Object.freeze({
  wardrobe: 'kawałek grubej zasłony',
  dresser: 'stary lniany obrus',
  trunk: 'stary płaszcz',
  double_bed: 'mocne prześcieradło',
  child_bed: 'mocne prześcieradło'
});
const STARTS_IN = new Set(['wardrobe', 'dresser']);
const LINES = Object.freeze([
  'Pokaż rękaw. Przetarty na wylot. Ten materiał się nada, ale potrzebny jest jeszcze jeden kawałek.',
  'To wystarczy na porządną łatę. Usiądźmy na chwilę, zaszyję ci rękaw.'
]);

/** `clothes`: none → torn → patched. `spots` to przeszukane meble z materiałem, `hours` to czas z dziurą. */
export function createMissionState() {
  return { clothes: 'none', spots: [], hours: 0, isColdTold: false };
}

export function sanitizeMissions(raw) {
  const out = createMissionState();
  if (!raw || !['torn', 'patched'].includes(raw.clothes)) return out;
  out.clothes = raw.clothes;
  out.spots = [...new Set(Array.isArray(raw.spots) ? raw.spots.filter((id) => typeof id === 'string') : [])].slice(0, CLOTHES.pieces);
  out.hours = Number.isFinite(raw.hours) ? Math.max(0, raw.hours) : 0;
  out.isColdTold = raw.isColdTold === true;
  return out;
}

const hasCloth = (missions) => missions.spots.length >= CLOTHES.pieces;
const isSleeveCold = (missions) => missions.clothes === 'torn' && missions.hours >= CLOTHES.coldAfter;

/**
 * Przeszukany mebel. Pierwsza szafa albo komoda po noclegu pod dachem, od drugiej doby, zaczyna misję i od razu daje kawałek materiału.
 * @returns {{ cloth: string, text: string } | null} co znaleziono i co mówi Matka
 */
export function searchForCloth(missions, { kind, spot, gameHours, hasSlept }) {
  const cloth = CLOTH[kind];
  if (!cloth || missions.clothes === 'patched' || hasCloth(missions) || missions.spots.includes(spot)) return null;
  if (missions.clothes === 'none') {
    if (!STARTS_IN.has(kind) || !hasSlept || gameHours < 24) return null;
    missions.clothes = 'torn';
  }
  missions.spots.push(spot);
  return { cloth, text: LINES[missions.spots.length - 1] };
}

/** Matka zaszywa rękaw. Tylko pod dachem i tylko z materiałem. */
export function mendClothes(missions, isSheltered) {
  if (missions.clothes !== 'torn' || !hasCloth(missions)) return { ok: false, message: 'Brakuje materiału na łatę.' };
  if (!isSheltered) return { ok: false, message: 'Rękaw da się zaszyć dopiero pod dachem.' };
  missions.clothes = 'patched';
  return { ok: true, minutes: CLOTHES.mendMinutes, message: 'Matka zaszyła rękaw. Łata trzyma mocno.' };
}

export function tickMissions(missions, hours) {
  if (missions?.clothes === 'torn') missions.hours += hours;
}

/** Ile razy szybciej ucieka ciepło danej osobie. */
export const getSleeveCold = (missions, role) => (role === 'child' && missions && isSleeveCold(missions) ? CLOTHES.coldFactor : 1);

/** Dziecko raz mówi na dworze, że przez rękaw wieje. */
export function takeColdLine(missions) {
  if (!isSleeveCold(missions) || missions.isColdTold) return null;
  missions.isColdTold = true;
  return 'Mamo, wieje mi przez ten rękaw.';
}

/** Wiersz w stanie rodziny; `null`, gdy nie ma misji. */
export function describeMission(missions, isSheltered) {
  if (missions.clothes !== 'torn') return null;
  const isReady = hasCloth(missions);
  const isCold = isSleeveCold(missions);
  return {
    name: 'Ubrania',
    word: isCold ? 'dziurawy rękaw, Dziecko szybciej marznie' : isReady ? 'materiału wystarczy' : 'przetarty rękaw',
    isLow: isCold,
    canMend: isReady && isSheltered,
    text: [
      'Dziecko ma przetarty rękaw.',
      isReady ? (isSheltered ? 'Materiału wystarczy, Matka może go zaszyć.' : 'Materiału wystarczy. Matka zaszyje go pod dachem.')
        : 'Na łatę brakuje jeszcze kawałka materiału. Warto zajrzeć do szaf, komód, kufrów i łóżek.',
      isCold ? 'Przez dziurę wieje, więc na dworze Dziecko szybciej traci ciepło.' : 'Jeśli tak zostanie, za jakiś czas Dziecko zacznie szybciej marznąć.'
    ].join(' ')
  };
}
