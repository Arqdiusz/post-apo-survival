// gameLog.js — dziennik diagnostyczny: co się działo i jak zmieniał się stan rodziny przez ostatnie godziny gry.
// Gracz kopiuje go z menu i wkleja w zgłoszeniu. Nie wpływa na grę i nie wysyła niczego sam.

const LOG_STORAGE_KEY = 'post_apo_road_trip_log_v1';
const LOG_HOURS = 8;
const LOG_LIMIT = 300;
const SNAPSHOT_HOURS = 0.5;
const CHECK_HOURS = 1 / 12;
const NEEDS = [['w', 'water'], ['j', 'food'], ['c', 'warmth'], ['zm', 'fatigue'], ['zd', 'health'], ['m', 'morale']];
const PEOPLE = [['O', 'father'], ['M', 'mother'], ['D', 'child']];
const STOCK = [['J', 'food'], ['W', 'water'], ['Op', 'wood'], ['L', 'meds'], ['Pal', 'fuel'], ['Cz', 'parts']];
const LEGEND = 'O/M/D: w woda, j jedzenie, c ciepło, zm zmęczenie, zd zdrowie, m morale (0-100). Zapasy: J jedzenie, W woda, Op opał, L leki, Pal paliwo, Cz części.';

function readStored() {
  try {
    const lines = JSON.parse(localStorage.getItem(LOG_STORAGE_KEY));
    return Array.isArray(lines) ? lines.filter((l) => Number.isFinite(l?.at) && typeof l.text === 'string') : [];
  } catch {
    return [];
  }
}

function describeMember(label, m) {
  const extras = [m.buff?.id, m.boost?.id, m.brew?.id, m.injury?.id, m.illness.stage === 'healthy' ? null : m.illness.stage].filter(Boolean);
  return `${label} ${NEEDS.map(([short, key]) => short + Math.round(m[key])).join(' ')}${extras.length ? ` (${extras.join(', ')})` : ''}`;
}

/**
 * @param {{ getState: () => { at: number, clock: string, place: string, members: object, inventory: object, statuses: string }, version: string }} deps
 */
export function createGameLog({ getState, version }) {
  const lines = readStored();
  let lastSnapshotAt = -Infinity;
  let lastCheckAt = -Infinity;
  let lastStatuses = '';

  function add(text) {
    const s = getState();
    // Ten sam komunikat trafia do Kroniki i na ekran, więc drugi raz nic nie wnosi
    const last = lines.at(-1);
    if (last && last.at === s.at && last.what === text) return;
    const stock = STOCK.map(([short, key]) => short + s.inventory[key]).join(' ');
    const people = PEOPLE.map(([label, role]) => describeMember(label, s.members[role])).join(' | ');
    lines.push({ at: s.at, what: text, text: `${s.clock} | ${text} | ${people} | ${stock} | ${s.place}` });
    while (lines.length > LOG_LIMIT || lines[0].at < s.at - LOG_HOURS) lines.shift();
    lastSnapshotAt = s.at;
    try {
      localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Bez pamięci przeglądarki dziennik działa do zamknięcia karty
    }
  }

  return {
    add,
    /** Wołane co klatkę: wpis co pół godziny gry i przy każdej zmianie statusu. */
    tick(at) {
      if (Math.abs(at - lastCheckAt) < CHECK_HOURS) return;
      lastCheckAt = at;
      const { statuses } = getState();
      if (statuses !== lastStatuses) {
        lastStatuses = statuses;
        add(`statusy: ${statuses}`);
      } else if (Math.abs(at - lastSnapshotAt) >= SNAPSHOT_HOURS) add('bez zmian');
    },
    clear() {
      lines.length = 0;
      try {
        localStorage.removeItem(LOG_STORAGE_KEY);
      } catch {
        // nic do usunięcia
      }
    },
    getText: (details) => [`POST-APO ${version}, dziennik ostatnich ${LOG_HOURS} h gry`, details, LEGEND, ...lines.map((l) => l.text)].join('\n')
  };
}

/** Kopiuje tekst także w przeglądarkach, które nie dają dostępu do schowka. */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.cssText = 'position:fixed;left:0;top:0;opacity:0';
    document.body.appendChild(area);
    area.select();
    const isCopied = document.execCommand('copy');
    area.remove();
    return isCopied;
  }
}
