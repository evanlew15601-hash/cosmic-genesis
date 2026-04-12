// Game state — real-time travel, docking, encounters, objective, planet scanning
// Anti-softlock: distress beacon when adrift, scavengeable debris near derelict stars

import { useState, useCallback, useRef, useEffect } from 'react';
import { generateGalaxy, StarSystem, Faction } from './galaxy';
import { ShipPhysics, createShipPhysics, tickShipPhysics, setCourse, cancelCourse, dockAtStar, undock, calcFuelCost, DOCK_THRESHOLD_EXPORT } from './travel';
import { Encounter, checkForEncounter, resolveEncounter } from './encounters';
import { Planet, generatePlanets, getMineralValue } from './planets';
import { SeededRandom } from '../engine/random';

export type GamePhase = 'title' | 'galaxy' | 'docked' | 'encounter';

export interface PlayerShip {
  fuel: number;
  maxFuel: number;
  hull: number;
  maxHull: number;
  credits: number;
  cargo: { name: string; quantity: number }[];
  starsExplored: number;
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
  // Anti-softlock
  distressBeaconCooldown: boolean;
  beaconTickSent: number;
  // Scavenging
  nearbyDebris: boolean;
  // Planet scanning — keyed by star ID
  planetData: Record<string, Planet[]>;
  showPlanetScanner: boolean;
}

const DEFAULT_SEED = 42;
const BEACON_RESPONSE_TICKS = 360; // ~6 seconds at 60fps

