/**
 * Wspólny czas pod dachem: poprawia nastrój od razu, a najbliższą noc robi spokojniejszą.
 * Każde zajęcie raz do następnego snu. `morale` i `calm` (dodatkowo zdjęte zmęczenie po nocy) widzi tylko kod.
 */
export const TOGETHER = Object.freeze([
  {
    id: 'song', name: 'Piosenka', act: 'Zaśpiewajcie', hours: 0.5, time: '30 min', morale: 3, calm: 3,
    message: 'Zaśpiewaliście cicho jedną piosenkę.',
    scene: ['Matka zaczyna nucić.', 'Ojciec myli słowa. Dziecko go poprawia.', 'Ostatnią zwrotkę śpiewają razem, po cichu.']
  },
  {
    id: 'cards', name: 'Karty', act: 'Zagrajcie', hours: 1, time: '1 h', morale: 6, calm: 5,
    message: 'Zagraliście w karty. Przez godzinę nikt nie mówił o drodze.',
    scene: ['Ojciec tasuje zniszczoną talię. Brakuje dwóch kart.', 'Dziecko wygrywa. Trzeci raz z rzędu.', 'Matka udaje, że nie widzi karty w rękawie.']
  },
  {
    id: 'book', name: 'Książka', act: 'Poczytajcie', hours: 1.5, time: '1,5 h', morale: 9, calm: 8, needsBook: true,
    message: 'Matka czytała na głos, aż Dziecku zaczęły się kleić oczy.',
    scene: ['Matka otwiera książkę tam, gdzie leży źdźbło trawy.', 'Dziecko pyta, co to jest tramwaj.', 'Jeszcze jeden rozdział. A potem jeszcze jeden.']
  },
  {
    // Wiersz pojawia się dopiero, gdy rodzina znajdzie gitarę; `sec` to długość piosenki z assets/sfx/guitar-song.ogg
    id: 'guitar', name: 'Gitara', act: 'Zagrajcie', hours: 1, time: '1 h', morale: 9, calm: 7, needsGuitar: true, sec: 26,
    message: 'Ojciec grał na gitarze. Przez godzinę nikt nie patrzył na drzwi.',
    scene: ['Ojciec gra powoli. Jedna struna trochę brzęczy.', 'Palce pamiętają więcej niż on sam.', 'Ostatni dźwięk długo nie gaśnie.']
  },
  {
    id: 'story', name: 'Opowieść przy ogniu', act: 'Posłuchajcie', hours: 2, time: '2 h', morale: 12, calm: 12, wood: 1,
    message: 'Siedzieliście przy ogniu i słuchaliście, jak było kiedyś.',
    // `warm`: bez ognia, bo jest ciepło albo grzeje prąd
    warm: { name: 'Opowieść', message: 'Siedzieliście razem i słuchaliście, jak było kiedyś.', scene: ['Ojciec siada i długo milczy.', 'Opowiada o domu z niebieską furtką.', 'Dziecko prosi, żeby powtórzyć koniec.'] },
    scene: ['Ojciec dokłada do ognia i długo milczy.', 'Opowiada o domu z niebieską furtką.', 'Dziecko prosi, żeby powtórzyć koniec.']
  }
]);

/** Rozmowy przy gitarze, po jednej na granie; potem jest już tylko muzyka. */
const GUITAR_TALKS = Object.freeze([
  [['child', 'Zagrasz jeszcze?']], // słowa Arka, także w zajawce
  [['child', 'Grałeś to kiedyś dla ludzi?'], ['father', 'Teraz gram dla was.']],
  [['child', 'Mamo, czemu się uśmiechasz?'], ['mother', 'Tata grał to, kiedy się poznaliśmy.']]
]);

/** `from`: Dziecko odzywa się dopiero, gdy Ojciec już trochę pograł. @param {number} songs ile razy Ojciec już grał, razem z tym razem */
export function getGuitarTalk(songs) {
  const lines = GUITAR_TALKS[songs - 1];
  return lines ? { id: `guitar${songs}`, from: 0.55, lines: lines.map(([speakerRole, text]) => ({ speakerRole, text })) } : null;
}

/** W ciepłą porę opowieść nie wymaga ognia; przy prądzie z agregatu też nikt nie dokłada. */
export const needsFire = (activity, powerHours, isWarm) => Boolean(activity.wood) && !powerHours && !isWarm;

export const createTogetherState = () => ({ hasBook: false, hasGuitar: false, isAsked: false, songs: 0, done: [], calm: 0, isLit: false });

export function sanitizeTogether(raw) {
  const ids = TOGETHER.map((a) => a.id);
  return {
    hasBook: raw?.hasBook === true,
    hasGuitar: raw?.hasGuitar === true,
    isAsked: raw?.isAsked === true, // Dziecko już zapytało „Zagrasz?” (js/guitarScene.js)
    songs: Number.isInteger(raw?.songs) ? Math.max(0, raw.songs) : 0,
    done: Array.isArray(raw?.done) ? ids.filter((id) => raw.done.includes(id)) : [],
    calm: Number.isFinite(raw?.calm) ? Math.max(0, Math.min(12, raw.calm)) : 0,
    isLit: raw?.isLit === true // wieczór przy pochodniach na ścianach
  };
}

/** Książka stoi na regale; rzadziej ktoś zostawił ją w biurku albo przy łóżku. `roll` to los tego miejsca (0–1). */
export function findBook(together, { id, kind }, roll) {
  if (together.hasBook || /pantry|cellar/.test(id)) return false;
  if (kind !== 'bookshelf' && !((kind === 'desk' || kind === 'nightstand') && roll < 0.25)) return false;
  together.hasBook = true;
  return true;
}
