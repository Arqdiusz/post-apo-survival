// roadEvents.js — losowe zdarzenia podczas postoju w drodze (karty z wyborem).
// Zasady: najwyżej jedno na postój, zawsze jest darmowe wyjście, bez walki, bez ludzi i bez natychmiastowej śmierci.
// Zdarzenie wraca dopiero wtedy, gdy rodzina przeżyła już wszystkie, które mogły się trafić.
// Czysta logika: bez DOM i Canvasa. Losowość wyłącznie z przekazanego `rng`.

import { addResource, spendResource } from './inventory.js';
import { FAMILY_ROLES, RESOURCE_WEIGHTS } from './familyNeeds.js';
import { relieveLegs, tireLegs } from './spirits.js';
import { ROAD_STOP } from './roadStop.js';
import { addStrain } from './bodyLuck.js';

const HEAVY_DROP = 2; // tyle sztuk zostaje, gdy pasek pęknie

/** Zmienia potrzeby podanych osób; zdrowie nigdy nie spada przez zdarzenie do zera. */
function shift(survivalState, roles, changes) {
  for (const role of roles) {
    const m = survivalState.members[role];
    for (const [key, delta] of Object.entries(changes)) {
      if (key === 'fatigue' && delta > 0) addStrain(m, role, delta, 'postój');
      else m[key] = Math.min(100, Math.max(key === 'health' ? 1 : 0, m[key] + delta));
    }
  }
}

/** Zapas, który waży najwięcej (i jest go dość, żeby część zostawić), albo `null`. */
function heaviest(inventory) {
  const [key] = Object.keys(RESOURCE_WEIGHTS)
    .filter((k) => k !== 'food' && k !== 'water' && inventory[k] >= HEAVY_DROP)
    .sort((a, b) => inventory[b] * RESOURCE_WEIGHTS[b] - inventory[a] * RESOURCE_WEIGHTS[a]);
  return key || null;
}

const LEFT_BEHIND = { wood: 'Opału', meds: 'Leków', fuel: 'Paliwa', parts: 'Części' };

/**
 * `when(ctx)` sprawdza warunek, a `options(ctx)` buduje wybory. `ctx`: { inventory, survivalState, hoursToRain, isSnowy, isWet, hour }.
 * `run(ctx, rng)` wprowadza skutki i zwraca { message, minutes }.
 */
