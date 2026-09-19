// Game context — eliminates prop drilling through component tree
// All game state and actions available via useGame() hook

import { createContext, useContext } from 'react';
import { GameState, useGameState } from './state';
import { CrewRole } from './crew';
import { MineralType } from './planets';
import { MeleeResult } from './melee';
import { TenderServiceId } from './quasispace';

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
  sellCargo: (mineral: MineralType, quantity?: number) => void;
  sellAllCargo: () => void;
  hireCrew: (role: CrewRole) => void;
  buyModule: (moduleId: string) => void;
  acceptJob: (jobId: string) => void;
  abandonJob: (jobId: string) => void;
  startMelee: () => void;
  endMelee: (result: MeleeResult) => void;
  startConversation: () => void;
  chooseConversation: (index: number) => void;
  endConversation: () => void;
  toggleQuestLog: () => void;
  toggleCodex: () => void;
  advanceNarrative: () => void;
  replayBeat: (id: string) => void;
  enterAperture: () => void;
  surfaceAtAperture: (apertureId: string) => void;
  useTenderService: (id: TenderServiceId) => void;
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
  } = useGameState();

  // Dev-only debug bridge: lets automated playtests drive the game directly.
  if (import.meta.env.DEV && typeof window !== 'undefined') {
    (window as unknown as Record<string, unknown>).__game = {
      state,
      actions: {
        setPhase, selectStar, plotCourse, cancelAutopilot,
        dockAtNearestStar, refuelAtStar, repairAtStar, undockFromStar,
        resolveEncounterChoice, sendDistressBeacon, scavengeDebris,
        openPlanetScanner, closePlanetScanner, scanPlanet, minePlanet,
        sellCargo, sellAllCargo, hireCrew, buyModule, acceptJob, abandonJob,
        startMelee, endMelee, startConversation, chooseConversation, endConversation,
        toggleQuestLog, toggleCodex, advanceNarrative, replayBeat,
        enterAperture, surfaceAtAperture, useTenderService, newGame,
      },
    };
  }

  return (
    <GameContext.Provider value={{
      state,
      actions: {
        setPhase, selectStar, plotCourse, cancelAutopilot,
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

