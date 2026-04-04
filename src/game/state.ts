// Game state management — real-time travel, docking, encounters, objective

import { useState, useCallback, useRef, useEffect } from 'react';
import { generateGalaxy, StarSystem, Faction } from './galaxy';
import { ShipPhysics, createShipPhysics, tickShipPhysics, setCourse, cancelCourse, dockAtStar, undock, getSpeedFraction, calcFuelCost, DOCK_THRESHOLD_EXPORT } from './travel';
import { Encounter, EncounterOutcome, checkForEncounter, resolveEncounter } from './encounters';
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
  starsNeeded: number; // explore this many to reveal the target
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
  log: string[];
  keysDown: Set<string>;
}

const DEFAULT_SEED = 42;

function createObjective(stars: StarSystem[], rng: SeededRandom): GameObjective {
  // Pick a distant star as the signal source — player must explore to find it
  const farStars = stars.filter(s => {
    const d = Math.hypot(s.x - 500, s.y - 500);
    return d > 250;
  });
  const target = rng.pick(farStars.length > 0 ? farStars : stars);
  return {
    type: 'signal_source',
    targetStarId: target.id,
    starsNeeded: 12, // explore 12 stars to triangulate the signal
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
      fuel: 50,      // Start with half tank — forces early resource awareness
      maxFuel: 100,
      hull: 100,
      maxHull: 100,
      credits: 200,   // Enough for ~1 full refuel
      cargo: [],
      starsExplored: stars.filter(s => s.explored).length,
    },
    ship: createShipPhysics(startStar.x, startStar.y),
    nearestStarId: startStar.id,
    selectedStarId: null,
    encounter: null,
    objective: createObjective(stars, rng),
    tick: 0,
    log: [
      'A faint signal echoes across hyperspace. Origin: unknown.',
      'Explore star systems to triangulate the source.',
      'Dock at stars to refuel. Fuel is limited. Choose routes wisely.',
    ],
    keysDown: new Set(),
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
        return {
          ...prev,
          log: [...prev.log.slice(-20), `⚠ Insufficient fuel for ${target.name}. Need ${fuelCost}, have ${Math.round(prev.player.fuel)}. Dock to refuel.`],
        };
      }

      // Undock if docked
      const newShip = setCourse(
        prev.ship.dockedAtStarId ? undock(prev.ship) : prev.ship,
        target.x, target.y
      );
      
      return {
        ...prev,
        phase: 'galaxy',
        ship: newShip,
        selectedStarId: starId,
        log: [...prev.log.slice(-20), `Course set: ${target.name}. Fuel cost: ${fuelCost}. Engaging autopilot.`],
      };
    });
  }, []);

  const cancelAutopilot = useCallback(() => {
    setState(prev => ({
      ...prev,
      ship: cancelCourse(prev.ship),
      log: [...prev.log.slice(-20), 'Autopilot disengaged.'],
    }));
  }, []);

  // Dock at nearest star
  const dockAtNearestStar = useCallback(() => {
    setState(prev => {
      if (!prev.nearestStarId) return prev;
      const star = prev.stars.find(s => s.id === prev.nearestStarId);
      if (!star) return prev;
      const dist = Math.hypot(star.x - prev.ship.x, star.y - prev.ship.y);
      if (dist > DOCK_THRESHOLD_EXPORT) {
        return { ...prev, log: [...prev.log.slice(-20), 'Too far to dock. Get closer.'] };
      }
      return {
        ...prev,
        phase: 'docked',
        ship: dockAtStar(prev.ship, star.id),
        log: [...prev.log.slice(-20), `Docked at ${star.name}.`],
      };
    });
  }, []);

  // Refuel at docked star (UQM: buy fuel with credits)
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
        log: [...prev.log.slice(-20), `Refueled +${amount} units. Cost: ${cost} CR.`],
      };
    });
  }, []);

  // Repair hull at docked star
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

  // Undock and return to galaxy
  const undockFromStar = useCallback(() => {
    setState(prev => ({
      ...prev,
      phase: 'galaxy',
      ship: undock(prev.ship),
      log: [...prev.log.slice(-20), 'Departing station. Engines online.'],
    }));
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
      // D key to dock when near a star
      if (e.key.toLowerCase() === 'e') dockAtNearestStar();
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
  }, [cancelAutopilot, dockAtNearestStar]);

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

        // Find nearest star
        let nearestId: string | null = null;
        let nearestDist = Infinity;
        for (const star of prev.stars) {
          const d = Math.hypot(star.x - newShip.x, star.y - newShip.y);
          if (d < nearestDist) {
            nearestDist = d;
            nearestId = star.id;
          }
        }

        // Mark stars explored when close + auto-dock on arrival
        if (nearestDist < DOCK_THRESHOLD_EXPORT) {
          const ns = prev.stars.find(s => s.id === nearestId);
          if (ns && !ns.explored) {
            newStars = prev.stars.map(s => s.id === nearestId ? { ...s, explored: true } : s);
            starsExplored++;
            const faction = ns.factionId ? prev.factions.find(f => f.id === ns.factionId) : null;
            newLog = [...newLog.slice(-20), `★ Discovered ${ns.name}. ${faction ? faction.name + ' territory.' : 'Unclaimed space.'} [${starsExplored}/${newObjective.starsNeeded} explored]`];

            // Check if objective is revealed
            if (!newObjective.revealed && starsExplored >= newObjective.starsNeeded) {
              const targetStar = prev.stars.find(s => s.id === newObjective.targetStarId);
              newObjective = { ...newObjective, revealed: true };
              if (targetStar) {
                newLog = [...newLog.slice(-20), `▶ SIGNAL TRIANGULATED: Source is at ${targetStar.name}! Set course immediately.`];
              }
            }

            // Check if objective is completed
            if (nearestId === newObjective.targetStarId && newObjective.revealed) {
              newObjective = { ...newObjective, completed: true };
              newLog = [...newLog.slice(-20), `◆ SIGNAL SOURCE FOUND. Mission complete. You have uncovered the truth.`];
            }
          }
        }

        // Auto-dock on autopilot arrival
        if (arrived && nearestId && nearestDist < DOCK_THRESHOLD_EXPORT) {
          const arrStar = prev.stars.find(s => s.id === nearestId);
          if (arrStar) {
            newLog = [...newLog.slice(-20), `Arrived at ${arrStar.name}. Docking...`];
            return {
              ...prev,
              phase: 'docked' as GamePhase,
              ship: dockAtStar(newShip, nearestId),
              stars: newStars,
              nearestStarId: nearestId,
              player: { ...prev.player, fuel: newFuel, starsExplored },
              objective: newObjective,
              tick: newTick,
              log: newLog,
            };
          }
        }

        // Check for encounters (only when moving in hyperspace)
        const encounter = checkForEncounter(newShip, prev.stars, prev.factions, rngRef.current, newTick);

        // Fuel warnings
        if (newFuel < 15 && newFuel > 0 && prev.player.fuel >= 15) {
          newLog = [...newLog.slice(-20), '⚠ FUEL LOW. Dock at nearest star to refuel.'];
        }
        if (newFuel <= 0 && prev.player.fuel > 0) {
          newLog = [...newLog.slice(-20), '⚠ FUEL DEPLETED. You are adrift. Wait for a trader encounter or restart.'];
        }

        return {
          ...prev,
          ship: newShip,
          stars: newStars,
          nearestStarId: nearestId,
          player: { ...prev.player, fuel: newFuel, starsExplored },
          objective: newObjective,
          tick: newTick,
          log: newLog,
          phase: encounter ? 'encounter' : newPhase,
          encounter: encounter ?? prev.encounter,
        };
      });

      animRef.current = requestAnimationFrame(tick);
    };

    animRef.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animRef.current);
      lastTimeRef.current = 0;
    };
  }, [state.phase]);

  return {
    state, setPhase, selectStar, plotCourse, cancelAutopilot,
    dockAtNearestStar, refuelAtStar, repairAtStar, undockFromStar,
    resolveEncounterChoice, newGame,
  };
}