export const ROAD_EVENTS = Object.freeze([
  {
    id: 'rustle',
    title: 'Szelest przy plecaku',
    text: 'Tuż obok plecaka coś szeleści. Milknie, gdy ktoś się poruszy, i zaraz zaczyna znowu.',
    when: ({ inventory }) => inventory.food >= 1,
    options: () => [
      {
        label: 'Ojciec wstaje i przegania (zmęczy się)',
        run({ survivalState, inventory }, rng) {
          shift(survivalState, ['father'], { fatigue: 8 });
          const roll = rng();
          if (roll < 0.15) {
            spendResource(inventory, 'food', 1);
            return { minutes: 5, message: 'Lis był szybszy. Zniknął z zawiniątkiem w zębach (-1 Jedzenie).' };
          }
          return { minutes: 5, message: roll < 0.7 ? 'Zza plecaka wyskakuje lis i ucieka. Nic nie zabrał.' : 'To tylko wiatr szarpał folią. Ojciec wraca i siada ciężko.' };
        }
      },
      {
        label: 'Rzucacie kawałek jedzenia (-1 Jedzenie)',
        run({ survivalState, inventory }) {
          spendResource(inventory, 'food', 1);
          shift(survivalState, ['child'], { morale: 8 });
          shift(survivalState, ['mother', 'father'], { morale: 2 });
          return { minutes: 5, message: 'Zza plecaka wychodzi chudy lis. Bierze kawałek i długo patrzy na Dziecko, zanim odejdzie.' };
        }
      },
      {
        label: 'Siedzicie cicho i czekacie',
        run({ survivalState, inventory }, rng) {
          const roll = rng();
          if (roll < 0.35) {
            const lost = Math.min(inventory.food, rng() < 0.3 ? 2 : 1);
            spendResource(inventory, 'food', lost);
            return { minutes: 0, message: `Szelest ucichł. Plecak jest rozgrzebany, a wokół widać małe ślady łap (-${lost} Jedzenie).` };
          }
          if (roll < 0.7) {
            shift(survivalState, ['child'], { morale: 3 });
            return { minutes: 0, message: 'Na plecak wspina się mysz. Dziecko wstrzymuje oddech, żeby jej nie spłoszyć.' };
          }
          return { minutes: 0, message: 'Szelest cichnie. To był tylko wiatr.' };
        }
      }
    ]
  },
  {
    id: 'berries',
    title: 'Garść jagód',
    text: 'Dziecko przynosi garść ciemnych jagód. Pachną słodko, ale nikt nie jest pewien, co to za krzak.',
    when: ({ isSnowy }) => !isSnowy,
    options: () => [
      {
        label: 'Zjadacie od razu',
        run({ survivalState }, rng) {
          if (rng() < 0.7) {
            shift(survivalState, FAMILY_ROLES, { food: 9, morale: 3 });
            return { minutes: 5, message: 'Słodkie. Przez chwilę nikt nic nie mówi, wszyscy jedzą.' };
          }
          shift(survivalState, FAMILY_ROLES, { health: -5, water: -10, morale: -3 });
          return { minutes: 20, message: 'Po kwadransie wszystkich boli brzuch. To nie były dobre jagody.' };
        }
      },
      {
        label: 'Matka najpierw je sprawdza (20 min)',
        run({ survivalState, inventory }, rng) {
          if (rng() < 0.6) {
            addResource(inventory, 'food', 1);
            shift(survivalState, ['child'], { morale: 4 });
            return { minutes: 20, message: 'Matka długo ogląda liście i poznaje świdośliwę. Uzbierało się na później (+1 Jedzenie).' };
          }
          return { minutes: 20, message: 'Matka kręci głową i wyrzuca jagody. Lepiej nie ryzykować.' };
        }
      },
      {
        label: 'Wyrzućcie je',
        run({ survivalState }) {
          shift(survivalState, ['child'], { morale: -3 });
          return { minutes: 0, message: 'Dziecko wyrzuca jagody i długo patrzy na krzak.' };
        }
      }
    ]
  },
  {
    id: 'strap',
    title: 'Pęknięty pasek',
    text: 'Przy podnoszeniu plecaka pęka pasek. Szew puścił na całej długości.',
    when: ({ inventory }) => heaviest(inventory) !== null,
    options: ({ inventory }) => {
      const heavy = heaviest(inventory);
      return [
        {
          label: 'Ojciec naprawia (15 min, -1 Część)',
          disabled: inventory.parts < 1,
          run() {
            spendResource(inventory, 'parts', 1);
            return { minutes: 15, message: 'Drut i kawałek taśmy. Pasek trzyma lepiej niż przedtem (-1 Część).' };
          }
        },
        {
          label: `Zostawiacie najcięższe rzeczy (-${HEAVY_DROP} ${LEFT_BEHIND[heavy]})`,
          run() {
            spendResource(inventory, heavy, HEAVY_DROP);
            return { minutes: 0, message: `Lżejszy plecak da się nieść na jednym pasku (-${HEAVY_DROP} ${LEFT_BEHIND[heavy]}).` };
          }
        },
        {
          label: 'Ojciec niesie go w rękach (zmęczy się)',
          run({ survivalState }) {
            shift(survivalState, ['father'], { fatigue: 15 });
            return { minutes: 0, message: 'Ojciec niesie plecak pod pachą, aż znajduje po drodze kawałek drutu. Pasek trzyma, ale ręce bolą.' };
          }
        }
      ];
    }
  },
  {
    id: 'rain_smell',
    title: 'Zapach deszczu',
    text: 'Matka podnosi głowę. Wiatr się zmienił i niesie zapach mokrej ziemi.',
    when: ({ hoursToRain }) => hoursToRain !== null && hoursToRain > 0.6,
    options: ({ hoursToRain }) => [
      {
        label: 'Zwijacie się i ruszacie od razu',
        run({ survivalState }) {
          shift(survivalState, FAMILY_ROLES, { fatigue: 4 });
          return { minutes: 0, message: `Ruszacie. Matka daje wam około ${Math.max(1, Math.round(hoursToRain))} h, zanim lunie.` };
        }
      },
      {
        label: 'Dokańczacie odpoczynek (30 min)',
        run({ survivalState }) {
          shift(survivalState, FAMILY_ROLES, { fatigue: -7 });
          return { minutes: 30, message: 'Jeszcze pół godziny siedzicie w ciszy. Niebo robi się ciemniejsze.' };
        }
      }
    ]
  },
  {
    id: 'dog',
    title: 'Chudy pies',
    text: 'Kawałek dalej stoi pies, same żebra. Nie szczeka i nie podchodzi, tylko patrzy.',
    when: () => true,
    options: ({ inventory }) => [
      {
        label: 'Dzielicie się z nim (-1 Jedzenie)',
        disabled: inventory.food < 1,
        run({ survivalState }) {
          spendResource(inventory, 'food', 1);
          shift(survivalState, ['child'], { morale: 8 });
          shift(survivalState, ['mother', 'father'], { morale: 3 });
          return { minutes: 10, message: 'Pies je szybko, a potem kładzie się kilka kroków od was. Gdy się zbieracie, macha ogonem i zostaje (-1 Jedzenie).' };
        }
      },
      {
        label: 'Dziecko woła go cicho (10 min)',
        run({ survivalState }, rng) {
          if (rng() < 0.5) {
            shift(survivalState, FAMILY_ROLES, { morale: 4 });
            return { minutes: 10, message: 'Podchodzi na wyciągnięcie ręki. Dziecko dotyka jego ucha i pies odchodzi w trawę.' };
          }
          return { minutes: 10, message: 'Pies przechyla głowę, ale nie rusza się z miejsca. Potem już go nie ma.' };
        }
      },
      {
        label: 'Mijacie go powoli',
        run({ survivalState }) {
          shift(survivalState, ['child'], { morale: -4 });
          return { minutes: 0, message: 'Dziecko ogląda się jeszcze długo. Pies siedzi tam, gdzie siedział.' };
        }
      }
    ]
  },
  {
    id: 'sign',
    title: 'Skrzypiąca tabliczka',
    text: 'Obok, na jednej śrubie, wisi blaszana tabliczka. Przy każdym podmuchu skrzypi tak samo.',
    when: () => true,
    options: ({ inventory }) => [
      {
        label: 'Ojciec ją przykręca (15 min, -1 Część)',
        disabled: inventory.parts < 1,
        run({ survivalState }) {
          spendResource(inventory, 'parts', 1);
          shift(survivalState, FAMILY_ROLES, { morale: 5 });
          return { minutes: 15, message: 'Robi się cicho. Matka mówi, że wisi prosto jak dawniej (-1 Część).' };
        }
      },
      {
        label: 'Ojciec zdejmuje ją i rozbiera (20 min, zmęczy się)',
        run({ survivalState }, rng) {
          shift(survivalState, ['father'], { fatigue: 8 });
          if (rng() < 0.6) {
            addResource(inventory, 'parts', 1);
            return { minutes: 20, message: 'Śruba, kątownik i kawałek dobrej blachy. Przyda się (+1 Część).' };
          }
          return { minutes: 20, message: 'Śruba pęka, a blacha kruszy się w palcach. Została sama rdza.' };
        }
      },
      {
        label: 'Niech skrzypi',
        run: () => ({ minutes: 0, message: 'Słychać ją jeszcze długo za plecami.' })
      }
    ]
  },
  {
    id: 'ants',
    title: 'Mrówki w zapasach',
    text: 'Po plecaku ciągnie się cienka, czarna nitka. Mrówki znalazły drogę do jedzenia.',
    when: ({ inventory, isSnowy, isWet }) => inventory.food >= 1 && !isSnowy && !isWet,
    options: ({ inventory }) => [
      {
        label: 'Matka przebiera wszystko po kolei (20 min)',
        run: () => ({ minutes: 20, message: 'Matka wyjmuje, otrzepuje i pakuje od nowa. Nic się nie zmarnowało.' })
      },
      {
        label: 'Dziecko sypie im okruchy obok (10 min)',
        run({ survivalState }, rng) {
          shift(survivalState, ['child'], { morale: 5 });
          if (rng() < 0.7) return { minutes: 10, message: 'Nitka skręca do okruchów. Dziecko jest pewne, że je przekonało.' };
          spendResource(inventory, 'food', 1);
          return { minutes: 10, message: 'Mrówki biorą okruchy i wracają po resztę. Jednej porcji nie da się uratować (-1 Jedzenie).' };
        }
      },
      {
        label: 'Strząsacie je i idziecie',
        run(_, rng) {
          if (rng() < 0.5) return { minutes: 0, message: 'Kilka mrówek idzie z wami. Reszta zapasów jest cała.' };
          spendResource(inventory, 'food', 1);
          return { minutes: 0, message: 'Dopiero po drodze widać, ile ich zostało w środku. Jedna porcja jest do wyrzucenia (-1 Jedzenie).' };
        }
      }
    ]
  },
  {
    id: 'warm_stone',
    title: 'Ciepły kamień',
    text: 'Duży, ciemny kamień jest cieplejszy niż ziemia wokół. Trzyma w sobie ciepło z całego dnia.',
    when: ({ hour, isSnowy, isWet, survivalState }) => hour >= 14 && hour < 21 && !isSnowy && !isWet && !survivalState.heat.mode,
    options: () => [
      {
        label: 'Siadacie na nim wszyscy (20 min)',
        run({ survivalState }) {
          shift(survivalState, FAMILY_ROLES, { warmth: 12, fatigue: -3, morale: 2 });
          return { minutes: 20, message: 'Siedzicie ramię w ramię, aż kamień stygnie.' };
        }
      },
      {
        label: 'Dziecko bierze mały kamień do kieszeni',
        run({ survivalState }) {
          shift(survivalState, ['child'], { warmth: 6, morale: 5 });
          return { minutes: 0, message: 'Dziecko trzyma rękę w kieszeni i nikomu nie mówi, czy jeszcze jest ciepły.' };
        }
      }
    ]
  },
  {
    id: 'hare',
    title: 'Zając',
    text: 'Kilka kroków dalej zając staje słupka. Jeszcze was nie zauważył.',
    when: ({ hour }) => hour >= 5 && hour < 21,
    options: () => [
      {
        label: 'Patrzycie bez ruchu (10 min)',
        run({ survivalState }) {
          shift(survivalState, FAMILY_ROLES, { morale: 4 });
          return { minutes: 10, message: 'Zając myje uszy, jakby nikogo nie było. Potem jednym susem znika.' };
        }
      },
      {
        label: 'Ojciec idzie jego ścieżką (20 min, zmęczy się)',
        run({ survivalState, inventory }, rng) {
          shift(survivalState, ['father'], { fatigue: 7 });
          if (rng() < 0.5) {
            addResource(inventory, 'water', 1);
            return { minutes: 20, message: 'Ścieżka prowadzi do zagłębienia z czystą wodą. Ojciec wraca z pełną butelką (+1 Woda).' };
          }
          return { minutes: 20, message: 'Ścieżka gubi się w krzakach. Ojciec wraca z rzepami na spodniach.' };
        }
      }
    ]
  },
  {
    id: 'dew',
    title: 'Rosa',
    text: 'Trawa jest ciężka od rosy. Każde źdźbło trzyma jedną kroplę.',
    when: ({ hour, isSnowy, isWet }) => hour >= 4 && hour < 9 && !isSnowy && !isWet,
    options: () => [
      {
        label: 'Matka zbiera ją szmatką (20 min)',
        run({ survivalState, inventory }, rng) {
          if (rng() < 0.75) {
            addResource(inventory, 'water', 1);
            return { minutes: 20, message: 'Matka wyżyma szmatkę raz za razem. Zbiera się prawie cała butelka (+1 Woda).' };
          }
          shift(survivalState, ['mother'], { warmth: -5 });
          return { minutes: 20, message: 'Trawa jest tu za rzadka. Zostały mokre rękawy i kilka łyków.' };
        }
      },
      {
        label: 'Dziecko zlizuje krople z liści (5 min)',
        run({ survivalState }) {
          shift(survivalState, ['child'], { water: 10, morale: 4 });
          return { minutes: 5, message: 'Dziecko mówi, że rosa smakuje jak zimny kamień.' };
        }
      },
      {
        label: 'Zbieracie się, póki chłodno',
        run: () => ({ minutes: 0, message: 'Nogawki są mokre do kolan, ale idzie się lekko.' })
      }
    ]
  },
  {
    id: 'pebble',
    title: 'Kamyk w bucie',
    text: 'Dziecko wstaje i od razu siada. Coś je uwiera, ale mówi, że to nic.',
    when: ({ survivalState }) => survivalState.members.child.fatigue >= 20 || survivalState.spirits.legs >= 1,
    options: ({ inventory }) => [
      {
        label: 'Matka zdejmuje but i przemywa piętę (10 min, -1 Woda)',
        disabled: inventory.water < 1,
        run({ survivalState }) {
          spendResource(inventory, 'water', 1);
          relieveLegs(survivalState.spirits, 2);
          shift(survivalState, ['child'], { morale: 4 });
          return { minutes: 10, message: 'Był kamyk i był pęcherz. Po chwili Dziecko staje pewnie na obu nogach (-1 Woda).' };
        }
      },
      {
        label: 'Ojciec bierze Dziecko na barana (zmęczy się)',
        run({ survivalState }) {
          shift(survivalState, ['father'], { fatigue: 14 });
          relieveLegs(survivalState.spirits, 3);
          shift(survivalState, ['child'], { morale: 6 });
          return { minutes: 0, message: 'Z góry widać dalej. Dziecko opowiada, co jest za zakrętem, a Ojciec liczy kroki.' };
        }
      },
      {
        label: 'Skoro to nic, idziecie',
        run({ survivalState }) {
          tireLegs(survivalState.spirits, 1);
          shift(survivalState, ['child'], { morale: -4 });
          return { minutes: 0, message: 'Dziecko nie skarży się ani razu. Tylko idzie trochę bokiem.' };
        }
      }
    ]
  },
  {
    id: 'where_to',
    title: 'Dokąd idziemy?',
    text: 'Dziecko rysuje patykiem po ziemi. „Dokąd my właściwie idziemy?”',
    when: () => true,
    options: () => [
      {
        label: 'Ojciec mówi prawdę: nie wiemy',
        run({ survivalState }) {
          shift(survivalState, ['child'], { morale: -4 });
          shift(survivalState, ['father', 'mother'], { morale: 5 });
          return { minutes: 5, message: 'Dziecko kiwa głową. Rodzicom jest lżej, że nie muszą udawać.' };
        }
      },
      {
        label: 'Matka opowiada o ciepłym domu (15 min)',
        run({ survivalState }) {
          shift(survivalState, ['child'], { morale: 9 });
          shift(survivalState, ['mother'], { morale: -3 });
          return { minutes: 15, message: 'Jest w nim piec i pies. Dziecko się uśmiecha, Matka odwraca wzrok.' };
        }
      },
      {
        label: 'Milczycie',
        run({ survivalState }) {
          shift(survivalState, FAMILY_ROLES, { morale: -2 });
          return { minutes: 0, message: 'Nikt nie odpowiada. Dziecko zaciera rysunek butem.' };
        }
      }
    ]
  }
]);

/** Losuje zdarzenie na postój albo `null`; zapamiętuje je w `survivalState.roadEventsSeen`. */
export function rollRoadEvent(ctx, rng, chance = ROAD_STOP.eventChance) {
  if (rng() >= chance) return null;
  const { survivalState } = ctx;
  const possible = ROAD_EVENTS.filter((e) => e.when(ctx));
  let fresh = possible.filter((e) => !survivalState.roadEventsSeen.includes(e.id));
  if (fresh.length === 0) {
    survivalState.roadEventsSeen = survivalState.roadEventsSeen.filter((id) => !possible.some((e) => e.id === id));
    fresh = possible;
  }
  const event = fresh[Math.floor(rng() * fresh.length)];
  survivalState.roadEventsSeen.push(event.id);
  return event;
}
