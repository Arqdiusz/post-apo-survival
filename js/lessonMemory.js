// lessonMemory.js — czy ktoś na tym urządzeniu widział już pierwsze lekcje i czy chce je teraz pominąć („znam już drogę”).
// Lekcje to: pierwsze polowanie (js/huntLesson.js), agregat (js/powerLesson.js), pierwszy wieczór (js/nightLesson.js) i podpowiedzi z pierwszych chwil gry.

const SEEN_KEY = 'postapo_lessons_seen';
const SKIP_KEY = 'postapo_lessons_skip';
/** Chwile, które uczą. Bez nich gra toczy się tak samo, tylko nikt niczego nie tłumaczy. */
const LESSON_FLAGS = ['firstHouse', 'firstResource', 'firstDark', 'firstNight', 'firstPower'];

/** Pamięć przeglądarki bywa zablokowana (tryb prywatny): wtedy lekcje są po prostu od nowa. */
function attempt(action) {
  try {
    return action();
  } catch {
    return null;
  }
}

export const knowsLessons = () => attempt(() => localStorage.getItem(SEEN_KEY)) === '1';

/** Zapamiętuje, gdy rodzina przeszła choć jedną z dużych lekcji. */
export function rememberLessons(prologFlags, hunting) {
  if (prologFlags.firstNight || hunting.lesson === 'done') attempt(() => localStorage.setItem(SEEN_KEY, '1'));
}

/** Życzenie na następne wczytanie strony: „Nowa droga” układa świat od zera. */
export const requestLessonSkip = () => attempt(() => sessionStorage.setItem(SKIP_KEY, '1'));

export function consumeLessonSkip() {
  const isSkipped = attempt(() => sessionStorage.getItem(SKIP_KEY)) === '1';
  attempt(() => sessionStorage.removeItem(SKIP_KEY));
  return isSkipped;
}

export function skipLessons(prologFlags, hunting) {
  for (const flag of LESSON_FLAGS) prologFlags[flag] = true;
  hunting.lesson = 'done';
}
