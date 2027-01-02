// interactions.js — obsługa wyzwalaczy [E], wejść/wyjść z budynków, przeszukiwania mebli,
// obiektów zewnętrznych/POI, zbierania opału, rąbania drzew oraz kart mikro-eventów.
// Wydzielone z index.html w Etapie 3 porządkowania fundamentów.

import { getSearchScene } from './searchScenes.js';
import { WOOD_TRIPS, canGoFarForWood, countWoodTrip, finishWoodTrip, getGoerObstacle, pickWoodEvent } from './woodTrip.js';
import { NIGHT_BREAKS, WAKE_WOOD } from './nightWeather.js';
import { SNOW_WALK } from './worldCondition.js';
import { WORLD_CONFIG, updateCamera } from './world.js';
import { getActiveEntryTrigger } from './buildings.js';
import {
  hashLocationSeed,
  mulberry32,
  enterInterior,
  exitInterior,
  switchInteriorFloor,
  markGapDone,
  nextBlockerRoll,
  openInteriorLink,
  LINK_TAP_PAD,
  getInteriorInteractionTrigger,
  searchInteriorFurniture,
  INTERIOR_TARGET_ANGLE,
  INTERIOR_TRANSITION_SEC
} from './interiors.js';
import {
  RESOURCE_LABELS,
  addResource,
  spendResource,
  rollExteriorSearch,
  applySearchOption,
  getSearchPlace
} from './inventory.js';
import { queueDialogue, recordChronicle } from './dialogue.js';
import { spawnFloatingText, getResourceFloatColor } from './floatingText.js';
import { AXE_STATE, CHOPPING, SHORE_WATER, chopWoodByFather, getBoilObstacle, takeShoreWater, useMedsOnFamily } from './familyNeeds.js';
import { getStopEventChance } from './roadStop.js';
import { GENERATOR, GENERATOR_FAULTS, canFuelGenerator, fixGenerator, formatParts, fuelGenerator, getPowerHours, isGeneratorBroken } from './generator.js';
import { rollRoadEvent } from './roadEvents.js';
import { DRAWER_KINDS } from './homeFurniture.js';
import { getCarcassInReach, isBowPlace } from './hunting.js';
import { getDropInReach } from './drops.js';
import { FALL, LEAVE_CARD, STEP_CARD, BAD_LEG, doesStepBreak, fallOnStep, getLaidUp, isStepRotten, leaveWithBadLeg, markStep } from './badLeg.js';
import { TRIPS, canGoFar, finishTrip, getTripObstacle, getTripRole, pickTripEvent } from './expedition.js';
import { findBook } from './together.js';
import { PAPER_RANGE } from './clippings.js';
import { GUITAR_RANGE, takeGuitar } from './guitar.js';
import { addStrain } from './bodyLuck.js';
import { searchForMaterial, tearClothes } from './missions.js';
import { CAR_CRAWL, JAMMED_SHED, createJammedGap, isShedJammed } from './childCrawl.js';
import { BLOCKERS, GAP_RULES, GAP_TEXT, createGap, getBlockerOptions, getClearing, hasRubblePassage, isCrowbarBent, isShedHalf, isShedLocked, resolveBlocker, resolveGap, wearCrowbar } from './verticalAccess.js';

const BOW_SPOTS = {
  car: 'Na tylnej kanapie, pod kocem, leży stary łuk.',
  truck: 'W kabinie, za siedzeniem kierowcy, leży stary łuk.',
  shed: 'Na belce pod dachem wisi stary łuk.'
};

/** Z ilu px sięga się do drzewa; po ilu sekundach bez drzewa znika przycisk siekiery, a po ilu Ojciec ją chowa. */
const CHOP_REACH = 24;
const AXE_LINGER_SEC = 1.5;
const AXE_STOW_SEC = 6;

/**
 * Tworzy kontroler interakcji świata i wnętrz (wyzwalacze [E], przejścia, loot, mikro-eventy).
 *
 * @param {object} ctx — referencje stanu, świata i HUD przekazane z głównej pętli gry
 */
