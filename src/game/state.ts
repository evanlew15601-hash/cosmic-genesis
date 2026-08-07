// Game state — real-time travel, docking, encounters, objective, planet scanning
// Crew, modules, game over. Anti-softlock: distress beacon when adrift.

import { useState, useCallback, useRef, useEffect } from 'react';
import { generateGalaxy, StarSystem, Faction } from './galaxy';
import { ShipPhysics, createShipPhysics, tickShipPhysics, setCourse, cancelCourse, dockAtStar, undock, calcFuelCost, DOCK_THRESHOLD_EXPORT } from './travel';
import { Encounter, checkForEncounter, resolveEncounter } from './encounters';
import { Planet, generatePlanets, getMineralValue, MineralType } from './planets';
import { CrewMember, ShipModule, getModuleCatalog, getCrewHireCost, getAvailableCrewName, getModuleEffect, getCrewBonus } from './crew';
import { CargoItem, BASE_CARGO_CAPACITY, addToCargo, removeFromCargo, getCargoUsed, getSellPrice } from './cargo';
import { Job, generateJobsForStation, getManifestUsed, getJobsToDeliver } from './jobs';
import { MeleeState, MeleeResult, MeleeInput, createMeleeState, tickMelee } from './melee';
import { ConversationState, getConversationTree, startConversationState } from './conversation';
import { QuestState, createInitialQuestState, recordEcho, recordShard, deriveStage, rollShard } from './quest';
import { getInitialUnlockedCodexIds, codexIdForFactionId } from './codex';
import { BEAT_IDS, echoBeatId, getBeat, openingBeatIds, shardBeatId } from './narrative';
import {
  Aperture, TenderServiceId, TENDER_CHART_COST, TENDER_CHART_STARS, TENDER_FUEL_RATE,
  TENDER_HULL_RATE, enterableAperture, generateApertures,
} from './quasispace';
import { WarState, createWarState, resolveWarTurn } from './war';
import { SeededRandom } from '../engine/random';

// Return a new Set with the given ids added. Used inline in reducers so the
// codex expands as the player discovers the setting.
function unlockCodex(prev: ReadonlySet<string>, ...ids: (string | null | undefined)[]): Set<string> {
  const next = new Set(prev);
  let changed = false;
  for (const id of ids) {
    if (id && !next.has(id)) { next.add(id); changed = true; }
  }
  return changed ? next : prev as Set<string>;
}

