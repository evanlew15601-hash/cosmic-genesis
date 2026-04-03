// Game state management — now with real-time travel and encounters

import { useState, useCallback, useRef, useEffect } from 'react';
import { generateGalaxy, StarSystem, Faction } from './galaxy';
import { ShipPhysics, createShipPhysics, tickShipPhysics, setCourse, cancelCourse, getSpeedFraction } from './travel';
import { Encounter, EncounterOutcome, checkForEncounter, resolveEncounter } from './encounters';
import { SeededRandom } from '../engine/random';

export type GamePhase = 'title' | 'galaxy' | 'encounter' | 'system' | 'combat' | 'dialogue';

export interface PlayerShip {
  fuel: number;
  maxFuel: number;
  hull: number;
  maxHull: number;
  credits: number;
  cargo: { name: string; quantity: number }[];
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
  tick: number;
  log: string[];
  keysDown: Set<string>;
}

const DEFAULT_SEED = 42;

function createInitialState(seed: number): GameState {
  const { stars, factions } = generateGalaxy(seed);
  const startStar = stars.find(s => s.explored) || stars[0];

  return {
    phase: 'title',
    seed,
    stars,
    factions,
    player: {
      fuel: 100,
      maxFuel: 100,
      hull: 100,
      maxHull: 100,
      credits: 500,
      cargo: [],
    },
    ship: createShipPhysics(startStar.x, startStar.y),
    nearestStarId: startStar.id,
    selectedStarId: null,
    encounter: null,
    tick: 0,
    log: ['Systems online. Thrusters ready. You are free to navigate, Captain.'],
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

  // Set autopilot course to a star
  const plotCourse = useCallback((starId: string) => {
    setState(prev => {
      const target = prev.stars.find(s => s.id === starId);
      if (!target) return prev;
      const dist = Math.hypot(target.x - prev.ship.x, target.y - prev.ship.y);
      const estFuel = Math.ceil(dist * 0.08);
      
      return {
        ...prev,
        ship: setCourse(prev.ship, target.x, target.y),
        selectedStarId: starId,
        log: [...prev.log.slice(-20), `Course set: ${target.name}. Est. fuel: ${estFuel}. Engaging autopilot.`],
      };
    });
  }, []);

  const cancelAutopilot = useCallback(() => {
    setState(prev => ({
      ...prev,
      ship: cancelCourse(prev.ship),
      log: [...prev.log.slice(-20), 'Autopilot disengaged. Manual control.'],
    }));
  }, []);

  // Resolve encounter choice
  const resolveEncounterChoice = useCallback((choiceIndex: number) => {
    setState(prev => {
      if (!prev.encounter) return prev;
      const outcome = resolveEncounter(prev.encounter, choiceIndex, rngRef.current, prev.player.credits);
      
      // Apply outcome
      const newFuel = Math.max(0, Math.min(prev.player.maxFuel, prev.player.fuel + outcome.fuelDelta));
      const newHull = Math.max(0, Math.min(prev.player.maxHull, prev.player.hull + outcome.hullDelta));
      const newCredits = Math.max(0, prev.player.credits + outcome.creditsDelta);

      // Update faction disposition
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

  // Keyboard input for manual ship control
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.key.toLowerCase());
      if (e.key === 'Escape') {
        cancelAutopilot();
      }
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
  }, [cancelAutopilot]);

  // Game loop — runs physics, encounters, world updates
  useEffect(() => {
    if (state.phase !== 'galaxy') return;

    const tick = (timestamp: number) => {
      if (!lastTimeRef.current) lastTimeRef.current = timestamp;
      const rawDt = (timestamp - lastTimeRef.current) / 1000;
      lastTimeRef.current = timestamp;
      const dt = Math.min(rawDt, 0.05); // cap at 50ms

      setState(prev => {
        if (prev.phase !== 'galaxy') return prev;
        
        const keys = keysRef.current;
        const thrustInput = keys.has('w') || keys.has('arrowup');
        const leftInput = keys.has('a') || keys.has('arrowleft');
        const rightInput = keys.has('d') || keys.has('arrowright');
        const turnInput = (rightInput ? 1 : 0) - (leftInput ? 1 : 0);

        // Tick physics
        const { ship: newShip, fuelUsed, arrived } = tickShipPhysics(
          prev.ship, dt, prev.player.fuel,
          thrustInput || prev.ship.autopilot, turnInput
        );

        let newFuel = Math.max(0, prev.player.fuel - fuelUsed);
        let newLog = prev.log;
        let newStars = prev.stars;
        const newTick = prev.tick + 1;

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

        // Mark stars explored when close
        if (nearestDist < 12) {
          const ns = prev.stars.find(s => s.id === nearestId);
          if (ns && !ns.explored) {
            newStars = prev.stars.map(s => s.id === nearestId ? { ...s, explored: true } : s);
            const faction = ns.factionId ? prev.factions.find(f => f.id === ns.factionId) : null;
            const logEntry = faction
              ? `Discovered ${ns.name}. ${faction.name} territory.`
              : `Discovered ${ns.name}. Unclaimed space.`;
            newLog = [...newLog.slice(-20), logEntry];
          }
        }

        // Arrival log
        if (arrived && prev.selectedStarId) {
          const arrStar = prev.stars.find(s => s.id === prev.selectedStarId);
          if (arrStar) {
            newLog = [...newLog.slice(-20), `Arrived at ${arrStar.name}. Engines idle.`];
          }
        }

        // Check for encounters — adapted from UQM's check_hyperspace_encounter
        const encounter = checkForEncounter(newShip, prev.stars, prev.factions, rngRef.current, newTick);

        // Fuel warning
        if (newFuel < 15 && newFuel > 0 && prev.player.fuel >= 15) {
          newLog = [...newLog.slice(-20), '⚠ FUEL CRITICAL. Find a trader or station.'];
        }
        if (newFuel <= 0 && prev.player.fuel > 0) {
          newLog = [...newLog.slice(-20), '⚠ FUEL DEPLETED. You are adrift.'];
        }

        // Hull death
        if (prev.player.hull <= 0) {
          newLog = [...newLog.slice(-20), 'Hull breach. Systems failing...'];
        }

        return {
          ...prev,
          ship: newShip,
          stars: newStars,
          nearestStarId: nearestId,
          player: { ...prev.player, fuel: newFuel },
          tick: newTick,
          log: newLog,
          phase: encounter ? 'encounter' : prev.phase,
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

  return { state, setPhase, selectStar, plotCourse, cancelAutopilot, resolveEncounterChoice, newGame };
}