export function createInteractionController(ctx) {
  const {
    playSound,
    shootDeer,
    collectDeer,
    collectDrop,
    getPaperHere,
    getGuitarHere,
    playGuitarScene,
  openPaper,
  getDropSpace,
    family,
    familyByRole,
    TREES,
    EXTERIOR_SEARCHABLES,
    choppedTreeKeys,
    inventory,
    survivalState,
    survivalRng,
    locationState,
    dialogueState,
    floatingTextState,
    exteriorSearchState,
    entryState,
    prologFlags,
    getChunkManager,
    getLastCam,
    getInput,
    getActiveWorldBuildings,
    getActiveWorldProps,
    getGameHours,
    getHoursToRain,
    resolveActivePos,
    resolveWorldPos,
    placeFamilyAt,
    getTreeKey,
    clearNavPath,
    maybeTriggerFirstResourceProlog,
    passTime,
    getShorePoint,
    getFloodAtShelter,
    isDownpour,
    hail,
    isSnowy,
    isWet,
    playCrawl,
    areScenesOn,
    tutorial,
    hud
  } = ctx;

  const microEventBackdropEl = document.getElementById('micro-event-backdrop');
  const microEventTitleEl = document.getElementById('micro-event-title');
  const microEventTextEl = document.getElementById('micro-event-text');
  const microEventOptionsEl = document.getElementById('micro-event-options');

  function closeMicroEventCard() {
    exteriorSearchState.activeEvent = null;
    if (microEventBackdropEl) microEventBackdropEl.classList.add('hidden');
    if (microEventOptionsEl) microEventOptionsEl.innerHTML = '';
  }

  function chooseMicroEventOption(index) {
    const active = exteriorSearchState.activeEvent;
    if (!active || !active.event || !Array.isArray(active.event.options)) return;
    const option = active.event.options[index];
    if (!option || option.disabled) return;
    if (option.onChoose) {
      closeMicroEventCard();
      option.onChoose();
      return;
    }
    const bentNote = option.usesCrowbar ? useCrowbar() : '';
    const applied = applySearchOption(option, active.budget, active.resource, familyByRole);
    addResource(inventory, applied.resource, applied.amount);
    hud.syncClockAndStatusHud();
    const sourceProp = active.prop;
    closeMicroEventCard();
    const scene = sourceProp && areScenesOn() && getSearchScene(getSearchPlace(sourceProp), option.role);
    // Znalezisko jest już w plecaku, więc zamknięcie gry w trakcie scenki niczego nie zabiera
    if (scene) playCrawl(scene, sourceProp, () => announceSearch(option, applied, sourceProp, bentNote));
    else announceSearch(option, applied, sourceProp, bentNote);
  }

  function announceSearch(option, applied, sourceProp, bentNote) {
    if (sourceProp) {
      spawnFloatingText(floatingTextState, {
        x: sourceProp.x,
        y: sourceProp.y - 10,
        text: `+${applied.amount} ${RESOURCE_LABELS[applied.resource] || applied.resource}`,
        color: getResourceFloatColor(applied.resource),
        space: 'exterior'
      });
    }
    const details = [`${applied.flavor}.`];
    if (applied.penalty.warmth < 0) details.push('Dziecko zmarzło.');
    if (applied.penalty.note) details.push(applied.penalty.note);
    say(`${details.join(' ')}${bentNote}`);
    recordChronicle(dialogueState, {
      kind: 'event',
      speakerRole: 'father',
      text: `${option.label}: +${applied.amount} ${RESOURCE_LABELS[applied.resource] || applied.resource}.`
    });
    maybeTriggerFirstResourceProlog();
  }

  function openMicroEventCard(searchRes, prop = null) {
    exteriorSearchState.activeEvent = { ...searchRes, prop };
    if (microEventBackdropEl) microEventBackdropEl.classList.toggle('is-shelter', Boolean(searchRes.shelter));
    clearNavPath();
    const input = getInput ? getInput() : null;
    if (input) input.clearMoveTarget();
    if (!microEventBackdropEl || !microEventTitleEl || !microEventTextEl || !microEventOptionsEl) return;
    microEventTitleEl.textContent = searchRes.event.title;
    microEventTextEl.textContent = searchRes.event.text;
    microEventOptionsEl.innerHTML = '';
    searchRes.event.options.forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'w-full text-left px-2 py-1.5 text-[11px] leading-snug text-[#e2d5b5] bg-[#1d1a14] hover:bg-[#2a251c] active:bg-[#332d22] border border-[#c4b284]/35 rounded-sm cursor-pointer';
      btn.textContent = `[${idx + 1}] ${opt.label}`;
      if (opt.disabled) {
        btn.disabled = true;
        btn.style.opacity = '0.45';
      }
      btn.addEventListener('click', () => chooseMicroEventOption(idx));
      microEventOptionsEl.appendChild(btn);
    });
    microEventBackdropEl.classList.remove('hidden');
  }

  /** Karta wyboru z własnymi skutkami; ostatnia opcja zawsze pozwala zrezygnować za darmo. */
  function openChoiceCard(title, text, options) {
    openMicroEventCard({ event: { title, text, options } });
  }

  const isLockedFromStart = (building) => isShedLocked(building, hashLocationSeed(`lock:${building.id}`, WORLD_CONFIG.seed));
  const getOpenedKey = (building) => `${building.id}:open`;

  const getCrawledKey = (building) => `${building.id}:crawl`;
  const isJammed = (building) => building.id === survivalState.crawls.shedId
    || exteriorSearchState.searchedIds.has(getCrawledKey(building))
    || (isShedJammed(building, hashLocationSeed(`jam:${building.id}`, WORLD_CONFIG.seed)) && !isShedKnown(building));
  /** Szopa, do której rodzina już wchodziła, nie zawali się nagle. */
  const isShedKnown = ({ id }) => exteriorSearchState.searchedIds.has(id) || exteriorSearchState.searchedIds.has(`${id}:open`);

  /** Szopa, którą widać w połowie leżącą, albo z zapadniętym dachem. Zależy od miejsca, a po wyważeniu drzwi znika rygiel. */
  function getShedRuin(building) {
    if (isJammed(building)) return 'caved';
    if (!isLockedFromStart(building) || !isHalf(building)) return null;
    return exteriorSearchState.searchedIds.has(getOpenedKey(building)) ? 'halfOpen' : 'half';
  }
  /** Dach, pod który da się wejść od razu. */
  const isOpenShelter = (building) => !isJammed(building) && (!isLockedFromStart(building) || exteriorSearchState.searchedIds.has(getOpenedKey(building)));
  const isHalf = (building) => isShedHalf(hashLocationSeed(`half:${building.id}`, WORLD_CONFIG.seed));

  const LESSON_REACH = 1400;
  /**
   * Po pierwszym aucie najbliższa szopa poza ekranem dostaje zapadnięty dach: tam Matka ostrzega pierwszy raz.
   * Gdy rodzina ją ominie, wybór przechodzi na następną.
   */
  function pickLessonShed() {
    const { crawls } = survivalState;
    if (!crawls.car || (crawls.shedId && exteriorSearchState.searchedIds.has(`${crawls.shedId}:crawl`))) return;
    const { x, y } = family[0];
    const near = [...getChunkManager().cache.values()].flatMap((rec) => rec.buildings ?? [])
      .filter((b) => b.shelterOnly && !b.id.startsWith('ranch_') && !isShedKnown(b))
      .map((b) => ({ id: b.id, dx: Math.abs(b.x - x), dy: Math.abs(b.y - y) }))
      .filter((b) => Math.hypot(b.dx, b.dy) < LESSON_REACH);
    if (near.some((b) => b.id === crawls.shedId)) return;
    const hidden = near.filter((b) => b.dx > WORLD_CONFIG.viewW / 2 + 50 || b.dy > WORLD_CONFIG.viewH / 2 + 50);
    if (hidden.length) crawls.shedId = hidden.reduce((a, b) => (Math.hypot(a.dx, a.dy) <= Math.hypot(b.dx, b.dy) ? a : b)).id;
  }

  /** Każde użycie łomu; zwraca dopisek, gdy właśnie się wygiął. */
  const useCrowbar = () => (wearCrowbar(survivalState.crowbar) ? ' Łom się wygiął.' : '');

  function openJammedShedCard(building) {
    const isFirst = building.id === survivalState.crawls.shedId;
    const gap = createJammedGap(mulberry32(hashLocationSeed(`crawl:${building.id}`, WORLD_CONFIG.seed)), isFirst);
    openChildCard({
      ...gap,
      ...JAMMED_SHED,
      worry: gap.worry && (isFirst ? JAMMED_SHED.worry : GAP_TEXT.worry),
      more: [getClearingOption(building, gap)],
      send: () => playCrawl(isFirst ? 'firstShed' : 'shed', building, () => sendChild(gap, { x: building.x, y: building.y - 16, space: 'exterior' }, () => exteriorSearchState.searchedIds.add(getCrawledKey(building))), resolveGap(gap, survivalState.members.child))
    });
  }

  /** Rodzice odgruzowują wejście: to samo znalezisko, bez ryzyka, za czas i siły. */
  function getClearingOption(building, gap) {
    const { minutes, father, mother, obstacle } = getClearing(survivalState.members, survivalState.crowbar);
    return {
      label: `Rodzice odgruzowują wejście (${minutes / 60} h, ciężka praca dla obojga)${obstacle ? `, ${obstacle}` : ''}`,
      disabled: Boolean(obstacle),
      onChoose: () => {
        // Kto odgruzuje pierwszą szopę, spotka ostrzeżenie Matki przy następnej
        if (building.id === survivalState.crawls.shedId) survivalState.crawls.shedId = null;
        exteriorSearchState.searchedIds.add(getCrawledKey(building));
        const strained = strain('father', father, 0, building.id);
        const strainedToo = strain('mother', mother, 0, building.id);
        passTime(minutes);
        addResource(inventory, gap.resource, gap.amount);
        const loot = `+${gap.amount} ${RESOURCE_LABELS[gap.resource]}`;
        const message = `Wejście odgruzowane. ${loot}.${strained || strainedToo}${useCrowbar()}`;
        spawnFloatingText(floatingTextState, { x: building.x, y: building.y - 16, text: loot, color: getResourceFloatColor(gap.resource), space: 'exterior' });
        say(message);
        recordChronicle(dialogueState, { kind: 'action', speakerRole: 'father', text: message });
        maybeTriggerFirstResourceProlog();
      }
    };
  }

  const getPassageKey = (building) => `${building.id}:passage`;
  const hasPassage = (building) => getShedRuin(building) === 'halfOpen' && !exteriorSearchState.searchedIds.has(getPassageKey(building))
    && hasRubblePassage(hashLocationSeed(`passage:${building.id}`, WORLD_CONFIG.seed));
  /** W wyważonej szopie czasem widać przejście pod leżącą połową. */
  function openPassageCard(building) {
    const gap = createGap(mulberry32(hashLocationSeed(`under:${building.id}`, WORLD_CONFIG.seed)));
    if (gap.resource === 'meds') gap.resource = 'parts';
    openChildCard({
      title: 'Przejście pod gruzem',
      text: GAP_TEXT.passage,
      worry: gap.worry && GAP_TEXT.worry,
      send: () => sendChild(gap, { x: 0, y: 0, space: 'shed' }, () => exteriorSearchState.searchedIds.add(getPassageKey(building)))
    });
  }

  /** Pierwsze przeszukane auto: coś, po co sięgnie tylko Dziecko, bez żadnego ryzyka. */
  function openCarCrawlCard(prop) {
    const { title, text, minutes, fatigue, morale, resource, amount, found } = CAR_CRAWL;
    openChoiceCard(title, text, [
      {
        label: `Dziecko wciska się przez okno (${minutes} min)`,
        onChoose: () => playCrawl('car', prop, () => {
          const { child } = survivalState.members;
          survivalState.crawls.car = true;
          exteriorSearchState.searchedIds.add(prop.id);
          strain('child', fatigue, 0, prop.id);
          child.morale = Math.min(100, child.morale + morale);
          passTime(minutes);
          addResource(inventory, resource, amount);
          const loot = `+${amount} ${RESOURCE_LABELS[resource]}`;
          spawnFloatingText(floatingTextState, { x: prop.x, y: prop.y - 10, text: loot, color: getResourceFloatColor(resource), space: 'exterior' });
          say(`${found} (${loot})`);
          recordChronicle(dialogueState, { kind: 'event', speakerRole: 'child', text: `${found} ${loot}.` });
          maybeTriggerFirstResourceProlog();
        })
      },
      { label: 'Zostawiamy to', onChoose: () => {} }
    ]);
  }

  function openLockedShedCard(trigger) {
    const { building } = trigger;
    openChoiceCard(BLOCKERS.shed.title, isHalf(building) ? BLOCKERS.shed.halfText : BLOCKERS.shed.text, [
      ...getBlockerOptions('shed', { isBent: isCrowbarBent(survivalState.crowbar) }).map((option) => ({
        label: option.label,
        onChoose: () => {
          const res = resolveBlocker('shed', option, survivalRng);
          exteriorSearchState.searchedIds.add(getOpenedKey(building));
          const strained = strain(option.role, res.fatigue, 0, building.id);
          passTime(res.minutes);
          const message = `${res.message}${strained}${useCrowbar()}`;
          say(message);
          recordChronicle(dialogueState, { kind: 'action', speakerRole: option.role, text: `${building.name}: ${message}` });
          startEntryTransition(trigger);
        }
      })),
      { label: 'Zostawiamy to', onChoose: () => {} }
    ]);
  }

  /** Menu szopy zamiast wnętrza. Czas płynie dalej, więc można tu też przeczekać pogodę. */
  function openShelterMenu() {
    const shed = entryState.targetBuilding;
    const flooded = getFloodAtShelter();
    const options = [
      { label: 'Schronienie', onChoose: () => hud.toggleCampPanel() },
      { label: 'Wychodzimy', onChoose: () => startEntryTransition({ action: 'exit' }) }
    ];
    if (hasPassage(shed)) options.unshift({ label: 'Przejście pod gruzem', onChoose: () => openPassageCard(shed) });
    if (!exteriorSearchState.searchedIds.has(shed.id)) {
      const prop = { id: shed.id, kind: 'shed', label: shed.name, x: shed.x, y: shed.y, isIntact: isLockedFromStart(shed) };
      options.unshift({ label: 'Przeszukujemy', onChoose: () => startEntryTransition({ action: 'ext_search', prop }) });
    }
    openMicroEventCard({ shelter: true, event: { title: shed.name, text: flooded ? 'Woda stoi w środku po kostki. Nie da się tu spać ani gotować.' : isHalf(shed) && getShedRuin(shed) ? 'Pół szopy stoi i to wystarczy. Można przeczekać pogodę.' : 'Cztery ściany i dach. Można przeczekać pogodę.', options } });
  }

  /** Rzeka albo staw: bezpieczna woda za czas i opał albo szybka z ryzykiem choroby. */
  function openShoreCard(spot) {
    const { boil, raw } = SHORE_WATER;
    const obstacle = getBoilObstacle(inventory, isDownpour());
    const extra = spot.ice ? SNOW_WALK.iceHoleMinutes : 0;
    let text = 'Wygląda na czystą. Matka i tak wolałaby ją przegotować.';
    if (spot.flood) text = 'Mętna, niesie ziemię i liście. Matka wolałaby ją przegotować.';
    if (spot.ice) text = 'Woda jest pod lodem. Ojciec musi najpierw wyrąbać przerębel.';
    openChoiceCard(spot.ice ? 'Przerębel' : 'Woda z brzegu', text, [
      {
        label: `Przegotuj i nabierz: +${boil.water} Woda (${boil.minutes + extra} min, -${boil.wood} Opał)${obstacle ? `, ${obstacle}` : ''}`,
        disabled: Boolean(obstacle),
        onChoose: () => takeWater(spot, true)
      },
      { label: `Napij się i nabierz od razu: +${raw.water} Woda (${raw.minutes + extra} min, ktoś może zachorować)`, onChoose: () => takeWater(spot, false) },
      { label: 'Idziemy dalej', onChoose: () => {} }
    ]);
  }

  /** Załamanie pogody w środku ciepłej nocy: rodzina się budzi i decyduje, czy rozpalić. */
  function openNightBreak({ type, canBurn, finish }) {
    const { title, text } = NIGHT_BREAKS[type];
    hud.closeCampPanel();
    recordChronicle(dialogueState, { kind: 'event', speakerRole: 'father', text: `${title}.` });
    openChoiceCard(title, text, [
      { label: `Ojciec rozpala ogień (-${WAKE_WOOD} Opał)`, disabled: !canBurn, onChoose: () => finish('night') },
      { label: 'Kładą się bliżej siebie i czekają do rana', onChoose: () => finish('cold') }
    ]);
  }

  /** Po postoju w drodze czasem coś się dzieje; karta zastępuje otwarty panel rodziny. */
  function openRoadEvent(hours) {
    const eventCtx = { inventory, survivalState, hoursToRain: getHoursToRain(), isSnowy: isSnowy(), isWet: isWet(), hour: getGameHours() % 24 };
    const event = rollRoadEvent(eventCtx, survivalRng, getStopEventChance(hours));
    if (event) openEventCard(event);
  }

  /** Karta zdarzenia z danych (`roadEvents.js`, `forestHazards.js`); `run` bez wyniku zamyka ją bez drugiej karty. */
  function openEventCard(event) {
    const eventCtx = { inventory, survivalState, hoursToRain: getHoursToRain() };
    hud.closeCampPanel();
    openChoiceCard(event.title, event.text, event.options(eventCtx).map((option) => ({
      label: option.label,
      disabled: option.disabled,
      onChoose: () => {
        const result = option.run(eventCtx, survivalRng);
        if (!result) return;
        const { message, minutes } = result;
        if (minutes > 0) passTime(minutes);
        recordChronicle(dialogueState, { kind: 'event', speakerRole: 'mother', text: `${event.title}: ${message}` });
        // Skutek na karcie, bo dłuższe zdanie nie mieści się w dymku na telefonie
        openChoiceCard(event.title, message, [{ label: 'Idziemy dalej', onChoose: () => {} }]);
      }
    })));
  }

  function getNearestGenerator(px, py) {
    return getActiveWorldProps(px - WORLD_CONFIG.viewW / 2, py - WORLD_CONFIG.viewH / 2)
      .find((p) => p.kind === 'generator' && Math.hypot(px - p.x, py - p.y) <= GENERATOR.reach) || null;
  }

  /** @param {boolean} [isFresh] tuż po naprawie: od razu przychodzi pora na bak */
  function openGeneratorCard(generator, isFresh = false) {
    const noFuel = inventory.fuel >= 1 ? '' : ' W plecaku nie ma Paliwa.';
    const leave = { label: 'Zostawiamy to', onChoose: () => {} };
    if (isGeneratorBroken(survivalState, generator)) {
      const { fault } = generator;
      const { title, text, minutes } = GENERATOR_FAULTS[fault];
      const missing = inventory.parts < fault ? ` Części w plecaku: ${inventory.parts}.` : '';
      openChoiceCard(title, `${text} Zaraz po naprawie można go zatankować, a jedno Paliwo da prąd w domu obok na całą noc.${missing}${noFuel}`, [
        {
          label: `Ojciec naprawia (${minutes} min, -${formatParts(fault)})`,
          disabled: inventory.parts < fault,
          onChoose: () => {
            const res = fixGenerator(survivalState, inventory, generator);
            if (res.ok) passTime(minutes);
            reportGenerator(res);
            openGeneratorCard(generator, res.ok);
          }
        },
        leave
      ]);
      return;
    }
    const left = getPowerHours(survivalState, generator.id, getGameHours());
    openChoiceCard(
      left > 0 ? 'Agregat pracuje' : isFresh ? 'Agregat naprawiony' : 'Agregat',
      `${left > 0 ? `Prądu starczy jeszcze na około ${Math.max(1, Math.round(left))} h.` : isFresh ? 'Silnik jest już sprawny, teraz trzeba zatankować.' : 'Silnik jest sprawny, ale bak jest pusty.'} Jedno Paliwo to ${GENERATOR.hoursPerFuel} h prądu: światło w całym domu, ładowanie latarki, gotowanie i nocleg bez Opału. Na krótki postój szkoda paliwa, na całą noc warto.${noFuel}`,
      [
        {
          label: `${left > 0 ? 'Dolej' : 'Zatankuj i odpal'}: +${GENERATOR.hoursPerFuel} h prądu (-1 Paliwo)`,
          disabled: !canFuelGenerator(survivalState, inventory, generator, getGameHours()),
          onChoose: () => reportGenerator(fuelGenerator(survivalState, inventory, generator, getGameHours()))
        },
        leave
      ]
    );
  }

  function reportGenerator(res) {
    say(res.message);
    if (res.ok) recordChronicle(dialogueState, { kind: 'action', speakerRole: 'father', text: res.message });
  }

  function takeWater(spot, boil) {
    const res = takeShoreWater(survivalState, inventory, { boil, isDownpour: isDownpour() }, survivalRng);
    if (!res.ok) return;
    if (spot.ice) strain('father', SNOW_WALK.iceHoleFatigue);
    passTime(res.minutes + (spot.ice ? SNOW_WALK.iceHoleMinutes : 0));
    say(res.message);
    spawnFloatingText(floatingTextState, {
      x: spot.x,
      y: spot.y - 10,
      text: `+${res.gained} ${RESOURCE_LABELS.water}`,
      color: getResourceFloatColor('water'),
      space: 'exterior'
    });
    recordChronicle(dialogueState, { kind: 'resource', speakerRole: 'mother', text: res.message });
    maybeTriggerFirstResourceProlog();
  }

  /** Męczy i wychładza kogoś pracą; zwraca dopisek do komunikatu, gdy widać to po tej osobie. */
  function strain(role, fatigue, warmth = 0, key = '') {
    const m = survivalState.members[role];
    const note = addStrain(m, role, fatigue, key);
    m.warmth = Math.max(0, m.warmth + warmth);
    return note && ` ${note}`;
  }

  const getTearRng = (key) => mulberry32(hashLocationSeed(`tear:${key}`, WORLD_CONFIG.seed));
  /** Wynik przeszukiwania i zbierania: pokazuje się na chwilę i sam znika. */
  const say = (message, note = '') => hud.showSearchToast(message, note, true);

  /** Dziecko mogło coś na sobie podrzeć (js/missions.js). `key` to miejsce, więc wynik nie zależy od wczytania gry. */
  function checkClothes(how, key) {
    const text = tearClothes(survivalState.missions, survivalState.members, how, getGameHours(), getTearRng(key));
    if (text) queueDialogue(dialogueState, text);
  }

  function openBlockerCard(link) {
    const blocker = BLOCKERS[link.to];
    const { axe } = survivalState;
    const options = getBlockerOptions(link.to, { axeUsable: axe.state !== AXE_STATE.BROKEN, parts: inventory.parts, isBent: isCrowbarBent(survivalState.crowbar) });
    openChoiceCard(blocker.title, blocker.text, [
      ...options.map((option) => ({ label: option.label, onChoose: () => tryBlocker(link, option) })),
      { label: 'Zostawiamy to', onChoose: () => {} }
    ]);
  }

  function tryBlocker(link, option) {
    const res = resolveBlocker(link.to, option, nextBlockerRoll(locationState, link));
    if (option.parts) spendResource(inventory, 'parts', option.parts);
    if (res.dullAxe && survivalState.axe.state === AXE_STATE.SHARP) survivalState.axe.state = AXE_STATE.DULL;
    const strained = strain(option.role, res.fatigue, 0, `${locationState.locationId}:${link.to}`);
    passTime(res.minutes);
    if (res.ok) openInteriorLink(locationState, link);
    locationState.activeInterior.switchFade = 1;
    const message = `${res.message}${strained}${option.axe ? '' : useCrowbar()}${res.dullAxe ? ' Siekiera się stępiła.' : ''}`;
    say(message);
    recordChronicle(dialogueState, { kind: 'action', speakerRole: option.role, text: message });
    entryState.activeTrigger = null;
    hud.syncEntryPrompt();
  }

  function openGapCard(gap) {
    openChildCard({
      title: GAP_TEXT.title,
      text: GAP_TEXT.text,
      worry: gap.worry && GAP_TEXT.worry,
      send() {
        locationState.activeInterior.switchFade = 1;
        sendChild(gap, { x: gap.x + gap.w / 2, y: gap.y - 6, space: 'interior' }, () => markGapDone(locationState, gap));
      }
    });
  }

  /** @param {{ title: string, text: string, worry: string | false, send: () => void, more?: object[] }} place `worry`: ostrzeżenie Matki */
  function openChildCard({ title, text, worry, send, more = [] }) {
    const refuse = { label: 'Nie, szkoda ryzyka', onChoose: () => {} };
    openChoiceCard(title, text, [
      {
        label: `Dziecko spróbuje (${GAP_RULES.minutes} min)`,
        onChoose: () => {
          if (!worry) return send();
          // Przeczucie Matki: drugie, osobne potwierdzenie
          openChoiceCard(GAP_TEXT.worryTitle, worry, [refuse, { label: 'Mimo to wysyłamy Dziecko', onChoose: send }]);
        }
      },
      ...more,
      refuse
    ]);
  }

  /** Skutki wejścia: `float` to miejsce napisu o znalezisku, `markDone` zapamiętuje, że Dziecko tu było. */
  function sendChild(gap, float, markDone) {
    const { child } = survivalState.members;
    const outcome = resolveGap(gap, child);
    markDone();
    entryState.activeTrigger = null;
    hud.syncEntryPrompt();
    if (outcome === 'death') {
      hud.showSearchToast(GAP_TEXT.death);
      child.health = 0; // dalej prowadzi „Zły sen”
      return;
    }
    strain('child', GAP_RULES.fatigue, GAP_RULES.warmth);
    passTime(GAP_RULES.minutes);
    checkClothes(outcome, `${locationState.locationId}:${Math.round(float.x)},${Math.round(float.y)}`);
    addResource(inventory, gap.resource, gap.amount);
    const found = `+${gap.amount} ${RESOURCE_LABELS[gap.resource]}`;
    spawnFloatingText(floatingTextState, { ...float, text: found, color: getResourceFloatColor(gap.resource) });
    recordChronicle(dialogueState, { kind: 'event', speakerRole: 'child', text: `${GAP_TEXT[outcome]} ${found}.` });
    maybeTriggerFirstResourceProlog();
    if (outcome === 'safe') {
      child.morale = Math.min(100, child.morale + GAP_RULES.findMorale);
      say(`${GAP_TEXT.safe} ${found}`);
      return;
    }
    child.health = Math.max(1, child.health + GAP_RULES.scratchHealth);
    child.morale = Math.max(0, child.morale + GAP_RULES.scratchMorale);
    if (inventory.meds < 1) {
      say(`${GAP_TEXT.scratch} ${found}. Nie mamy leków.`);
      return;
    }
    openChoiceCard('Zadrapania', `${GAP_TEXT.scratch} ${found}.`, [
      {
        label: 'Opatrzeć od razu (1 Leki)',
        onChoose: () => {
          const res = useMedsOnFamily(survivalState, inventory, 'child', survivalRng);
          say(res.ok ? 'Zadrapania opatrzone.' : res.message);
        }
      },
      { label: 'Samo się zagoi', onChoose: () => {} }
    ]);
  }

  function getNearestExteriorSearchable(px, py) {
    let bestProp = null;
    let bestDist = Infinity;
    for (const prop of EXTERIOR_SEARCHABLES) {
      if (exteriorSearchState.searchedIds.has(prop.id)) continue;
      const d = Math.hypot(px - prop.x, py - prop.y);
      if (d <= prop.radius && d < bestDist) {
        bestDist = d;
        bestProp = prop;
      }
    }
    const chunkManager = getChunkManager ? getChunkManager() : null;
    const poiProps = chunkManager ? chunkManager.getVisibleProps(px - WORLD_CONFIG.viewW / 2, py - WORLD_CONFIG.viewH / 2) : [];
    for (let i = 0; i < poiProps.length; i++) {
      const p = poiProps[i];
      if (!p || exteriorSearchState.searchedIds.has(p.id)) continue;
      const d = Math.hypot(px - p.x, py - p.y);
      if (p.searchableWood === true) {
        if (d <= 24 && d < bestDist) {
          bestDist = d;
          bestProp = p;
        }
      } else if (p.searchKind) {
        if (d <= 26 && d < bestDist) {
          bestDist = d;
          bestProp = { id: p.id, kind: p.searchKind, place: getSearchPlace(p), label: p.label || 'Obiekt', x: p.x, y: p.y };
        }
      }
    }
    return bestProp;
  }

  // Siekiera: „porąb” pojawia się dopiero, gdy Ojciec ma ją w ręku. Z dala od drzew chowa ją sam.
  let isAxeHeld = false;
  let isTreeNear = false;
  let noTreeSec = Infinity;

  function switchAxe() {
    if (isAxeHeld) isAxeHeld = false;
    else if (noTreeSec > AXE_LINGER_SEC) return;
    else if (survivalState.axe.state === AXE_STATE.BROKEN) {
      const text = 'Siekiera jest zniszczona. Bez Części jej nie naprawię.';
      say(text);
      queueDialogue(dialogueState, { speakerRole: 'father', text });
      tutorial.ask('axe');
    } else isAxeHeld = true;
  }

  function getNearestChoppableTree(px, py) {
    const chunkManager = getChunkManager ? getChunkManager() : null;
    const { x: lastCamX, y: lastCamY } = getLastCam();
    const extraTrees = chunkManager ? chunkManager.getVisibleTrees(lastCamX, lastCamY) : [];
    let bestTree = null;
    let bestKey = '';
    let bestDist = CHOP_REACH;
    const scan = (list) => {
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (!t) continue;
        const d = Math.hypot(px - t.x, py - t.y);
        if (d < bestDist) {
          const key = getTreeKey(t);
          if (choppedTreeKeys.has(key)) continue;
          bestDist = d;
          bestTree = t;
          bestKey = key;
        }
      }
    };
    scan(TREES);
    if (extraTrees && extraTrees.length) scan(extraTrees);
    return bestTree ? { tree: bestTree, treeKey: bestKey } : null;
  }

  /** Łuk to jeden przedmiot fabularny; jego miejsce wyznacza `isBowPlace`, a potem przychodzi lekcja (js/huntLesson.js). */
  function findBow({ x, y, label }) {
    survivalState.hunting.hasBow = true;
    spawnFloatingText(floatingTextState, { x, y: y - 22, text: 'Łuk', color: getResourceFloatColor('wood'), space: 'exterior' });
    recordChronicle(dialogueState, { kind: 'resource', speakerRole: 'father', text: `Znaleziono łuk (${label}).` });
    queueDialogue(dialogueState, { speakerRole: 'father', text: 'Stary łuk. Cięciwa jeszcze trzyma.', isBrief: true });
  }

  /** Schody są te same w obie strony. */
  function getStepKey(link) {
    const from = locationState.activeInterior.currentFloor;
    return `${locationState.activeInterior.locationId}:${Math.min(from, link.to)}:${Math.max(from, link.to)}`;
  }

  function goToFloor(link) {
    const interior = locationState.activeInterior;
    markStep(survivalState.leg, getStepKey(link));
    const spot = switchInteriorFloor(interior, link.to);
    if (!spot) return;
    interior.switchFade = 1;
    placeFamilyAt(spot.x, spot.y, 'down', resolveActivePos, [[-6, 4], [6, 4]]);
    entryState.activeTrigger = null;
    hud.syncEntryPrompt();
  }

  /** Zgniły stopień (js/badLeg.js): podeprzeć, zaryzykować albo zostawić. */
  function openStepCard(link) {
    const { brace } = BAD_LEG;
    const step = (role) => {
      if (!doesStepBreak(role, survivalRng)) {
        goToFloor(link);
        say(STEP_CARD.held);
        return;
      }
      markStep(survivalState.leg, getStepKey(link));
      hurtLeg(role);
    };
    openChoiceCard(STEP_CARD.title, STEP_CARD.text, [
      {
        label: `Podeprzyj stopień (-${brace.parts} Część, ${brace.minutes} min)${inventory.parts < brace.parts ? ', brak Części' : ''}`,
        disabled: inventory.parts < brace.parts,
        onChoose: () => {
          spendResource(inventory, 'parts', brace.parts);
          passTime(brace.minutes);
          goToFloor(link);
          say(STEP_CARD.braced);
        }
      },
      { label: 'Ojciec sprawdza stopień nogą (może pęknąć)', onChoose: () => step('father') },
      { label: 'Matka idzie pierwsza, jest lżejsza (może pęknąć)', onChoose: () => step('mother') },
      { label: 'Zostawiamy to', onChoose: () => {} }
    ]);
  }

  function hurtLeg(role) {
    fallOnStep(survivalState, role, getGameHours(), survivalRng);
    passTime(BAD_LEG.fallMinutes);
    const { text, lines } = FALL[role];
    recordChronicle(dialogueState, { kind: 'event', speakerRole: role, text });
    openChoiceCard('Skręcona noga', text, [{
      label: 'Zostajemy tutaj',
      onChoose: () => lines.forEach(([speakerRole, line]) => queueDialogue(dialogueState, { speakerRole, text: line }))
    }]);
  }

  /** Samotna wyprawa: dokąd, co po drodze, potem scena w domu i powrót (js/expedition.js). */
  function openTripCard() {
    const role = getTripRole(survivalState.members);
    if (!role || getTripObstacle(survivalState, { gameHours: getGameHours(), isDownpour: isDownpour() })) return;
    hud.closeCampPanel();
    hud.showSearchToast('');
    const isFarOpen = canGoFar(getGameHours());
    openChoiceCard('Wyprawa po zapasy', role === 'mother' ? 'Matka wysypuje plecak na podłogę i zakłada go pusty. Ojciec zostaje z Dzieckiem.' : 'Ojciec wysypuje plecak na podłogę i zakłada go pusty. Matka zostaje z Dzieckiem.', [
      { label: `Po okolicy (${TRIPS.near.hours} h)`, onChoose: () => startTrip(role, 'near') },
      { label: `Daleko, po więcej (${TRIPS.far.hours} h)${isFarOpen ? '' : ', nie zdąży przed zmrokiem'}`, disabled: !isFarOpen, onChoose: () => startTrip(role, 'far') },
      { label: 'Jeszcze nie', onChoose: () => {} }
    ]);
  }

  function startTrip(role, distance) {
    const { leg } = survivalState;
    leg.tripDay = Math.floor(getGameHours() / 24);
    const event = pickTripEvent(survivalRng, leg.lastEvent);
    leg.lastEvent = event.id;
    openChoiceCard(event.title, event.text, event.options.map((option) => ({
      label: option.label,
      onChoose: () => hud.passTrip(TRIPS[distance].hours, role, () => {
        const { message, loot, isHurt } = finishTrip(survivalState, inventory, { role, distance, option, returnHour: getGameHours() % 24 }, survivalRng);
        const list = Object.entries(loot).map(([key, n]) => `+${n} ${RESOURCE_LABELS[key]}`).join(', ');
        recordChronicle(dialogueState, { kind: 'resource', speakerRole: role, text: `${message} ${list}` });
        openChoiceCard('Powrót', `${message} ${list}.`, [{
          label: 'Dobrze, że już w domu',
          onChoose: () => queueDialogue(dialogueState, { speakerRole: 'child', text: isHurt ? 'Krew ci leci. Mam czystą szmatkę.' : 'Od razu było słychać, że to ty.' })
        }]);
      })
    })));
  }

  /** Po Opał: kto, jak daleko, czasem zdarzenie, potem scena w domu i powrót (js/woodTrip.js). */
  function openWoodTripCard() {
    if (hud.getWoodTripObstacle() !== '') return;
    hud.closeCampPanel();
    hud.showSearchToast('');
    const goer = (role, label) => {
      const obstacle = getGoerObstacle(survivalState, role);
      return { label: obstacle ? `${label} (${obstacle})` : label, disabled: Boolean(obstacle), onChoose: () => openWoodDistanceCard(role) };
    };
    openChoiceCard('Po opał', 'Ktoś musi wyjść po drewno, a ktoś zostać z Dzieckiem. Ojciec weźmie więcej na plecy. Matka uważniej patrzy pod nogi.', [
      goer('father', 'Idzie Ojciec'),
      goer('mother', 'Idzie Matka'),
      { label: 'Jeszcze nie', onChoose: () => {} }
    ]);
  }

  function openWoodDistanceCard(role) {
    const isFarOpen = canGoFarForWood(getGameHours());
    const text = role === 'father' ? 'Ojciec zarzuca pusty plecak i bierze sznurek.' : 'Matka zarzuca pusty plecak i bierze sznurek.';
    openChoiceCard('Dokąd?', text, [
      { label: `Blisko, po kilka szczap (${WOOD_TRIPS.near.hours} h)`, onChoose: () => startWoodTrip(role, 'near') },
      { label: `Dalej, po grubsze drewno (${WOOD_TRIPS.far.hours} h)${isFarOpen ? '' : ', zastałaby noc'}`, disabled: !isFarOpen, onChoose: () => startWoodTrip(role, 'far') },
      { label: 'Jednak zostajemy', onChoose: () => {} }
    ]);
  }

  function startWoodTrip(role, distance) {
    const { woodTrips } = survivalState;
    countWoodTrip(woodTrips, getGameHours());
    const event = pickWoodEvent(woodTrips, survivalRng);
    const go = (option) => hud.passTrip(WOOD_TRIPS[distance].hours, role, () => {
      const { message, loot, isHurt } = finishWoodTrip(survivalState, inventory, { role, distance, option, returnHour: getGameHours() % 24, isSnowy: isSnowy() }, survivalRng);
      const list = Object.entries(loot).map(([key, n]) => `+${n} ${RESOURCE_LABELS[key]}`).join(', ');
      recordChronicle(dialogueState, { kind: 'resource', speakerRole: role, text: `${message} ${list}` });
      openChoiceCard('Powrót', `${message} ${list}.`, [{
        label: 'Będzie czym palić',
        onChoose: () => queueDialogue(dialogueState, { speakerRole: 'child', text: isHurt ? 'Pokaż. Bardzo boli?' : 'Mogę dołożyć pierwszy patyk?' })
      }]);
    }, true);
    if (!event) go();
    else openChoiceCard(event.title, event.text, event.options.map((option) => ({ label: option.label, onChoose: () => go(option) })));
  }

  /** Wyjście z chorą nogą: ostrzeżenie, nie zakaz. */
  function openLeaveCard(trigger, role) {
    openChoiceCard(LEAVE_CARD.title, LEAVE_CARD[role], [
      { label: 'Zostajemy', onChoose: () => {} },
      {
        label: 'Wychodzimy mimo to',
        onChoose: () => {
          leaveWithBadLeg(survivalState);
          startEntryTransition({ ...trigger, isSure: true });
        }
      }
    ]);
  }

  function startEntryTransition(trigger) {
    if (!trigger || hud.isMenuOpen() || entryState.transition !== 'idle' || exteriorSearchState.activeEvent) return;
    clearNavPath();
    const input = getInput ? getInput() : null;
    if (input) input.clearMoveTarget();
    if (['search', 'ext_search'].includes(trigger.action)) tutorial.finish('search');

    if (trigger.action === 'search' && trigger.furniture) {
      const result = searchInteriorFurniture(locationState, trigger.furniture.id, inventory);
      if (result) {
        const item = result.item;
        const loot = result.loot;
        if (DRAWER_KINDS.has(item.kind)) playSound('drawer');
        const spot = `${locationState.activeInterior.locationId}:${item.id}`;
        const find = searchForMaterial(survivalState.missions, survivalState.members, {
          kind: item.kind,
          spot,
          rng: getTearRng(spot),
          gameHours: getGameHours(),
          hasSlept: survivalState.meals.wokeAt !== null
        });
        const isOnlyCloth = find?.cloth && (!loot || loot.empty);
        const isBook = findBook(survivalState.together, item, getTearRng(`book:${spot}`)());
        const text = isOnlyCloth ? `${item.label}: ${find.cloth}.` : find?.cloth ? `${result.message} Jest też ${find.cloth}.` : result.message;
        say(isBook ? `${text} Jest też książka, cała i sucha.` : text, find?.note);
        if (find) queueDialogue(dialogueState, { speakerRole: find.speakerRole, text: find.text });
        else if (isBook) queueDialogue(dialogueState, { speakerRole: 'child', text: 'Książka! Poczytacie mi, jak będziemy pod dachem?' });
        const resKey = (!loot || loot.empty) ? 'empty' : loot.resource;
        const lootLabel = (!loot || loot.empty)
          ? (find?.cloth ? 'Znalezisko' : 'Pusto')
          : `+${loot.amount} ${RESOURCE_LABELS[loot.resource] || loot.resource}`;
        spawnFloatingText(floatingTextState, {
          x: item.x + item.w / 2,
          y: item.y - 2,
          text: lootLabel,
          color: getResourceFloatColor(resKey),
          space: 'interior'
        });
        if (loot && !loot.empty) {
          recordChronicle(dialogueState, { kind: 'resource', speakerRole: 'father', text: `Znaleziono ${lootLabel} (${item.label || 'schowek'}).` });
          maybeTriggerFirstResourceProlog();
        }
      }
      entryState.activeTrigger = locationState.mode === 'interior'
        ? getInteriorInteractionTrigger(locationState.activeInterior, family[0].x, family[0].y)
        : null;
      hud.syncEntryPrompt();
      return;
    }

    if (trigger.action === 'collect_deer') {
      entryState.activeTrigger = null;
      hud.syncEntryPrompt();
      collectDeer(trigger.carcass);
      return;
    }

    if (trigger.action === 'crouch') {
      hail.crouch();
      return;
    }

    if (trigger.action === 'guitar') {
      entryState.activeTrigger = null;
      hud.syncEntryPrompt();
      takeGuitar(survivalState.together);
      playGuitarScene(trigger.guitar, () => say('Macie gitarę. Można na niej zagrać na postoju pod dachem.'));
      return;
    }

    if (trigger.action === 'paper') {
      entryState.activeTrigger = null;
      hud.syncEntryPrompt();
      openPaper(trigger.paper);
      return;
    }

    if (trigger.action === 'collect_drop') {
      entryState.activeTrigger = null;
      hud.syncEntryPrompt();
      collectDrop(trigger.pile);
      return;
    }

    if (trigger.action === 'collect_wood' && trigger.prop) {
      const prop = trigger.prop;
      exteriorSearchState.searchedIds.add(prop.id);
      addResource(inventory, 'wood', 2);
      spawnFloatingText(floatingTextState, {
        x: prop.x,
        y: prop.y - 10,
        text: '+2 Opał',
        color: getResourceFloatColor('wood'),
        space: 'exterior'
      });
      say('Dwie ciężkie szczapy. Plecak od razu ciągnie w dół (+2 Opał).');
      recordChronicle(dialogueState, {
        kind: 'resource',
        speakerRole: 'father',
        text: `Zebrano +2 Opał (${prop.label || 'Sterta drewna'}).`
      });
      maybeTriggerFirstResourceProlog();
      entryState.activeTrigger = null;
      hud.syncEntryPrompt();
      return;
    }

    if (trigger.action === 'chop_tree' && trigger.tree) {
      const res = chopWoodByFather(survivalState, inventory, survivalRng);
      if (res.ok) {
        const woodGained = res.gained ?? 1;
        choppedTreeKeys.add(trigger.treeKey);
        passTime(CHOPPING.minutes);
        spawnFloatingText(floatingTextState, {
          x: trigger.tree.x,
          y: trigger.tree.y - 10,
          text: `+${woodGained} Opał`,
          color: getResourceFloatColor('wood'),
          space: 'exterior'
        });
        say(res.message);
        recordChronicle(dialogueState, {
          kind: 'action',
          speakerRole: 'father',
          text: res.message
        });
        maybeTriggerFirstResourceProlog();
        if (survivalState.axe.state === AXE_STATE.BROKEN) isAxeHeld = false;
        entryState.activeTrigger = null;
      } else {
        say(res.message);
        queueDialogue(dialogueState, {
          speakerRole: 'father',
          text: res.message,
        });
      }
      hud.syncEntryPrompt();
      return;
    }

    if (trigger.action === 'ext_search' && trigger.prop) {
      const prop = trigger.prop;
      const isBow = !survivalState.hunting.hasBow && isBowPlace(prop);
      const place = getSearchPlace(prop);
      if (place === 'car' && !survivalState.crawls.car && !isBow) {
        openCarCrawlCard(prop);
        return;
      }
      exteriorSearchState.searchedIds.add(prop.id);
      const res = rollExteriorSearch(prop.kind, prop.id, hashLocationSeed('ext:' + prop.id, WORLD_CONFIG.seed), exteriorSearchState, prop.isIntact, place);
      exteriorSearchState.dryStreak = res.nextDryStreak;
      exteriorSearchState.lastWasEvent = res.nextLastWasEvent;
      entryState.activeTrigger = null;
      if (isBow) findBow(prop);
      else checkClothes('search', prop.id);
      if (res.outcome === 'empty' && isBow) say(BOW_SPOTS[place]);
      else if (res.outcome === 'empty') {
        say(res.flavor);
        spawnFloatingText(floatingTextState, {
          x: prop.x,
          y: prop.y - 10,
          text: 'Pusto',
          color: getResourceFloatColor('empty'),
          space: 'exterior'
        });
      } else if (res.outcome === 'quick') {
        addResource(inventory, res.resource, res.amount);
        say(res.flavor);
        const lootLabel = `+${res.amount} ${RESOURCE_LABELS[res.resource] || res.resource}`;
        spawnFloatingText(floatingTextState, {
          x: prop.x,
          y: prop.y - 10,
          text: lootLabel,
          color: getResourceFloatColor(res.resource),
          space: 'exterior'
        });
        recordChronicle(dialogueState, { kind: 'resource', speakerRole: 'father', text: `Znaleziono ${lootLabel} (${prop.label}).` });
        maybeTriggerFirstResourceProlog();
      } else if (res.outcome === 'event' && res.event) {
        openMicroEventCard(res, prop);
      }
      hud.syncEntryPrompt();
      return;
    }

    if (trigger.action === 'shore') {
      openShoreCard(trigger.spot);
      return;
    }

    if (trigger.action === 'generator') {
      openGeneratorCard(trigger.generator);
      return;
    }

    if (trigger.action === 'gap' && trigger.gap) {
      openGapCard(trigger.gap);
      return;
    }

    if (trigger.action === 'floor' && trigger.link) {
      const { link } = trigger;
      if (link.to === -1 && getFloodAtShelter()) {
        say('Piwnica stoi pod wodą. Trzeba poczekać, aż opadnie.');
        return;
      }
      if (link.blocked) {
        openBlockerCard(link);
        return;
      }
      const hour = getGameHours() % 24;
      const key = getStepKey(link);
      const roll = mulberry32(hashLocationSeed(`step:${key}`, WORLD_CONFIG.seed))();
      if (isStepRotten(survivalState.leg, survivalState.members, { key, roll, gameHours: getGameHours(), hasSlept: survivalState.meals.wokeAt !== null, isDark: hour < 6 || hour >= 18 })) {
        openStepCard(link);
        return;
      }
      goToFloor(link);
      return;
    }

    if (trigger.action === 'enter' && trigger.building) {
      const house = trigger.building;
      if (isJammed(house)) {
        openJammedShedCard(house);
        return;
      }
      if (isLockedFromStart(house) && !exteriorSearchState.searchedIds.has(getOpenedKey(house))) {
        openLockedShedCard(trigger);
        return;
      }
      const baseCam = updateCamera(family[0], WORLD_CONFIG);
      entryState.baseCamCenterX = baseCam.camX + WORLD_CONFIG.viewW / 2;
      entryState.baseCamCenterY = baseCam.camY + WORLD_CONFIG.viewH / 2;
      entryState.targetBuilding = house;
      entryState.transition = 'entering';
      if (!getShedRuin(house)) playSound('door'); // zawalona szopa nie ma drzwi
      const interior = enterInterior(locationState, house.id, family[0].x, family[0].y, INTERIOR_TARGET_ANGLE, house);
      if (!interior.shelterOnly) placeFamilyAt(interior.spawn.x, interior.spawn.y, 'up', resolveActivePos, [[-7, 5], [7, 5]]);
    } else if (trigger.action === 'exit') {
      const laidUp = getLaidUp(survivalState.members);
      if (laidUp && !trigger.isSure) {
        openLeaveCard(trigger, laidUp);
        return;
      }
      if (locationState.returnPos) {
        const retCam = updateCamera(locationState.returnPos, WORLD_CONFIG);
        entryState.baseCamCenterX = retCam.camX + WORLD_CONFIG.viewW / 2;
        entryState.baseCamCenterY = retCam.camY + WORLD_CONFIG.viewH / 2;
      }
      entryState.transition = 'exiting';
      if (entryState.targetBuilding && !getShedRuin(entryState.targetBuilding)) playSound('door');
    }
    entryState.activeTrigger = null;
    hud.syncEntryPrompt();
  }

  function updateEntryState(dt) {
    isTreeNear = false;
    updateTrigger(dt);
    noTreeSec = isTreeNear ? 0 : noTreeSec + dt;
    if (noTreeSec > AXE_STOW_SEC) isAxeHeld = false;
    hud.syncAxeButton(noTreeSec < AXE_LINGER_SEC, isAxeHeld);
  }

  function getDropTrigger() {
    const pile = getDropInReach(survivalState.drops, getGameHours(), getDropSpace(), family[0].x, family[0].y);
    return pile && { action: 'collect_drop', pile, label: '[E] Podnieś' };
  }

  function updateTrigger(dt) {
    if (entryState.transition === 'entering') {
      entryState.interiorBlend = Math.min(1, entryState.interiorBlend + dt / INTERIOR_TRANSITION_SEC);
      if (entryState.interiorBlend >= 1) {
        entryState.transition = 'idle';
        if (!prologFlags.firstHouse && !locationState.activeInterior.shelterOnly) {
          prologFlags.firstHouse = true;
          queueDialogue(dialogueState, {
            speakerRole: 'child',
            text: 'Wszystko pootwierane… Może ktoś coś pominął.',
          });
        }
      }
      return;
    }
    if (entryState.transition === 'exiting') {
      entryState.interiorBlend = Math.max(0, entryState.interiorBlend - dt / INTERIOR_TRANSITION_SEC);
      if (entryState.interiorBlend <= 0) {
        const returnPos = exitInterior(locationState);
        if (returnPos) placeFamilyAt(returnPos.x, returnPos.y, 'down', resolveWorldPos, [[-6, 4], [6, 4]]);
        entryState.transition = 'idle';
        entryState.targetBuilding = null;
      }
      return;
    }
    if (locationState.mode === 'interior') {
      const interior = locationState.activeInterior;
      if (interior.shelterOnly) {
        entryState.activeTrigger = null;
        if (!exteriorSearchState.activeEvent) openShelterMenu();
        return;
      }
      if (interior.switchFade > 0) interior.switchFade = Math.max(0, interior.switchFade - dt / 0.35);
      const inside = getInteriorInteractionTrigger(interior, family[0].x, family[0].y);
      const paper = getPaperHere();
      const isPaperNear = paper && Math.hypot(paper.x - family[0].x, paper.y - family[0].y) <= PAPER_RANGE;
      // Nieprzeczytana gazeta pod nogami wygrywa z meblem obok, przeczytana już nie
      const isPaperFirst = isPaperNear && (!inside || (!paper.isRead && inside.action === 'search'));
      const guitar = getGuitarHere();
      const isGuitarNear = guitar && Math.hypot(guitar.x - family[0].x, guitar.y - family[0].y) <= GUITAR_RANGE;
      if (isGuitarNear && (!inside || inside.action === 'search')) entryState.activeTrigger = { action: 'guitar', guitar, label: '[E] Weźcie gitarę' };
      else entryState.activeTrigger = isPaperFirst ? { action: 'paper', paper, label: '[E] Przeczytaj gazetę' } : inside ?? getDropTrigger();
    } else {
      if ((lessonSec += dt) > 1) {
        lessonSec = 0;
        pickLessonShed();
      }
      const extTrigger = getActiveEntryTrigger(
        getActiveWorldBuildings(family[0].x - WORLD_CONFIG.viewW / 2, family[0].y - WORLD_CONFIG.viewH / 2),
        family[0].x,
        family[0].y
      );
      const isJam = Boolean(extTrigger) && isJammed(extTrigger.building);
      if (isJam && exteriorSearchState.searchedIds.has(getCrawledKey(extTrigger.building))) {
        entryState.activeTrigger = null; // Dziecko już tu było, a drzwi nikt nie otworzy
      } else if (extTrigger) {
        entryState.activeTrigger = { ...extTrigger, action: 'enter', isJammed: isJam };
      } else if (exteriorSearchState.activeEvent === null) {
        const carcass = getCarcassInReach(survivalState.hunting, getGameHours(), family[0].x, family[0].y);
        const generator = getNearestGenerator(family[0].x, family[0].y);
        const prop = generator ? null : getNearestExteriorSearchable(family[0].x, family[0].y);
        if (carcass) entryState.activeTrigger = { action: 'collect_deer', carcass, label: '[E] Zbierz sarnę' };
        else if (generator) {
          entryState.activeTrigger = { action: 'generator', generator, label: '[E] Sprawdź agregat' };
        } else if (prop) {
          entryState.activeTrigger = prop.searchableWood
            ? { action: 'collect_wood', prop, label: '[E] Przeszukaj: ' + (prop.label || 'Sterta drewna') }
            : { action: 'ext_search', prop, label: '[E] Przeszukaj: ' + (prop.label || 'Obiekt') };
        } else if (getDropTrigger()) {
          entryState.activeTrigger = getDropTrigger();
        } else {
          // Przy brzegu woda jest ważniejsza niż drzewo: tych nad rzeką rośnie mnóstwo
          const spot = getShorePoint(family[0].x, family[0].y);
          const nearTree = spot ? null : getNearestChoppableTree(family[0].x, family[0].y);
          isTreeNear = nearTree !== null;
          if (spot) entryState.activeTrigger = { action: 'shore', spot, label: '[E] Nabierz wody' };
          else entryState.activeTrigger = nearTree && isAxeHeld
            ? { action: 'chop_tree', tree: nearTree.tree, treeKey: nearTree.treeKey, label: '[E] Porąb drzewo (Ojciec)' }
            : null;
        }
      } else {
        entryState.activeTrigger = null;
      }
    }
    // W gradzie nikt nie grzebie po drodze: zostaje dach albo skulenie się
    if (hail.isActive() && entryState.activeTrigger?.action !== 'enter') {
      entryState.activeTrigger = hail.isCrouched() ? null : { action: 'crouch', label: '[E] Skulcie się' };
    }
    hud.syncEntryPrompt();
  }

  function getTriggerCenter(trigger) {
    if (!trigger) return null;
    if ((trigger.action === 'ext_search' || trigger.action === 'collect_wood') && trigger.prop) {
      return { x: trigger.prop.x, y: trigger.prop.y, r: 22 };
    }
    if (trigger.action === 'chop_tree' && trigger.tree) {
      return { x: trigger.tree.x, y: trigger.tree.y, r: 16 };
    }
    if (trigger.action === 'collect_deer') return { x: trigger.carcass.x, y: trigger.carcass.y - 1, r: 16 };
    if (trigger.action === 'shore') return { ...trigger.spot, r: 16 };
    if (trigger.action === 'guitar') return { x: trigger.guitar.x, y: trigger.guitar.y - 8, r: 18 };
    if (trigger.action === 'paper') return { x: trigger.paper.x, y: trigger.paper.y, r: 16 };
    if (trigger.action === 'collect_drop') return { x: trigger.pile.x, y: trigger.pile.y - 2, r: 16 };
    if (trigger.action === 'generator') return { x: trigger.generator.x, y: trigger.generator.y, r: 20 };
    if (trigger.action === 'enter' && trigger.building) {
      const b = trigger.building;
      const dx = Number.isFinite(trigger.doorX) ? trigger.doorX : b.x;
      const dy = Number.isFinite(trigger.doorY) ? trigger.doorY : b.y;
      return { x: dx, y: dy, r: 26 };
    }
    return null;
  }

  /** Połowa boku kwadratu, który oznacza obiekt gotowy do użycia. */
  let lessonSec = 1;
  const getMarkerHalf = (center) => Math.max(8, Math.min(18, Math.round(center.r * 0.62)));

  /** @param {boolean} isStrict tylko sam obiekt albo jego kwadrat, bez zapasu na niedokładny palec i bez przejść */
  function hitTestActiveTrigger(x, y, isStrict = false) {
    if (hud.isMenuOpen() || entryState.transition !== 'idle' || exteriorSearchState.activeEvent) return false;
    const trigger = entryState.activeTrigger;
    if (!trigger || (isStrict && (trigger.action === 'floor' || trigger.action === 'exit'))) return false;

    const isInside = (o, pad) => x >= o.x - pad && x <= o.x + o.w + pad && y >= o.y - pad && y <= o.y + o.h + pad;
    if (trigger.action === 'search' && trigger.furniture) return isInside(trigger.furniture, isStrict ? 0 : 8);
    if (trigger.action === 'gap') return isInside({ x: trigger.gap.x, y: trigger.gap.y - 10, w: trigger.gap.w, h: 12 }, isStrict ? 0 : 8);
    if (trigger.action === 'floor' && trigger.link) return isInside(trigger.link, LINK_TAP_PAD);
    if (trigger.action === 'exit' && locationState.activeInterior && locationState.activeInterior.exitZone) {
      return isInside(locationState.activeInterior.exitZone, 12);
    }
    const center = getTriggerCenter(trigger);
    if (!center) return false;
    if (!isStrict) return Math.hypot(x - center.x, y - center.y) <= center.r;
    const half = getMarkerHalf(center);
    return Math.abs(x - center.x) <= half && Math.abs(y - center.y) <= half;
  }

  function renderActiveTriggerHighlight(ctx, timeSec = 0) {
    if (!ctx || hud.isMenuOpen() || entryState.transition !== 'idle' || exteriorSearchState.activeEvent) return;
    if (locationState.mode !== 'exterior') return;
    const trigger = entryState.activeTrigger;
    const center = getTriggerCenter(trigger);
    if (!center) return;

    const pulse = 0.55 + 0.30 * Math.sin(timeSec * 5.2);
    const half = getMarkerHalf(center);
    const cx = Math.round(center.x);
    const cy = Math.round(center.y);
    const arm = 4;

    ctx.save();
    ctx.strokeStyle = `rgba(232, 212, 162, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 1;
    // 4 subtelne pikselowe narożniki podświetlenia obiektu gotowego do kliknięcia
    ctx.beginPath();
    // góra-lewo
    ctx.moveTo(cx - half, cy - half + arm);
    ctx.lineTo(cx - half, cy - half);
    ctx.lineTo(cx - half + arm, cy - half);
    // góra-prawo
    ctx.moveTo(cx + half - arm, cy - half);
    ctx.lineTo(cx + half, cy - half);
    ctx.lineTo(cx + half, cy - half + arm);
    // dół-lewo
    ctx.moveTo(cx - half, cy + half - arm);
    ctx.lineTo(cx - half, cy + half);
    ctx.lineTo(cx - half + arm, cy + half);
    // dół-prawo
    ctx.moveTo(cx + half - arm, cy + half);
    ctx.lineTo(cx + half, cy + half);
    ctx.lineTo(cx + half, cy + half - arm);
    ctx.stroke();
    ctx.restore();
  }

  /** Dotyk działa od razu: przeglądarka nie wysyła `click` drugiego palca, gdy pierwszy trzyma joystick. */
  function onPress(button, act) {
    button.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      // `click` tego samego dotknięcia trafiłby w opcję karty, która właśnie otworzyła się pod palcem
      const listeners = new AbortController();
      const options = { capture: true, signal: listeners.signal };
      window.addEventListener('click', (click) => {
        if (!click.isTrusted) return;
        click.stopPropagation();
        button.blur();
        listeners.abort();
      }, options);
      setTimeout(() => window.addEventListener('pointerdown', () => listeners.abort(), options));
      act();
    });
    button.addEventListener('click', () => {
      button.blur();
      act();
    });
  }

  // Przyciski wyzwalania akcji [E] / mobile Akcja
  if (hud.els.entryPromptBtn) {
    onPress(hud.els.entryPromptBtn, () => startEntryTransition(entryState.activeTrigger));
  }
  if (hud.els.mobileActionBtn) {
    onPress(hud.els.mobileActionBtn, () => startEntryTransition(entryState.activeTrigger));
  }

  onPress(hud.els.padActionBtn, () => {
    if (entryState.activeTrigger) startEntryTransition(entryState.activeTrigger);
    else shootDeer();
  });

  return {
    openNightBreak,
    openRoadEvent,
    openTripCard,
    openWoodTripCard,
    hurtLeg,
    openEventCard,
    closeMicroEventCard,
    openMicroEventCard,
    chooseMicroEventOption,
    startEntryTransition,
    updateEntryState,
    switchAxe,
    hitTestActiveTrigger,
    renderActiveTriggerHighlight,
    getShedRuin,
    isOpenShelter
  };
}