function createObjective(stars: StarSystem[], rng: SeededRandom): GameObjective {
  const farStars = stars.filter(s => Math.hypot(s.x - 500, s.y - 500) > 200);
  const target = rng.pick(farStars.length > 0 ? farStars : stars);
  return {
    type: 'signal_source',
    targetStarId: target.id,
    starsNeeded: 8,
    revealed: false,
    completed: false,
  };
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
      starsExplored: stars.filter(s => s.explored).length,
    },
    ship: createShipPhysics(startStar.x, startStar.y),
    nearestStarId: startStar.id,
    selectedStarId: null,
    encounter: null,
    objective: createObjective(stars, rng),
    tick: 0,
    lastEncounterTick: -999,
    log: [
      'A faint signal echoes across hyperspace. Origin: unknown.',
      'Explore star systems to triangulate the source.',
    ],
    keysDown: new Set(),
    distressBeaconCooldown: false,
    beaconTickSent: -9999,
    nearbyDebris: false,
    planetData: {},
    showPlanetScanner: false,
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
      return {
        ...prev,
        phase: 'galaxy',
        ship: newShip,
        selectedStarId: starId,
        log: [...prev.log.slice(-20), `Course set: ${target.name}. Fuel cost: ${fuelCost}.`],
      };
    });
  }, []);

  const cancelAutopilot = useCallback(() => {
    setState(prev => ({ ...prev, ship: cancelCourse(prev.ship), log: [...prev.log.slice(-20), 'Autopilot disengaged.'] }));
  }, []);

  const dockAtNearestStar = useCallback(() => {
    setState(prev => {
      if (!prev.nearestStarId) return prev;
      const star = prev.stars.find(s => s.id === prev.nearestStarId);
      if (!star) return prev;
      const dist = Math.hypot(star.x - prev.ship.x, star.y - prev.ship.y);
      if (dist > DOCK_THRESHOLD_EXPORT) return { ...prev, log: [...prev.log.slice(-20), 'Too far to dock.'] };
      return {
        ...prev,
        phase: 'docked',
        ship: dockAtStar(prev.ship, star.id),
        log: [...prev.log.slice(-20), `Docked at ${star.name}.`],
      };
    });
  }, []);

  const refuelAtStar = useCallback(() => {
    setState(prev => {
      const fuelNeeded = prev.player.maxFuel - prev.player.fuel;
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
      const hullNeeded = prev.player.maxHull - prev.player.hull;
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
    setState(prev => ({ ...prev, phase: 'galaxy', ship: undock(prev.ship), log: [...prev.log.slice(-20), 'Departing. Engines online.'] }));
  }, []);

  const resolveEncounterChoice = useCallback((choiceIndex: number) => {
    setState(prev => {
      if (!prev.encounter) return prev;
      const outcome = resolveEncounter(prev.encounter, choiceIndex, rngRef.current, prev.player.credits);
      const newFuel = Math.max(0, Math.min(prev.player.maxFuel, prev.player.fuel + outcome.fuelDelta));
      const newHull = Math.max(0, Math.min(prev.player.maxHull, prev.player.hull + outcome.hullDelta));
      const newCredits = Math.max(0, prev.player.credits + outcome.creditsDelta);
      const newFactions = outcome.factionId
        ? prev.factions.map(f => f.id === outcome.factionId
          ? { ...f, disposition: Math.max(-100, Math.min(100, f.disposition + outcome.dispositionDelta)) }
          : f)
        : prev.factions;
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

  // UQM-style distress beacon — when stranded with no fuel, call for help
  const sendDistressBeacon = useCallback(() => {
    setState(prev => {
      if (prev.player.fuel > 0 || prev.distressBeaconCooldown) return prev;
      return {
        ...prev,
        distressBeaconCooldown: true,
        beaconTickSent: prev.tick,
        log: [...prev.log.slice(-20), '📡 Distress beacon activated. Awaiting response...'],
      };
    });
  }, []);

  // Scavenge nearby debris for credits/fuel
  const scavengeDebris = useCallback(() => {
    setState(prev => {
      if (!prev.nearbyDebris) return prev;
      const rng = rngRef.current;
      const fuelFound = rng.int(3, 12);
      const creditsFound = rng.int(10, 50);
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
        log: [...prev.log.slice(-20),
          `Salvaged: +${fuelFound} fuel, +${creditsFound} CR.${hullDmg > 0 ? ` Hull scraped: -${hullDmg}.` : ''}`
        ],
      };
    });
  }, []);

  // Open/close planet scanner
  const openPlanetScanner = useCallback(() => {
    setState(prev => {
      if (prev.phase !== 'docked' || !prev.ship.dockedAtStarId) return prev;
      const starId = prev.ship.dockedAtStarId;
      const star = prev.stars.find(s => s.id === starId);
      if (!star) return prev;
      // Generate planets lazily if not yet generated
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

  // Scan a planet to reveal its deposits
  const scanPlanet = useCallback((planetId: string) => {
    setState(prev => {
      const starId = prev.ship.dockedAtStarId;
      if (!starId || !prev.planetData[starId]) return prev;
      const planets = prev.planetData[starId].map(p =>
        p.id === planetId ? { ...p, scanned: true } : p
      );
      return {
        ...prev,
        planetData: { ...prev.planetData, [starId]: planets },
        log: [...prev.log.slice(-20), `Orbital scan complete: ${planets.find(p => p.id === planetId)?.name}.`],
      };
    });
  }, []);

  // Mine a mineral deposit from a planet
  const minePlanet = useCallback((planetId: string, mineralIndex: number) => {
    setState(prev => {
      const starId = prev.ship.dockedAtStarId;
      if (!starId || !prev.planetData[starId]) return prev;

      const planets = prev.planetData[starId];
      const planet = planets.find(p => p.id === planetId);
      if (!planet || !planet.scanned) return prev;

      const deposit = planet.deposits[mineralIndex];
      if (!deposit || deposit.quantity <= deposit.mined) return prev;

      const rng = rngRef.current;
      const mineAmount = Math.min(deposit.quantity - deposit.mined, rng.int(1, 3));
      const credits = mineAmount * getMineralValue(deposit.type);
      const tookDamage = rng.next() < deposit.danger;
      const hullDmg = tookDamage ? rng.int(3, 12) : 0;

      const updatedPlanets = planets.map(p => {
        if (p.id !== planetId) return p;
        return {
          ...p,
          deposits: p.deposits.map((d, i) =>
            i === mineralIndex ? { ...d, mined: d.mined + mineAmount } : d
          ),
        };
      });

      return {
        ...prev,
        planetData: { ...prev.planetData, [starId]: updatedPlanets },
        player: {
          ...prev.player,
          credits: prev.player.credits + credits,
          hull: Math.max(1, prev.player.hull - hullDmg),
        },
        log: [...prev.log.slice(-20),
          `Mined ${mineAmount} ${deposit.type}: +${credits} CR.${tookDamage ? ` Hull damage: -${hullDmg}.` : ''}`
        ],
      };
    });
  }, []);

  const newGame = useCallback((seed?: number) => {
    const s = seed ?? Math.floor(Math.random() * 999999);
    rngRef.current = new SeededRandom(s + 7777);
    setState(createInitialState(s));
  }, []);

  // Keyboard input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.key.toLowerCase());
      if (e.key === 'Escape') cancelAutopilot();
      if (e.key.toLowerCase() === 'e') dockAtNearestStar();
      if (e.key.toLowerCase() === 'b') sendDistressBeacon();
      if (e.key.toLowerCase() === 'f') scavengeDebris();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [cancelAutopilot, dockAtNearestStar, sendDistressBeacon, scavengeDebris]);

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

        const keys = keysRef.current;
        const thrustInput = keys.has('w') || keys.has('arrowup');
        const leftInput = keys.has('a') || keys.has('arrowleft');
        const rightInput = keys.has('d') || keys.has('arrowright');
        const turnInput = (rightInput ? 1 : 0) - (leftInput ? 1 : 0);

        const { ship: newShip, fuelUsed, arrived } = tickShipPhysics(
          prev.ship, dt, prev.player.fuel,
          thrustInput || prev.ship.autopilot, turnInput
        );

        let newFuel = Math.max(0, prev.player.fuel - fuelUsed);
        let newLog = prev.log;
        let newStars = prev.stars;
        const newTick = prev.tick + 1;
        let newPhase: GamePhase = prev.phase;
        let newObjective = prev.objective;
        let starsExplored = prev.player.starsExplored;
        let lastEncounterTick = prev.lastEncounterTick;
        let beaconCooldown = prev.distressBeaconCooldown;
        let beaconTickSent = prev.beaconTickSent;

        // Find nearest star
        let nearestId: string | null = null;
        let nearestDist = Infinity;
        for (const star of prev.stars) {
          const d = Math.hypot(star.x - newShip.x, star.y - newShip.y);
          if (d < nearestDist) { nearestDist = d; nearestId = star.id; }
        }

        // Mark stars explored when close
        if (nearestDist < DOCK_THRESHOLD_EXPORT) {
          const ns = prev.stars.find(s => s.id === nearestId);
          if (ns && !ns.explored) {
            newStars = prev.stars.map(s => s.id === nearestId ? { ...s, explored: true } : s);
            starsExplored++;
            const faction = ns.factionId ? prev.factions.find(f => f.id === ns.factionId) : null;
            newLog = [...newLog.slice(-20), `★ Discovered ${ns.name}.${faction ? ' ' + faction.name + '.' : ''} [${starsExplored}/${newObjective.starsNeeded}]`];

            if (!newObjective.revealed && starsExplored >= newObjective.starsNeeded) {
              const targetStar = prev.stars.find(s => s.id === newObjective.targetStarId);
              newObjective = { ...newObjective, revealed: true };
              if (targetStar) {
                newLog = [...newLog.slice(-20), `▶ SIGNAL TRIANGULATED: ${targetStar.name}. Set course.`];
              }
            }

            if (nearestId === newObjective.targetStarId && newObjective.revealed) {
              newObjective = { ...newObjective, completed: true };
              newLog = [...newLog.slice(-20), `◆ SIGNAL SOURCE FOUND. Mission complete.`];
            }
          }
        }

        // Auto-dock on autopilot arrival
        if (arrived && nearestId && nearestDist < DOCK_THRESHOLD_EXPORT) {
          const arrStar = prev.stars.find(s => s.id === nearestId);
          if (arrStar) {
            newLog = [...newLog.slice(-20), `Arrived at ${arrStar.name}. Docking.`];
            return {
              ...prev,
              phase: 'docked' as GamePhase,
              ship: dockAtStar(newShip, nearestId),
              stars: newStars,
              nearestStarId: nearestId,
              player: { ...prev.player, fuel: newFuel, starsExplored },
              objective: newObjective,
              tick: newTick,
              lastEncounterTick,
              log: newLog,
              distressBeaconCooldown: false,
              beaconTickSent,
              nearbyDebris: false,
            };
          }
        }

        // Distress beacon response — after ~6 seconds, a rescue ship arrives
        if (beaconCooldown && (newTick - beaconTickSent) > BEACON_RESPONSE_TICKS) {
          const rescueFuel = 15;
          newFuel = Math.min(prev.player.maxFuel, newFuel + rescueFuel);
          beaconCooldown = false;
          newLog = [...newLog.slice(-20), `🚀 Rescue vessel responds! Emergency fuel transfer: +${rescueFuel}. "Stay safe out there."`];
        }

        // Check for nearby debris (scavengeable) near debris_field stars
        let nearbyDebris = false;
        if (nearestDist < 35) {
          const ns = newStars.find(s => s.id === nearestId);
          if (ns && (ns.encounterGroup === 'debris_field' || ns.encounterGroup === 'danger_zone')) {
            nearbyDebris = true;
          }
        }

        // Check for encounters
        const encounter = checkForEncounter(newShip, newStars, prev.factions, rngRef.current, newTick, lastEncounterTick);
        if (encounter) lastEncounterTick = newTick;

        // Fuel warnings
        if (newFuel < 15 && newFuel > 0 && prev.player.fuel >= 15) {
          newLog = [...newLog.slice(-20), '⚠ FUEL LOW.'];
        }
        if (newFuel <= 0 && prev.player.fuel > 0) {
          newLog = [...newLog.slice(-20), '⚠ FUEL DEPLETED. You are adrift. Press B for distress beacon.'];
        }

        return {
          ...prev,
          ship: newShip,
          stars: newStars,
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
        };
      });

      animRef.current = requestAnimationFrame(tick);
    };

    animRef.current = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(animRef.current); lastTimeRef.current = 0; };
  }, [state.phase]);

  return {
    state, setPhase, selectStar, plotCourse, cancelAutopilot,
    dockAtNearestStar, refuelAtStar, repairAtStar, undockFromStar,
    resolveEncounterChoice, sendDistressBeacon, scavengeDebris,
    openPlanetScanner, closePlanetScanner, scanPlanet, minePlanet,
    newGame,
  };
}
