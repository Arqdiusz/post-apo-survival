// skyLight.js — skąd o danej godzinie świeci słońce albo księżyc i jak pada przez okno.
// Czysta logika bez DOM. Okna są w północnej ścianie, a światło jest umowne: rano wpada od wschodu, wieczorem od zachodu.

const SUNRISE = 5.5;
const SUNSET = 20.5;
const MOONRISE = 21;
const MOONSET = 5;

const lerp = (a, b, t) => a + (b - a) * t;
const LOW_SUN = [240, 178, 108];
const HIGH_SUN = [244, 231, 192];
const MOON = [150, 172, 205];

/** Przejście z `from` do `to` przez północ: 0 na początku, 1 na końcu, poza nim `null`. */
function getProgress(hour, from, to) {
  const span = (to - from + 24) % 24;
  const passed = (hour - from + 24) % 24;
  return passed < span ? passed / span : null;
}

/**
 * Plama światła z okna. `slant` to przesunięcie w bok na każdy piksel w głąb pokoju (ujemne w lewo), `reach` mnoży długość,
 * `alpha` maleje do zera przy wschodzie i zachodzie, a przy zachmurzeniu (`clarity` < 1) plama blednie.
 * @returns {{ isMoon: boolean, slant: number, reach: number, color: number[], alpha: number } | null}
 */
export function getWindowLight(gameHours, clarity = 1) {
  const hour = ((gameHours % 24) + 24) % 24;
  const day = getProgress(hour, SUNRISE, SUNSET);
  const progress = day ?? getProgress(hour, MOONRISE, MOONSET);
  if (progress === null) return null;
  const height = Math.sin(progress * Math.PI);
  const fade = Math.min(1, height * 4) * clarity;
  const slant = lerp(-1.05, 1.05, progress);
  if (day === null) return { isMoon: true, slant, reach: lerp(1.6, 1.2, height), color: MOON, alpha: 0.26 * fade };
  return {
    isMoon: false,
    slant,
    reach: lerp(1.8, 1.05, height),
    color: LOW_SUN.map((v, i) => Math.round(lerp(v, HIGH_SUN[i], height))),
    alpha: lerp(0.42, 0.3, height) * fade
  };
}
