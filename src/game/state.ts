// Game state management

import { useState, useCallback, useRef, useMemo } from 'react';
import { generateGalaxy, StarSystem, Faction } from './galaxy';

export type GamePhase = 'title' | 'galaxy' | 'system' | 'combat' | 'dialogue';

export interface PlayerShip {
  currentStarId: string;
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
  selectedStarId: string | null;
  tick: number;
  log: string[];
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
      currentStarId: startStar.id,
      fuel: 100,
      maxFuel: 100,
      hull: 100,
      maxHull: 100,
      credits: 500,
      cargo: [],
    },
    selectedStarId: null,
    tick: 0,
    log: ['Systems online. Awaiting your command, Captain.'],
  };
}

export function useGameState() {
  const [state, setState] = useState<GameState>(() => createInitialState(DEFAULT_SEED));

  const setPhase = useCallback((phase: GamePhase) => {
    setState(prev => ({ ...prev, phase }));
  }, []);

  const selectStar = useCallback((starId: string | null) => {
    setState(prev => ({ ...prev, selectedStarId: starId }));
  }, []);

  const travelTo = useCallback((starId: string) => {
    setState(prev => {
      const current = prev.stars.find(s => s.id === prev.player.currentStarId)!;
      const target = prev.stars.find(s => s.id === starId)!;
      const dist = Math.hypot(target.x - current.x, target.y - current.y);
      const fuelCost = Math.ceil(dist / 10);

      if (prev.player.fuel < fuelCost) {
        return { ...prev, log: [...prev.log, `Insufficient fuel. Need ${fuelCost}, have ${prev.player.fuel}.`] };
      }

      const newStars = prev.stars.map(s =>
        s.id === starId ? { ...s, explored: true } : s
      );

      const faction = target.factionId ? prev.factions.find(f => f.id === target.factionId) : null;
      const logEntry = faction
        ? `Arrived at ${target.name}. ${faction.name} territory detected.`
        : `Arrived at ${target.name}. Unclaimed space.`;

      return {
        ...prev,
        stars: newStars,
        player: {
          ...prev.player,
          currentStarId: starId,
          fuel: prev.player.fuel - fuelCost,
        },
        selectedStarId: starId,
        tick: prev.tick + 1,
        log: [...prev.log.slice(-20), logEntry],
      };
    });
  }, []);

  const newGame = useCallback((seed?: number) => {
    setState(createInitialState(seed ?? Math.floor(Math.random() * 999999)));
  }, []);

  return { state, setPhase, selectStar, travelTo, newGame };
}
