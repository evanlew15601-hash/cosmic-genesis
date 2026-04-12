// Game context — eliminates prop drilling through component tree
// All game state and actions available via useGame() hook

import { createContext, useContext } from 'react';
import { GameState, useGameState } from './state';

interface GameActions {
  setPhase: (phase: GameState['phase']) => void;
  selectStar: (id: string | null) => void;
  plotCourse: (id: string) => void;
  cancelAutopilot: () => void;
  dockAtNearestStar: () => void;
  refuelAtStar: () => void;
  repairAtStar: () => void;
  undockFromStar: () => void;
  resolveEncounterChoice: (index: number) => void;
  sendDistressBeacon: () => void;
  scavengeDebris: () => void;
  openPlanetScanner: () => void;
  closePlanetScanner: () => void;
  scanPlanet: (planetId: string) => void;
  minePlanet: (planetId: string, mineralIndex: number) => void;
  newGame: (seed?: number) => void;
}

interface GameContextValue {
  state: GameState;
  actions: GameActions;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const {
    state, setPhase, selectStar, plotCourse, cancelAutopilot,
    dockAtNearestStar, refuelAtStar, repairAtStar, undockFromStar,
    resolveEncounterChoice, sendDistressBeacon, scavengeDebris,
    openPlanetScanner, closePlanetScanner, scanPlanet, minePlanet,
    newGame,
  } = useGameState();

  return (
    <GameContext.Provider value={{
      state,
      actions: {
        setPhase, selectStar, plotCourse, cancelAutopilot,
        dockAtNearestStar, refuelAtStar, repairAtStar, undockFromStar,
        resolveEncounterChoice, sendDistressBeacon, scavengeDebris,
        openPlanetScanner, closePlanetScanner, scanPlanet, minePlanet,
        newGame,
      },
    }}>
      {children}
    </GameContext.Provider>
  );
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used within GameProvider');
  return ctx;
}
