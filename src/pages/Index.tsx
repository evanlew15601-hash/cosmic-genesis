// Index — game root. Uses GameContext to eliminate prop drilling.

import { GameProvider, useGame } from '../game/GameContext';
import TitleScreen from '../components/TitleScreen';
import StarMap from '../components/StarMap';
import GameHUD from '../components/GameHUD';
import Minimap from '../components/Minimap';
import EncounterOverlay from '../components/EncounterOverlay';
import DockOverlay from '../components/DockOverlay';

function GameView() {
  const { state, actions } = useGame();

  if (state.phase === 'title') {
    return (
      <TitleScreen
        onNewGame={() => {
          actions.newGame();
          actions.setPhase('galaxy');
        }}
      />
    );
  }

  const dockedStar = state.ship.dockedAtStarId ? state.stars.find(s => s.id === state.ship.dockedAtStarId) ?? null : null;
  const dockedFaction = dockedStar?.factionId ? state.factions.find(f => f.id === dockedStar.factionId) ?? null : null;

  return (
    <div className="w-full h-screen bg-background relative overflow-hidden">
      <StarMap />
      <GameHUD />

      {/* Minimap — bottom-right corner */}
      <div className="absolute bottom-2 right-2 z-20 pointer-events-none">
        <Minimap />
      </div>

      {state.phase === 'docked' && dockedStar && (
        <DockOverlay
          star={dockedStar}
          faction={dockedFaction}
          player={state.player}
          onRefuel={actions.refuelAtStar}
          onRepair={actions.repairAtStar}
          onUndock={actions.undockFromStar}
        />
      )}
      {state.phase === 'encounter' && state.encounter && (
        <EncounterOverlay
          encounter={state.encounter}
          factions={state.factions}
          onChoice={actions.resolveEncounterChoice}
        />
      )}
    </div>
  );
}

export default function Index() {
  return (
    <GameProvider>
      <GameView />
    </GameProvider>
  );
}