// Append narrative beat ids to the performance queue, skipping duplicates so a
// beat is never performed twice in one voyage.
function queueBeats(prev: readonly string[], seen: ReadonlySet<string>, ...ids: (string | null | undefined)[]): string[] {
  const out = [...prev];
  for (const id of ids) {
    if (id && !seen.has(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

export type GamePhase = 'title' | 'galaxy' | 'docked' | 'encounter' | 'melee' | 'quasispace' | 'game_over' | 'epilogue';

/** World-time spent crossing the Quiet Side. Isotope is free; the clock is not. */
export const QUASI_TRANSIT_TICKS = 1200;

export interface PlayerShip {
  fuel: number;
  maxFuel: number;
  hull: number;
  maxHull: number;
  credits: number;
  cargo: CargoItem[];
  cargoCapacity: number;
  starsExplored: number;
  crew: CrewMember[];
  modules: ShipModule[];
  activeJobIds: string[];
}

export interface GameObjective {
  type: 'signal_source';
  targetStarId: string;
  starsNeeded: number;
  revealed: boolean;
  completed: boolean;
}

export interface GameState {
  phase: GamePhase;
  seed: number;
  stars: StarSystem[];
  factions: Faction[];
  player: PlayerShip;
  ship: ShipPhysics;
  nearestStarId: string | null;
  selectedStarId: string | null;
  encounter: Encounter | null;
  objective: GameObjective;
  tick: number;
  lastEncounterTick: number;
  log: string[];
  keysDown: Set<string>;
  distressBeaconCooldown: boolean;
  beaconTickSent: number;
  nearbyDebris: boolean;
  planetData: Record<string, Planet[]>;
  showPlanetScanner: boolean;
  jobs: Job[];
  jobBoardsBuilt: Record<string, number>; // starId -> tick last refreshed
  recentDeliveries: {
    starId: string;
    tick: number;
    items: { jobId: string; cargoType: string; cargoQty: number; reward: number; factionName: string }[];
    totalCredits: number;
  } | null;
  melee: MeleeState | null;
  conversation: ConversationState | null;
  quest: QuestState;
  showQuestLog: boolean;
  codexUnlocked: Set<string>;
  showCodex: boolean;
  // Story beats waiting to be performed by TransmissionOverlay, and every beat
  // already performed this voyage.
  narrativeQueue: string[];
  narrativeSeen: Set<string>;
  // Quasispace: the aperture network and which one we dropped through.
  apertures: Aperture[];
  activeApertureId: string | null;
  // The Reach timeline — factions move whether or not the player is watching.
  war: WarState;
}

const DEFAULT_SEED = 42;
const BEACON_RESPONSE_TICKS = 360;

function createObjective(stars: StarSystem[], rng: SeededRandom): GameObjective {
  const farStars = stars.filter(s => Math.hypot(s.x - 500, s.y - 500) > 200);
  const target = rng.pick(farStars.length > 0 ? farStars : stars);
  return { type: 'signal_source', targetStarId: target.id, starsNeeded: 8, revealed: false, completed: false };
}

function createInitialState(seed: number): GameState {
  const { stars, factions } = generateGalaxy(seed);
  const rng = new SeededRandom(seed + 999);
  const startStar = stars.find(s => s.explored) || stars[0];

  return {
    phase: 'title',
    seed,
    stars,
    factions,
    player: {
      fuel: 50,
      maxFuel: 100,
      hull: 100,
      maxHull: 100,
      credits: 200,
      cargo: [],
      cargoCapacity: BASE_CARGO_CAPACITY,
      starsExplored: stars.filter(s => s.explored).length,
      crew: [{ role: 'pilot', name: 'Kira Voss', skill: 0.5 }],
      modules: [],
      activeJobIds: [],
    },
    ship: createShipPhysics(startStar.x, startStar.y),
    nearestStarId: startStar.id,
    selectedStarId: null,
    encounter: null,
    objective: createObjective(stars, rng),
    tick: 0,
    lastEncounterTick: -999,
    log: [
      'A faint tone bleeds through the hyperspace carrier. It has been there',
      'as long as anyone remembers — but tonight it seems to answer you back.',
      'Codex opened. Press [K] to review. Press [J] for the quest log.',
    ],
    keysDown: new Set(),
    distressBeaconCooldown: false,
    beaconTickSent: -9999,
    nearbyDebris: false,
    planetData: {},
    showPlanetScanner: false,
    jobs: [],
    jobBoardsBuilt: {},
    recentDeliveries: null,
    melee: null,
    conversation: null,
    quest: createInitialQuestState(),
    showQuestLog: false,
    codexUnlocked: new Set(getInitialUnlockedCodexIds()),
    showCodex: false,
    narrativeQueue: [],
    narrativeSeen: new Set<string>(),
    apertures: generateApertures(stars, seed),
    activeApertureId: null,
    war: createWarState(),
  };
}

export function useGameState() {
  const [state, setState] = useState<GameState>(() => createInitialState(DEFAULT_SEED));
  const rngRef = useRef(new SeededRandom(DEFAULT_SEED + 7777));
  const keysRef = useRef(new Set<string>());
  const animRef = useRef(0);
  const lastTimeRef = useRef(0);

  const setPhase = useCallback((phase: GamePhase) => {
    setState(prev => ({ ...prev, phase }));
  }, []);

  const selectStar = useCallback((starId: string | null) => {
    setState(prev => ({ ...prev, selectedStarId: starId }));
  }, []);

  const plotCourse = useCallback((starId: string) => {
    setState(prev => {
      const target = prev.stars.find(s => s.id === starId);
      if (!target) return prev;
      const fuelCost = calcFuelCost(prev.ship.x, prev.ship.y, target.x, target.y);
      if (prev.player.fuel < fuelCost) {
        return { ...prev, log: [...prev.log.slice(-20), `⚠ Insufficient fuel for ${target.name}. Need ${fuelCost}, have ${Math.round(prev.player.fuel)}.`] };
      }
      const newShip = setCourse(prev.ship.dockedAtStarId ? undock(prev.ship) : prev.ship, target.x, target.y);
      return { ...prev, phase: 'galaxy', ship: newShip, selectedStarId: starId, log: [...prev.log.slice(-20), `Course set: ${target.name}. Fuel cost: ${fuelCost}.`] };
    });
  }, []);

  const cancelAutopilot = useCallback(() => {
    setState(prev => ({ ...prev, ship: cancelCourse(prev.ship), log: [...prev.log.slice(-20), 'Autopilot disengaged.'] }));
  }, []);

  // Shared docking transition: medic heal, refresh job board, auto-deliver active jobs
  const applyDocking = useCallback((prev: GameState, starId: string): GameState => {
    const star = prev.stars.find(s => s.id === starId);
    if (!star) return prev;

    const medicBonus = getCrewBonus(prev.player.crew, 'medic');
    const healAmount = Math.round(medicBonus * 10);
    const modEffects = getModuleEffect(prev.player.modules);
    const effectiveMaxHull = prev.player.maxHull + (modEffects.hullBonus ?? 0);
    let newHull = Math.min(effectiveMaxHull, prev.player.hull + healAmount);

    // Refresh this station's job board if stale (>3 minutes old) or never built
    let jobs = prev.jobs.filter(j => j.expiresTick > prev.tick || j.status === 'active');
    let boards = prev.jobBoardsBuilt;
    const lastBuilt = boards[starId] ?? -Infinity;
    if (star.factionId && prev.tick - lastBuilt > 60 * 60 * 3) {
      jobs = jobs.filter(j => j.originStarId !== starId || j.status === 'active');
      const fresh = generateJobsForStation(star, prev.factions, prev.stars, rngRef.current, prev.tick);
      jobs = [...jobs, ...fresh];
      boards = { ...boards, [starId]: prev.tick };
    }

    // Auto-deliver active jobs whose destination is this star
    let credits = prev.player.credits;
    let activeJobIds = prev.player.activeJobIds;
    let factions = prev.factions;
    const deliveryLogs: string[] = [];
    const deliveryItems: { jobId: string; cargoType: string; cargoQty: number; reward: number; factionName: string }[] = [];
    let deliveredCredits = 0;
    const deliveries = getJobsToDeliver(jobs, starId);
    for (const job of deliveries) {
      credits += job.reward;
      deliveredCredits += job.reward;
      activeJobIds = activeJobIds.filter(id => id !== job.id);
      const factionName = prev.factions.find(f => f.id === job.factionId)?.name ?? 'Client';
      factions = factions.map(f => f.id === job.factionId
        ? { ...f, disposition: Math.min(100, f.disposition + job.dispositionReward) }
        : f);
      deliveryLogs.push(`◆ Delivered ${job.cargoQty} ${job.cargoType} for ${factionName}. +${job.reward} CR.`);
      deliveryItems.push({ jobId: job.id, cargoType: job.cargoType, cargoQty: job.cargoQty, reward: job.reward, factionName });
      jobs = jobs.map(j => j.id === job.id ? { ...j, status: 'completed' as const } : j);
    }
    // Drop completed jobs from the pool
    jobs = jobs.filter(j => j.status !== 'completed');

    const healLog = healAmount > 0 ? ` Medic restores +${healAmount} hull.` : '';
    const recentDeliveries = deliveryItems.length > 0
      ? { starId, tick: prev.tick, items: deliveryItems, totalCredits: deliveredCredits }
      : null;

    // Quest hook: docking at the signal source.
    // If prereqs met -> transition to a boss melee (The Warden of the Signal).
    // If not, log exactly what's missing so the player always knows the next step.
    let quest = prev.quest;
    const confrontLog: string[] = [];
    let bossHandoff: { enemyName: string } | null = null;
    if (starId === prev.objective.targetStarId && prev.objective.revealed && quest.stage !== 'done') {
      const echoesShort = Math.max(0, quest.echoesRequired - quest.echoFactionIds.length);
      const shardsShort = Math.max(0, quest.shardsRequired - quest.shards);
      if (echoesShort === 0 && shardsShort === 0) {
        bossHandoff = { enemyName: 'Warden of the Signal' };
        confrontLog.push('▶▶ The shards vibrate in your hold. Something ancient stirs at the source.');
      } else {
        const missing: string[] = [];
        if (echoesShort > 0) missing.push(`${echoesShort} more echo${echoesShort > 1 ? 'es' : ''}`);
        if (shardsShort > 0) missing.push(`${shardsShort} more shard${shardsShort > 1 ? 's' : ''}`);
        confrontLog.push(`◇ The source hums, but rebuffs you. Still needed: ${missing.join(' and ')}.`);
      }
    } else {
      // Re-derive stage so the displayed objective stays current.
      const derived = deriveStage(quest, {
        signalRevealed: prev.objective.revealed,
        signalConfronted: quest.stage === 'done',
      });
      if (derived !== quest.stage) quest = { ...quest, stage: derived };
    }

    if (bossHandoff) {
      // Skip docking; go straight to the finale melee.
      const modEffects = getModuleEffect(prev.player.modules);
      const effectiveMaxHull = prev.player.maxHull + (modEffects.hullBonus ?? 0);
      const melee = createMeleeState(prev.player.hull, effectiveMaxHull, null, bossHandoff.enemyName, { boss: true });
      return {
        ...prev,
        phase: 'melee' as GamePhase,
        ship: prev.ship.dockedAtStarId ? undock(prev.ship) : prev.ship,
        melee,
        factions,
        jobs,
        jobBoardsBuilt: boards,
        recentDeliveries: null,
        quest,
        codexUnlocked: unlockCodex(prev.codexUnlocked, 'arc_warden', 'arc_signal_source'),
        narrativeQueue: queueBeats(prev.narrativeQueue, prev.narrativeSeen, BEAT_IDS.wardenApproach),
        player: { ...prev.player, credits, activeJobIds },
        log: [...prev.log.slice(-20), ...confrontLog, `⚔ FINALE: ${bossHandoff.enemyName} engages.`],
      };
    }

    // Unlock the faction codex entry when the player first docks with a faction star.
    const dockedFactionCodex = star.factionId ? codexIdForFactionId(star.factionId) : null;

    return {
      ...prev,
      phase: 'docked' as GamePhase,
      ship: dockAtStar(prev.ship, starId),
      player: { ...prev.player, hull: newHull, credits, activeJobIds },
      factions,
      jobs,
      jobBoardsBuilt: boards,
      recentDeliveries,
      quest,
      codexUnlocked: unlockCodex(prev.codexUnlocked, dockedFactionCodex),
      log: [...prev.log.slice(-20), `Docked at ${star.name}.${healLog}`, ...deliveryLogs, ...confrontLog],
    };
  }, []);

  const dockAtNearestStar = useCallback(() => {
    setState(prev => {
      if (!prev.nearestStarId) return prev;
      const star = prev.stars.find(s => s.id === prev.nearestStarId);
      if (!star) return prev;
      const dist = Math.hypot(star.x - prev.ship.x, star.y - prev.ship.y);
      if (dist > DOCK_THRESHOLD_EXPORT) return { ...prev, log: [...prev.log.slice(-20), 'Too far to dock.'] };
      return applyDocking(prev, star.id);
    });
  }, [applyDocking]);

  const refuelAtStar = useCallback(() => {
    setState(prev => {
      const modEffects = getModuleEffect(prev.player.modules);
      const effectiveMaxFuel = prev.player.maxFuel + (modEffects.fuelBonus ?? 0);
      const fuelNeeded = effectiveMaxFuel - prev.player.fuel;
      if (fuelNeeded <= 0) return prev;
      const costPerUnit = 2;
      const affordable = Math.floor(prev.player.credits / costPerUnit);
      const amount = Math.min(fuelNeeded, affordable);
      if (amount <= 0) return { ...prev, log: [...prev.log.slice(-20), 'Insufficient credits.'] };
      const cost = amount * costPerUnit;
      return {
        ...prev,
        player: { ...prev.player, fuel: prev.player.fuel + amount, credits: prev.player.credits - cost },
        log: [...prev.log.slice(-20), `Refueled +${amount}. Cost: ${cost} CR.`],
      };
    });
  }, []);

  const repairAtStar = useCallback(() => {
    setState(prev => {
      const modEffects = getModuleEffect(prev.player.modules);
      const effectiveMaxHull = prev.player.maxHull + (modEffects.hullBonus ?? 0);
      const hullNeeded = effectiveMaxHull - prev.player.hull;
      if (hullNeeded <= 0) return prev;
      const costPerUnit = 3;
      const affordable = Math.floor(prev.player.credits / costPerUnit);
      const amount = Math.min(hullNeeded, affordable);
      if (amount <= 0) return { ...prev, log: [...prev.log.slice(-20), 'Insufficient credits.'] };
      const cost = amount * costPerUnit;
      return {
        ...prev,
        player: { ...prev.player, hull: prev.player.hull + amount, credits: prev.player.credits - cost },
        log: [...prev.log.slice(-20), `Repaired +${amount} hull. Cost: ${cost} CR.`],
      };
    });
  }, []);

  const undockFromStar = useCallback(() => {
    setState(prev => ({ ...prev, phase: 'galaxy', ship: undock(prev.ship), showPlanetScanner: false, recentDeliveries: null, log: [...prev.log.slice(-20), 'Departing. Engines online.'] }));
  }, []);

  const resolveEncounterChoice = useCallback((choiceIndex: number) => {
    setState(prev => {
      if (!prev.encounter) return prev;
      const gunnerBonus = getCrewBonus(prev.player.crew, 'gunner');
      const outcome = resolveEncounter(prev.encounter, choiceIndex, rngRef.current, prev.player.credits, gunnerBonus);
      const modEffects = getModuleEffect(prev.player.modules);
      const effectiveMaxFuel = prev.player.maxFuel + (modEffects.fuelBonus ?? 0);
      const effectiveMaxHull = prev.player.maxHull + (modEffects.hullBonus ?? 0);
      const newFuel = Math.max(0, Math.min(effectiveMaxFuel, prev.player.fuel + outcome.fuelDelta));
      const newHull = Math.max(0, Math.min(effectiveMaxHull, prev.player.hull + outcome.hullDelta));
      const newCredits = Math.max(0, prev.player.credits + outcome.creditsDelta);
      const newFactions = outcome.factionId
        ? prev.factions.map(f => f.id === outcome.factionId
          ? { ...f, disposition: Math.max(-100, Math.min(100, f.disposition + outcome.dispositionDelta)) }
          : f)
        : prev.factions;

      // Game over check
      if (newHull <= 0) {
        return {
          ...prev,
          phase: 'game_over' as GamePhase,
          encounter: null,
          player: { ...prev.player, fuel: newFuel, hull: 0, credits: newCredits },
          factions: newFactions,
          log: [...prev.log.slice(-20), outcome.text, '💀 Hull breach. All hands lost.'],
        };
      }

      return {
        ...prev,
        phase: 'galaxy' as GamePhase,
        encounter: null,
        player: { ...prev.player, fuel: newFuel, hull: newHull, credits: newCredits },
        factions: newFactions,
        log: [...prev.log.slice(-20), outcome.text],
      };
    });
  }, []);

  const sendDistressBeacon = useCallback(() => {
    setState(prev => {
      if (prev.player.fuel > 0 || prev.distressBeaconCooldown) return prev;
      return { ...prev, distressBeaconCooldown: true, beaconTickSent: prev.tick, log: [...prev.log.slice(-20), '📡 Distress beacon activated. Awaiting response...'] };
    });
  }, []);

  const scavengeDebris = useCallback(() => {
    setState(prev => {
      if (!prev.nearbyDebris) return prev;
      const rng = rngRef.current;
      const sciBonus = getCrewBonus(prev.player.crew, 'scientist');
      const fuelFound = rng.int(3, 12);
      const creditsFound = rng.int(10, 50) + Math.round(sciBonus * 20);
      const hullDmg = rng.next() < 0.25 ? rng.int(3, 10) : 0;
      return {
        ...prev,
        nearbyDebris: false,
        player: {
          ...prev.player,
          fuel: Math.min(prev.player.maxFuel, prev.player.fuel + fuelFound),
          credits: prev.player.credits + creditsFound,
          hull: Math.max(1, prev.player.hull - hullDmg),
        },
        log: [...prev.log.slice(-20), `Salvaged: +${fuelFound} fuel, +${creditsFound} CR.${hullDmg > 0 ? ` Hull scraped: -${hullDmg}.` : ''}`],
      };
    });
  }, []);

  const openPlanetScanner = useCallback(() => {
    setState(prev => {
      if (prev.phase !== 'docked' || !prev.ship.dockedAtStarId) return prev;
      const starId = prev.ship.dockedAtStarId;
      const star = prev.stars.find(s => s.id === starId);
      if (!star) return prev;
      if (!prev.planetData[starId]) {
        const planets = generatePlanets(starId, star.name, star.starClass, star.planets, star.resources, prev.seed + starId.charCodeAt(5));
        return { ...prev, planetData: { ...prev.planetData, [starId]: planets }, showPlanetScanner: true };
      }
      return { ...prev, showPlanetScanner: true };
    });
  }, []);

  const closePlanetScanner = useCallback(() => {
    setState(prev => ({ ...prev, showPlanetScanner: false }));
  }, []);

  const scanPlanet = useCallback((planetId: string) => {
    setState(prev => {
      const starId = prev.ship.dockedAtStarId;
      if (!starId || !prev.planetData[starId]) return prev;
      const planets = prev.planetData[starId].map(p => p.id === planetId ? { ...p, scanned: true } : p);
      return { ...prev, planetData: { ...prev.planetData, [starId]: planets }, log: [...prev.log.slice(-20), `Orbital scan complete: ${planets.find(p => p.id === planetId)?.name}.`] };
    });
  }, []);

  const minePlanet = useCallback((planetId: string, mineralIndex: number) => {
    setState(prev => {
      const starId = prev.ship.dockedAtStarId;
      if (!starId || !prev.planetData[starId]) return prev;
      const planets = prev.planetData[starId];
      const planet = planets.find(p => p.id === planetId);
      if (!planet || !planet.scanned) return prev;
      const deposit = planet.deposits[mineralIndex];
      if (!deposit || deposit.quantity <= deposit.mined) return prev;

      const modEffects = getModuleEffect(prev.player.modules);
      const effectiveCapacity = prev.player.cargoCapacity + (modEffects.cargoBonus ?? 0);
      const manifestUnits = getManifestUsed(prev.jobs.filter(j => prev.player.activeJobIds.includes(j.id)));
      const cargoUsed = getCargoUsed(prev.player.cargo) + manifestUnits;
      if (cargoUsed >= effectiveCapacity) {
        return { ...prev, log: [...prev.log.slice(-20), `⚠ Cargo hold full (${cargoUsed}/${effectiveCapacity}). Sell or deliver first.`] };
      }

      const rng = rngRef.current;
      const yieldMult = modEffects.miningYield ?? 1;
      const sciBonus = getCrewBonus(prev.player.crew, 'scientist');
      const remaining = deposit.quantity - deposit.mined;
      const rolled = Math.ceil(rng.int(1, 3) * yieldMult * (1 + sciBonus * 0.3));
      const mineAmount = Math.min(remaining, rolled);

      const freeSpace = effectiveCapacity - cargoUsed;
      const { cargo: newCargo, added } = addToCargo(prev.player.cargo, deposit.type, Math.min(mineAmount, freeSpace), effectiveCapacity - manifestUnits);
      if (added <= 0) {
        return { ...prev, log: [...prev.log.slice(-20), `⚠ Cargo hold full. Sell or deliver first.`] };
      }

      const tookDamage = rng.next() < deposit.danger;
      const hullDmg = tookDamage ? rng.int(3, 12) : 0;
      const newHull = Math.max(0, prev.player.hull - hullDmg);

      const updatedPlanets = planets.map(p => {
        if (p.id !== planetId) return p;
        return { ...p, deposits: p.deposits.map((d, i) => i === mineralIndex ? { ...d, mined: d.mined + added } : d) };
      });

      const partial = added < mineAmount ? ` (cargo full — only ${added} stowed)` : '';

      // Quest hook: rare deposits can yield Precursor Shards for the main arc.
      let quest = prev.quest;
      let shardLog = '';
      let codexUnlocked = prev.codexUnlocked;
      let narrativeQueue = prev.narrativeQueue;
      if (rollShard(quest, deposit.type, rng)) {
        quest = recordShard(quest, 1);
        narrativeQueue = queueBeats(narrativeQueue, prev.narrativeSeen, shardBeatId(quest.shards));
        shardLog = ` ◈ Precursor Shard recovered! [${quest.shards}/${quest.shardsRequired}]`;
        codexUnlocked = unlockCodex(codexUnlocked, 'precursor_shards', 'long_hush', 'forebears');
        if (quest.shards === quest.shardsRequired) {
          const target = prev.stars.find(s => s.id === prev.objective.targetStarId);
          shardLog += ` ▶ All shards recovered. Travel to ${target?.name ?? 'the signal source'} and dock to confront it.`;
          narrativeQueue = queueBeats(narrativeQueue, prev.narrativeSeen, BEAT_IDS.shardsComplete, BEAT_IDS.confrontReady);
        }
      }

      if (newHull <= 0) {
        return {
          ...prev,
          phase: 'game_over' as GamePhase,
          planetData: { ...prev.planetData, [starId]: updatedPlanets },
          player: { ...prev.player, cargo: newCargo, hull: 0 },
          quest,
          codexUnlocked,
          narrativeQueue,
          showPlanetScanner: false,
          log: [...prev.log.slice(-20), `Mining accident. Hull breach — all hands lost.`],
        };
      }

      return {
        ...prev,
        planetData: { ...prev.planetData, [starId]: updatedPlanets },
        player: { ...prev.player, cargo: newCargo, hull: newHull },
        quest,
        codexUnlocked,
        narrativeQueue,
        log: [...prev.log.slice(-20), `Extracted ${added} ${deposit.type}${partial}.${tookDamage ? ` Hull damage: -${hullDmg}.` : ''}${shardLog}`],
      };
    });
  }, []);

  // Sell a specific quantity of a cargo stack to the docked station.
  // Omitting quantity sells the whole stack.
  const sellCargo = useCallback((mineral: MineralType, quantity?: number) => {
    setState(prev => {
      if (prev.phase !== 'docked' || !prev.ship.dockedAtStarId) return prev;
      const star = prev.stars.find(s => s.id === prev.ship.dockedAtStarId);
      if (!star) return prev;
      const item = prev.player.cargo.find(c => c.type === mineral);
      if (!item || item.quantity <= 0) return prev;
      const qty = Math.max(1, Math.min(item.quantity, Math.floor(quantity ?? item.quantity)));
      const faction = star.factionId ? prev.factions.find(f => f.id === star.factionId) ?? null : null;
      const price = getSellPrice(mineral, faction);
      const total = price * qty;
      const newCargo = removeFromCargo(prev.player.cargo, mineral, qty);
      // Selling a faction's preferred goods nudges disposition slightly when clearing the stack
      const dispBump = qty === item.quantity ? 1 : 0;
      const newFactions = faction && dispBump
        ? prev.factions.map(f => f.id === faction.id ? { ...f, disposition: Math.min(100, f.disposition + dispBump) } : f)
        : prev.factions;
      return {
        ...prev,
        player: { ...prev.player, cargo: newCargo, credits: prev.player.credits + total },
        factions: newFactions,
        log: [...prev.log.slice(-20), `Sold ${qty} ${mineral} @ ${price} CR — total ${total} CR.`],
      };
    });
  }, []);

  const sellAllCargo = useCallback(() => {
    setState(prev => {
      if (prev.phase !== 'docked' || !prev.ship.dockedAtStarId) return prev;
      if (prev.player.cargo.length === 0) return prev;
      const star = prev.stars.find(s => s.id === prev.ship.dockedAtStarId);
      if (!star) return prev;
      const faction = star.factionId ? prev.factions.find(f => f.id === star.factionId) ?? null : null;
      let total = 0;
      for (const item of prev.player.cargo) {
        total += getSellPrice(item.type, faction) * item.quantity;
      }
      const newFactions = faction
        ? prev.factions.map(f => f.id === faction.id ? { ...f, disposition: Math.min(100, f.disposition + 2) } : f)
        : prev.factions;
      return {
        ...prev,
        player: { ...prev.player, cargo: [], credits: prev.player.credits + total },
        factions: newFactions,
        log: [...prev.log.slice(-20), `Cargo sold: +${total} CR.`],
      };
    });
  }, []);

  // Accept a posted job at the docked station. Reserves cargo space via manifest.
  const acceptJob = useCallback((jobId: string) => {
    setState(prev => {
      if (prev.phase !== 'docked' || !prev.ship.dockedAtStarId) return prev;
      const job = prev.jobs.find(j => j.id === jobId);
      if (!job || job.status !== 'available') return prev;
      if (job.originStarId !== prev.ship.dockedAtStarId) return prev;
      const modEffects = getModuleEffect(prev.player.modules);
      const effectiveCapacity = prev.player.cargoCapacity + (modEffects.cargoBonus ?? 0);
      const manifestUnits = getManifestUsed(prev.jobs.filter(j => prev.player.activeJobIds.includes(j.id)));
      const used = getCargoUsed(prev.player.cargo) + manifestUnits;
      if (used + job.cargoQty > effectiveCapacity) {
        return { ...prev, log: [...prev.log.slice(-20), `⚠ Need ${job.cargoQty} cargo space; only ${effectiveCapacity - used} free.`] };
      }
      const dest = prev.stars.find(s => s.id === job.destStarId);
      return {
        ...prev,
        jobs: prev.jobs.map(j => j.id === jobId ? { ...j, status: 'active' as const } : j),
        player: { ...prev.player, activeJobIds: [...prev.player.activeJobIds, jobId] },
        log: [...prev.log.slice(-20), `Manifest accepted: ${job.cargoQty} ${job.cargoType} → ${dest?.name ?? '???'} (${job.reward} CR).`],
      };
    });
  }, []);

  // Abandon an active job. Disposition penalty.
  const abandonJob = useCallback((jobId: string) => {
    setState(prev => {
      const job = prev.jobs.find(j => j.id === jobId);
      if (!job || job.status !== 'active') return prev;
      return {
        ...prev,
        jobs: prev.jobs.filter(j => j.id !== jobId),
        player: { ...prev.player, activeJobIds: prev.player.activeJobIds.filter(id => id !== jobId) },
        factions: prev.factions.map(f => f.id === job.factionId
          ? { ...f, disposition: Math.max(-100, f.disposition - 4) } : f),
        log: [...prev.log.slice(-20), `Manifest jettisoned. ${prev.factions.find(f => f.id === job.factionId)?.name ?? 'Client'} is displeased.`],
      };
    });
  }, []);

  const hireCrew = useCallback((role: CrewMember['role']) => {
    setState(prev => {
      if (prev.player.crew.some(c => c.role === role)) return { ...prev, log: [...prev.log.slice(-20), `Already have a ${role}.`] };
      const cost = getCrewHireCost(role);
      if (prev.player.credits < cost) return { ...prev, log: [...prev.log.slice(-20), 'Insufficient credits.'] };
      const name = getAvailableCrewName(role, prev.player.crew);
      if (!name) return prev;
      const newCrew: CrewMember = { role, name, skill: 0.4 + rngRef.current.range(0, 0.4) };
      return {
        ...prev,
        player: { ...prev.player, credits: prev.player.credits - cost, crew: [...prev.player.crew, newCrew] },
        log: [...prev.log.slice(-20), `${name} (${role}) joins the crew. -${cost} CR.`],
      };
    });
  }, []);

  // Buy and install a ship module
  const buyModule = useCallback((moduleId: string) => {
    setState(prev => {
      if (prev.phase !== 'docked') return prev;
      const catalog = getModuleCatalog();
      const mod = catalog.find(m => m.id === moduleId);
      if (!mod) return prev;
      if (prev.player.modules.some(m => m.id === moduleId)) return { ...prev, log: [...prev.log.slice(-20), 'Module already installed.'] };
      // Check for same-type lower tier and replace
      const sameType = prev.player.modules.filter(m => m.type === mod.type);
      if (sameType.some(m => m.tier >= mod.tier)) return { ...prev, log: [...prev.log.slice(-20), 'Better module already installed.'] };
      if (prev.player.credits < mod.cost) return { ...prev, log: [...prev.log.slice(-20), 'Insufficient credits.'] };

      const newModules = prev.player.modules.filter(m => m.type !== mod.type);
      newModules.push({ ...mod, installed: true });

      // Apply hull/fuel/cargo bonuses immediately
      const effects = getModuleEffect(newModules);
      const newMaxHull = 100 + (effects.hullBonus ?? 0);
      const newMaxFuel = 100 + (effects.fuelBonus ?? 0);
      const newCargoCap = BASE_CARGO_CAPACITY + (effects.cargoBonus ?? 0);

      return {
        ...prev,
        player: { ...prev.player, credits: prev.player.credits - mod.cost, modules: newModules, maxHull: newMaxHull, maxFuel: newMaxFuel, cargoCapacity: newCargoCap },
        log: [...prev.log.slice(-20), `Installed ${mod.name}. -${mod.cost} CR.`],
      };
    });
  }, []);

  // ---------- Branching conversations ----------
  const startConversation = useCallback(() => {
    setState(prev => {
      if (prev.phase !== 'docked' || !prev.ship.dockedAtStarId) return prev;
      const star = prev.stars.find(s => s.id === prev.ship.dockedAtStarId);
      if (!star || !star.factionId) return prev;
      const faction = prev.factions.find(f => f.id === star.factionId);
      if (!faction) return prev;
      const convo = startConversationState(faction.id, star.id, faction.disposition);
      return { ...prev, conversation: convo };
    });
  }, []);

  const chooseConversation = useCallback((choiceIndex: number) => {
    setState(prev => {
      const convo = prev.conversation;
      if (!convo) return prev;
      const tree = getConversationTree(convo.factionId);
      const node = tree.nodes[convo.nodeId];
      if (!node) return { ...prev, conversation: null };
      const choice = node.choices[choiceIndex];
      if (!choice) return prev;
      const faction = prev.factions.find(f => f.id === convo.factionId);
      if (!faction) return prev;
      // Affordability gate (UI should hide, but guard anyway)
      if (choice.costCredits !== undefined && prev.player.credits < choice.costCredits) return prev;

      const eff = choice.effect;
      let credits = prev.player.credits + (eff.credits ?? 0);
      const newFactions = eff.disposition
        ? prev.factions.map(f => f.id === faction.id
          ? { ...f, disposition: Math.max(-100, Math.min(100, f.disposition + (eff.disposition ?? 0))) }
          : f)
        : prev.factions;
      const newFlags = new Set(convo.flags);
      if (eff.setFlag) newFlags.add(eff.setFlag);

      // Quest hook: sharing lore with a faction grants one "echo" toward the
      // main arc's stage II. Each faction only counts once.
      let quest = prev.quest;
      let questLog: string[] = [];
      let codexUnlocked = prev.codexUnlocked;
      let narrativeQueue = prev.narrativeQueue;
      // Any conversation reveals that faction's codex entry.
      codexUnlocked = unlockCodex(codexUnlocked, codexIdForFactionId(convo.factionId));
      if (eff.setFlag === 'shared_lore') {
        const before = quest.echoFactionIds.length;
        quest = recordEcho(quest, convo.factionId);
        // Sharing lore unlocks the deeper Forebears entries.
        codexUnlocked = unlockCodex(codexUnlocked, 'forebears', 'long_hush', 'silent_chords');
        if (quest.echoFactionIds.length > before) {
          narrativeQueue = queueBeats(narrativeQueue, prev.narrativeSeen, echoBeatId(convo.factionId));
          questLog.push(`◈ Echo gathered from ${faction.name}. [${quest.echoFactionIds.length}/${quest.echoesRequired}]`);
          if (quest.echoFactionIds.length === quest.echoesRequired) {
            questLog.push('▶ All echoes gathered. The chord in your head is nearly whole.');
            questLog.push('▷ Next: recover Precursor Shards by mining xenocryst or darkmatter deposits.');
            narrativeQueue = queueBeats(narrativeQueue, prev.narrativeSeen, BEAT_IDS.echoesComplete);
          }
        }
      }

      // Hostile — close conversation, drop dock, spawn melee in faction colors
      if (eff.hostile) {
        const modEffects = getModuleEffect(prev.player.modules);
        const effectiveMaxHull = prev.player.maxHull + (modEffects.hullBonus ?? 0);
        const enemyName = `${faction.name} Enforcer`;
        const melee = createMeleeState(prev.player.hull, effectiveMaxHull, faction.id, enemyName);
        return {
          ...prev,
          phase: 'melee' as GamePhase,
          conversation: null,
          ship: undock(prev.ship),
          melee,
          factions: newFactions,
          player: { ...prev.player, credits },
          quest,
          codexUnlocked,
          narrativeQueue,
          log: [...prev.log.slice(-20), ...questLog, `⚔ ${faction.name} turns hostile — combat engaged.`],
        };
      }

      if (eff.end) {
        return {
          ...prev,
          conversation: null,
          factions: newFactions,
          player: { ...prev.player, credits },
          quest,
          codexUnlocked,
          narrativeQueue,
          log: questLog.length ? [...prev.log.slice(-20), ...questLog] : prev.log,
        };
      }

      const nextNodeId = eff.goto ?? convo.nodeId;
      return {
        ...prev,
        conversation: { ...convo, nodeId: nextNodeId, flags: newFlags },
        factions: newFactions,
        player: { ...prev.player, credits },
        quest,
        codexUnlocked,
        narrativeQueue,
        log: questLog.length ? [...prev.log.slice(-20), ...questLog] : prev.log,
      };
    });
  }, []);

  const endConversation = useCallback(() => {
    setState(prev => ({ ...prev, conversation: null }));
  }, []);

  const toggleQuestLog = useCallback(() => {
    setState(prev => ({ ...prev, showQuestLog: !prev.showQuestLog }));
  }, []);

  // Consume the front beat: unlock whatever codex entries it revealed, mark it
  // seen so it never replays, and let the next beat take the stage.
  const advanceNarrative = useCallback(() => {
    setState(prev => {
      const id = prev.narrativeQueue[0];
      if (!id) return prev;
      const beat = getBeat(id);
      const seen = new Set(prev.narrativeSeen);
      seen.add(id);
      return {
        ...prev,
        narrativeQueue: prev.narrativeQueue.slice(1),
        narrativeSeen: seen,
        codexUnlocked: beat?.codexUnlock ? unlockCodex(prev.codexUnlocked, ...beat.codexUnlock) : prev.codexUnlocked,
      };
    });
  }, []);

  // Re-perform an already-seen beat from the transmission archive.
  const replayBeat = useCallback((id: string) => {
    setState(prev => (
      prev.narrativeQueue.includes(id)
        ? prev
        : { ...prev, showQuestLog: false, narrativeQueue: [...prev.narrativeQueue, id] }
    ));
  }, []);

  const toggleCodex = useCallback(() => {
    setState(prev => ({ ...prev, showCodex: !prev.showCodex }));
  }, []);

  // ---- Quasispace ---------------------------------------------------------

  /** Fall through the open aperture the ship is sitting in. */
  const enterAperture = useCallback(() => {
    setState(prev => {
      if (prev.phase !== 'galaxy') return prev;
      const ap = enterableAperture(prev.apertures, prev.ship.x, prev.ship.y, prev.tick);
      if (!ap) return prev;
      return {
        ...prev,
        phase: 'quasispace' as GamePhase,
        activeApertureId: ap.id,
        ship: { ...cancelCourse(prev.ship), vx: 0, vy: 0, thrusting: false },
        selectedStarId: null,
        codexUnlocked: unlockCodex(prev.codexUnlocked, 'quasispace'),
        narrativeQueue: queueBeats(prev.narrativeQueue, prev.narrativeSeen, BEAT_IDS.quasiFirstEntry),
        log: [...prev.log.slice(-20), `◍ Aperture ${ap.code} is open. Dropped through to the Quiet Side. No drive burn.`],
      };
    });
  }, []);

  /** Surface again at any aperture whose host system is already charted. */
  const surfaceAtAperture = useCallback((apertureId: string) => {
    setState(prev => {
      if (prev.phase !== 'quasispace') return prev;
      const ap = prev.apertures.find(a => a.id === apertureId);
      if (!ap) return prev;
      const host = prev.stars.find(s => s.id === ap.nearStarId);
      return {
        ...prev,
        phase: 'galaxy' as GamePhase,
        tick: prev.tick + QUASI_TRANSIT_TICKS,
        activeApertureId: null,
        ship: {
          ...cancelCourse(prev.ship),
          x: ap.x, y: ap.y, vx: 0, vy: 0, thrusting: false, dockedAtStarId: null,
        },
        log: [...prev.log.slice(-20),
          `◍ Surfaced at ${ap.code}${host ? `, off ${host.name}` : ''}. Isotope unspent; the calendar disagrees.`],
      };
    });
  }, []);

  /** Buy something off the Quiet Side's one resident. */
  const useTenderService = useCallback((id: TenderServiceId) => {
    setState(prev => {
      if (prev.phase !== 'quasispace') return prev;
      const mods = getModuleEffect(prev.player.modules);
      const maxFuel = prev.player.maxFuel + (mods.fuelBonus ?? 0);
      const maxHull = prev.player.maxHull + (mods.hullBonus ?? 0);

      if (id === 'isotope') {
        const want = Math.floor(maxFuel - prev.player.fuel);
        if (want <= 0) return { ...prev, log: [...prev.log.slice(-20), 'Tender: "Your tank is full. I am not a hobby."'] };
        const affordable = Math.min(want, Math.floor(prev.player.credits / TENDER_FUEL_RATE));
        if (affordable <= 0) return { ...prev, log: [...prev.log.slice(-20), 'Tender: "Come back with credits."'] };
        const cost = affordable * TENDER_FUEL_RATE;
        return {
          ...prev,
          player: { ...prev.player, fuel: prev.player.fuel + affordable, credits: prev.player.credits - cost },
          log: [...prev.log.slice(-20), `◍ Condensed ${affordable} isotope off the carrier floor. -${cost} CR.`],
        };
      }

      if (id === 'plating') {
        const want = Math.floor(maxHull - prev.player.hull);
        if (want <= 0) return { ...prev, log: [...prev.log.slice(-20), 'Tender: "Nothing wrong with your plating. Enjoy that."'] };
        const affordable = Math.min(want, Math.floor(prev.player.credits / TENDER_HULL_RATE));
        if (affordable <= 0) return { ...prev, log: [...prev.log.slice(-20), 'Tender: "The press does not run on goodwill."'] };
        const cost = affordable * TENDER_HULL_RATE;
        return {
          ...prev,
          player: { ...prev.player, hull: prev.player.hull + affordable, credits: prev.player.credits - cost },
          log: [...prev.log.slice(-20), `◍ Hull re-laid: +${affordable}. -${cost} CR. It does not match your paint.`],
        };
      }

      if (id === 'charts') {
        if (prev.player.credits < TENDER_CHART_COST) {
          return { ...prev, log: [...prev.log.slice(-20), `Tender: "Packet is ${TENDER_CHART_COST}. I do not haggle down here."`] };
        }
        const unexplored = prev.stars.filter(s => !s.explored);
        if (unexplored.length === 0) {
          return { ...prev, log: [...prev.log.slice(-20), 'Tender: "You have charted everything. There is nothing here you don\'t own."'] };
        }
        const ap = prev.activeApertureId ? prev.apertures.find(a => a.id === prev.activeApertureId) : null;
        const ox = ap?.x ?? prev.ship.x;
        const oy = ap?.y ?? prev.ship.y;
        const picks = [...unexplored]
          .sort((a, b) => Math.hypot(a.x - ox, a.y - oy) - Math.hypot(b.x - ox, b.y - oy))
          .slice(0, TENDER_CHART_STARS);
        const pickIds = new Set(picks.map(s => s.id));
        const stars = prev.stars.map(s => (pickIds.has(s.id) ? { ...s, explored: true } : s));
        const starsExplored = prev.player.starsExplored + picks.length;

        let objective = prev.objective;
        let narrativeQueue = prev.narrativeQueue;
        let codexUnlocked = prev.codexUnlocked;
        const extraLog: string[] = [];
        if (!objective.revealed && starsExplored >= objective.starsNeeded) {
          objective = { ...objective, revealed: true };
          codexUnlocked = unlockCodex(codexUnlocked, 'arc_signal_source', 'null_reefs');
          narrativeQueue = queueBeats(narrativeQueue, prev.narrativeSeen, BEAT_IDS.triangulated);
          const targetStar = stars.find(s => s.id === objective.targetStarId);
          if (targetStar) extraLog.push(`▶ SIGNAL TRIANGULATED: ${targetStar.name}.`);
        }

        return {
          ...prev,
          stars,
          objective,
          narrativeQueue,
          codexUnlocked,
          player: {
            ...prev.player,
            credits: prev.player.credits - TENDER_CHART_COST,
            starsExplored,
          },
          log: [...prev.log.slice(-20),
            `◍ Survey packet: ${picks.map(s => s.name).join(', ')} charted. -${TENDER_CHART_COST} CR.`,
            ...extraLog],
        };
      }

      // 'account' — the Tender explains the Quiet Side. Free, once.
      return {
        ...prev,
        codexUnlocked: unlockCodex(prev.codexUnlocked, 'the_tender', 'quasispace'),
        narrativeQueue: queueBeats(prev.narrativeQueue, prev.narrativeSeen, BEAT_IDS.tenderAccount),
      };
    });
  }, []);

  const newGame = useCallback((seed?: number) => {
    const s = seed ?? Math.floor(Math.random() * 999999);
    rngRef.current = new SeededRandom(s + 7777);
    const fresh = createInitialState(s);
    setState({ ...fresh, narrativeQueue: openingBeatIds() });
  }, []);

  // Start real-time melee combat from an ambush encounter
  const startMelee = useCallback(() => {
    setState(prev => {
      if (!prev.encounter) return prev;
      const factionId = prev.encounter.factionId;
      const factionName = factionId ? prev.factions.find(f => f.id === factionId)?.name : null;
      const enemyName = factionName ? `${factionName} Skirmisher` : 'Raider Skirmisher';
      const modEffects = getModuleEffect(prev.player.modules);
      const effectiveMaxHull = prev.player.maxHull + (modEffects.hullBonus ?? 0);
      const melee = createMeleeState(prev.player.hull, effectiveMaxHull, factionId, enemyName);
      return {
        ...prev,
        phase: 'melee' as GamePhase,
        encounter: null,
        melee,
        log: [...prev.log.slice(-20), `⚔ Combat engaged — ${enemyName}.`],
      };
    });
  }, []);

  // End melee — apply outcome to global player state
  const endMelee = useCallback((result: MeleeResult) => {
    setState(prev => {
      if (!prev.melee) return { ...prev, phase: 'galaxy' as GamePhase };
      const factionId = prev.melee.factionId;
      const wasBoss = prev.melee.bossFinale;
      const finalHull = Math.max(0, Math.round(prev.melee.player.hull));

      if (result === 'defeat' || finalHull <= 0) {
        return {
          ...prev,
          phase: 'game_over' as GamePhase,
          melee: null,
          player: { ...prev.player, hull: 0 },
          log: [...prev.log.slice(-20), wasBoss
            ? '💀 The Warden overwhelms you. The signal continues without answer.'
            : '💀 Hull breach in combat. All hands lost.'],
        };
      }

      // Boss victory -> epilogue phase, mark quest done.
      if (wasBoss && result === 'victory') {
        const quest = { ...prev.quest, stage: 'done' as const };
        const objective = { ...prev.objective, completed: true };
        return {
          ...prev,
          phase: 'epilogue' as GamePhase,
          melee: null,
          player: { ...prev.player, hull: finalHull },
          quest,
          objective,
          codexUnlocked: unlockCodex(prev.codexUnlocked, 'arc_epilogue', 'arc_warden', 'arc_signal_source'),
          log: [...prev.log.slice(-20), '◆◆ The Warden falls. The signal resolves into silence. ◆◆'],
        };
      }

      let credits = prev.player.credits;
      let fuel = prev.player.fuel;
      let factions = prev.factions;
      let logLine = '';

      if (result === 'victory') {
        const salvage = 60 + Math.floor(rngRef.current.next() * 40);
        credits += salvage;
        if (factionId) {
          factions = factions.map(f => f.id === factionId
            ? { ...f, disposition: Math.max(-100, f.disposition - 10) } : f);
        }
        logLine = `◆ Combat victory. Salvaged ${salvage} CR.`;
      } else { // fled
        fuel = Math.max(0, fuel - 5);
        logLine = '↪ Disengaged from combat. -5 fuel.';
      }

      return {
        ...prev,
        phase: 'galaxy' as GamePhase,
        melee: null,
        player: { ...prev.player, hull: finalHull, credits, fuel },
        factions,
        log: [...prev.log.slice(-20), logLine],
      };
    });
  }, []);


  // Keyboard input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.key.toLowerCase());
      if (e.key === 'Escape') cancelAutopilot();
      if (e.key.toLowerCase() === 'e') dockAtNearestStar();
      if (e.key.toLowerCase() === 'b') sendDistressBeacon();
      if (e.key.toLowerCase() === 'f') scavengeDebris();
      if (e.key.toLowerCase() === 'j') toggleQuestLog();
      if (e.key.toLowerCase() === 'k') toggleCodex();
      if (e.key.toLowerCase() === 'x') enterAperture();
    };
    const onKeyUp = (e: KeyboardEvent) => { keysRef.current.delete(e.key.toLowerCase()); };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => { window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); };
  }, [cancelAutopilot, dockAtNearestStar, sendDistressBeacon, scavengeDebris, toggleQuestLog, toggleCodex, enterAperture]);

  // Game loop
  useEffect(() => {
    if (state.phase !== 'galaxy') return;

    const tick = (timestamp: number) => {
      if (!lastTimeRef.current) lastTimeRef.current = timestamp;
      const rawDt = (timestamp - lastTimeRef.current) / 1000;
      lastTimeRef.current = timestamp;
      const dt = Math.min(rawDt, 0.05);

      setState(prev => {
        if (prev.phase !== 'galaxy') return prev;
        // A story beat holds the stage — freeze the sim so reading is safe.
        if (prev.narrativeQueue.length > 0) return prev;
        const keys = keysRef.current;
        const thrustInput = keys.has('w') || keys.has('arrowup');
        const leftInput = keys.has('a') || keys.has('arrowleft');
        const rightInput = keys.has('d') || keys.has('arrowright');
        const turnInput = (rightInput ? 1 : 0) - (leftInput ? 1 : 0);

        const { ship: newShip, fuelUsed, arrived } = tickShipPhysics(
          prev.ship, dt, prev.player.fuel, thrustInput || prev.ship.autopilot, turnInput
        );

        // Engineer crew reduces fuel consumption
        const engBonus = getCrewBonus(prev.player.crew, 'engineer');
        const adjustedFuelUsed = fuelUsed * (1 - engBonus * 0.3);

        let newFuel = Math.max(0, prev.player.fuel - adjustedFuelUsed);
        let newLog = prev.log;
        let newStars = prev.stars;
        const newTick = prev.tick + 1;
        let newPhase: GamePhase = prev.phase;
        let newObjective = prev.objective;
        let starsExplored = prev.player.starsExplored;
        let lastEncounterTick = prev.lastEncounterTick;
        let beaconCooldown = prev.distressBeaconCooldown;
        let beaconTickSent = prev.beaconTickSent;
        let codexUnlocked = prev.codexUnlocked;
        let narrativeQueue = prev.narrativeQueue;

        let nearestId: string | null = null;
        let nearestDist = Infinity;
        for (const star of prev.stars) {
          const d = Math.hypot(star.x - newShip.x, star.y - newShip.y);
          if (d < nearestDist) { nearestDist = d; nearestId = star.id; }
        }

        if (nearestDist < DOCK_THRESHOLD_EXPORT) {
          const ns = prev.stars.find(s => s.id === nearestId);
          if (ns && !ns.explored) {
            newStars = prev.stars.map(s => s.id === nearestId ? { ...s, explored: true } : s);
            starsExplored++;
            const faction = ns.factionId ? prev.factions.find(f => f.id === ns.factionId) : null;
            // Discovering a faction star unlocks its codex entry immediately.
            if (faction) codexUnlocked = unlockCodex(codexUnlocked, codexIdForFactionId(faction.id));
            if (faction) narrativeQueue = queueBeats(narrativeQueue, prev.narrativeSeen, BEAT_IDS.firstContact);
            if (!newObjective.revealed && starsExplored * 2 >= newObjective.starsNeeded) {
              narrativeQueue = queueBeats(narrativeQueue, prev.narrativeSeen, BEAT_IDS.halfway);
            }
            newLog = [...newLog.slice(-20), `★ Discovered ${ns.name}.${faction ? ' ' + faction.name + '.' : ''} [${starsExplored}/${newObjective.starsNeeded}]`];
            if (!newObjective.revealed && starsExplored >= newObjective.starsNeeded) {
              const targetStar = prev.stars.find(s => s.id === newObjective.targetStarId);
              newObjective = { ...newObjective, revealed: true };
              codexUnlocked = unlockCodex(codexUnlocked, 'arc_signal_source', 'null_reefs');
              narrativeQueue = queueBeats(narrativeQueue, prev.narrativeSeen, BEAT_IDS.triangulated);
              if (targetStar) {
                newLog = [...newLog.slice(-20),
                  `▶ SIGNAL TRIANGULATED: ${targetStar.name}.`,
                  `▷ Next: hail 3 factions for echoes, then mine 3 Precursor Shards (xenocryst/darkmatter). See Quest Log [J].`,
                ];
              }
            }
            if (nearestId === newObjective.targetStarId && newObjective.revealed) {
              // Actual completion is triggered on docking (may launch boss).
              newLog = [...newLog.slice(-20), `◆ SIGNAL SOURCE REACHED. Dock to confront it.`];
            }
          }
        }

        if (arrived && nearestId && nearestDist < DOCK_THRESHOLD_EXPORT) {
          const arrStar = prev.stars.find(s => s.id === nearestId);
          if (arrStar) {
            // Apply pre-dock state changes (fuel/explored/objective/log) then hand off
            // to applyDocking for medic heal + job board refresh + auto-delivery.
            const preDocked: GameState = {
              ...prev,
              ship: newShip,
              stars: newStars,
              nearestStarId: nearestId,
              player: { ...prev.player, fuel: newFuel, starsExplored },
              objective: newObjective,
              tick: newTick,
              lastEncounterTick,
              log: [...newLog.slice(-20), `Arrived at ${arrStar.name}. Docking.`],
              distressBeaconCooldown: false,
              beaconTickSent,
              nearbyDebris: false,
            };
            return applyDocking(preDocked, nearestId);
          }
        }

        if (beaconCooldown && (newTick - beaconTickSent) > BEACON_RESPONSE_TICKS) {
          const rescueFuel = 15;
          newFuel = Math.min(prev.player.maxFuel, newFuel + rescueFuel);
          beaconCooldown = false;
          newLog = [...newLog.slice(-20), `🚀 Rescue vessel responds! Emergency fuel transfer: +${rescueFuel}. "Stay safe out there."`];
        }

        let nearbyDebris = false;
        if (nearestDist < 35) {
          const ns = newStars.find(s => s.id === nearestId);
          if (ns && (ns.encounterGroup === 'debris_field' || ns.encounterGroup === 'danger_zone')) nearbyDebris = true;
        }
        // Sliding into a null reef for the first time is a story event.
        if (nearbyDebris && !prev.nearbyDebris) {
          narrativeQueue = queueBeats(narrativeQueue, prev.narrativeSeen, BEAT_IDS.reef);
        }

        // The Reach takes a turn. Borders move, dispatches arrive, and once the
        // bearing to the source is public the powers start racing you for it.
        let war = prev.war;
        let newFactions = prev.factions;
        if (newTick >= war.nextTurnTick) {
          const turn = resolveWarTurn(war, newStars, newFactions, rngRef.current, newTick, {
            sourceRevealed: newObjective.revealed,
            sourceStarId: newObjective.targetStarId,
          });
          newStars = turn.stars;
          newFactions = turn.factions;
          war = turn.war;
          if (turn.logLines.length > 0) newLog = [...newLog.slice(-20), ...turn.logLines];
          codexUnlocked = unlockCodex(codexUnlocked, 'reach_war');
        }

        const encounter = checkForEncounter(newShip, newStars, newFactions, rngRef.current, newTick, lastEncounterTick);
        if (encounter) lastEncounterTick = newTick;

        if (newFuel < 15 && newFuel > 0 && prev.player.fuel >= 15) newLog = [...newLog.slice(-20), '⚠ FUEL LOW.'];
        if (newFuel <= 0 && prev.player.fuel > 0) newLog = [...newLog.slice(-20), '⚠ FUEL DEPLETED. You are adrift. Press B for distress beacon.'];
        if (newFuel <= 0 && prev.player.fuel > 0) {
          narrativeQueue = queueBeats(narrativeQueue, prev.narrativeSeen, BEAT_IDS.adrift);
        }

        return {
          ...prev,
          ship: newShip,
          stars: newStars,
          factions: newFactions,
          war,
          nearestStarId: nearestId,
          player: { ...prev.player, fuel: newFuel, starsExplored },
          objective: newObjective,
          tick: newTick,
          lastEncounterTick,
          log: newLog,
          phase: encounter ? 'encounter' : newPhase,
          encounter: encounter ?? prev.encounter,
          distressBeaconCooldown: beaconCooldown,
          beaconTickSent,
          nearbyDebris,
          codexUnlocked,
          narrativeQueue,
        };
      });

      animRef.current = requestAnimationFrame(tick);
    };

    animRef.current = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(animRef.current); lastTimeRef.current = 0; };
  }, [state.phase, applyDocking]);

  // Melee combat loop — runs only when phase === 'melee'
  const meleeLastRef = useRef(0);
  const meleeRafRef = useRef(0);
  useEffect(() => {
    if (state.phase !== 'melee') return;
    meleeLastRef.current = 0;
    const tick = (timestamp: number) => {
      if (!meleeLastRef.current) meleeLastRef.current = timestamp;
      const rawDt = (timestamp - meleeLastRef.current) / 1000;
      meleeLastRef.current = timestamp;
      const dt = Math.min(rawDt, 0.04);
      setState(prev => {
        if (prev.phase !== 'melee' || !prev.melee) return prev;
        // Freeze combat while a story beat is on stage.
        if (prev.narrativeQueue.length > 0) return prev;
        const keys = keysRef.current;
        const input: MeleeInput = {
          thrust: keys.has('w') || keys.has('arrowup'),
          turnLeft: keys.has('a') || keys.has('arrowleft'),
          turnRight: keys.has('d') || keys.has('arrowright'),
          fire: keys.has(' ') || keys.has('spacebar'),
          lock: keys.has('shift') || keys.has('f'),
          flee: keys.has('q'),
        };
        const next = tickMelee(prev.melee, input, dt);
        return { ...prev, melee: next };
      });
      meleeRafRef.current = requestAnimationFrame(tick);
    };
    meleeRafRef.current = requestAnimationFrame(tick);
    // Prevent space from scrolling page
    const preventScroll = (e: KeyboardEvent) => { if (e.key === ' ') e.preventDefault(); };
    window.addEventListener('keydown', preventScroll);
    return () => {
      cancelAnimationFrame(meleeRafRef.current);
      meleeLastRef.current = 0;
      window.removeEventListener('keydown', preventScroll);
    };
  }, [state.phase]);

  return {
    state, setPhase, selectStar, plotCourse, cancelAutopilot,
    dockAtNearestStar, refuelAtStar, repairAtStar, undockFromStar,
    resolveEncounterChoice, sendDistressBeacon, scavengeDebris,
    openPlanetScanner, closePlanetScanner, scanPlanet, minePlanet,
    sellCargo, sellAllCargo,
    hireCrew, buyModule,
    acceptJob, abandonJob,
    startMelee, endMelee,
    startConversation, chooseConversation, endConversation,
    toggleQuestLog,
    toggleCodex,
    advanceNarrative,
    replayBeat,
    enterAperture, surfaceAtAperture, useTenderService,
    newGame,
  };
}


