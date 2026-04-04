import { useGameState } from '../game/state';
import TitleScreen from '../components/TitleScreen';
import StarMap from '../components/StarMap';
import GameHUD from '../components/GameHUD';
import EncounterOverlay from '../components/EncounterOverlay';
import DockOverlay from '../components/DockOverlay';
import { DOCK_THRESHOLD_EXPORT } from '../game/travel';

export default function Index() {
  const {
    state, setPhase, selectStar, plotCourse, cancelAutopilot,
    dockAtNearestStar, refuelAtStar, repairAtStar, undockFromStar,
    resolveEncounterChoice, newGame,
  } = useGameState();

  if (state.phase === 'title') {
    return (
      <TitleScreen
        onNewGame={() => {
          newGame();
          setPhase('galaxy');
        }}
      />
    );
  }

  const selectedStar = state.selectedStarId ? state.stars.find(s => s.id === state.selectedStarId) ?? null : null;
  const nearestStar = state.nearestStarId ? state.stars.find(s => s.id === state.nearestStarId) ?? null : null;
  const nearestDist = nearestStar ? Math.hypot(nearestStar.x - state.ship.x, nearestStar.y - state.ship.y) : Infinity;
  const canDock = nearestDist < DOCK_THRESHOLD_EXPORT && state.phase === 'galaxy';

  const dockedStar = state.ship.dockedAtStarId ? state.stars.find(s => s.id === state.ship.dockedAtStarId) ?? null : null;
  const dockedFaction = dockedStar?.factionId ? state.factions.find(f => f.id === dockedStar.factionId) ?? null : null;

  return (
    <div className="w-full h-screen bg-background relative overflow-hidden">
      <StarMap
        stars={state.stars}
        factions={state.factions}
        ship={state.ship}
        selectedStarId={state.selectedStarId}
        objective={state.objective}
        playerFuel={state.player.fuel}
        onSelectStar={selectStar}
        onPlotCourse={plotCourse}
      />
      <GameHUD
        player={state.player}
        ship={state.ship}
        selectedStar={selectedStar}
        nearestStar={nearestStar}
        factions={state.factions}
        objective={state.objective}
        stars={state.stars}
        log={state.log}
        canDock={canDock}
        onPlotCourse={plotCourse}
        onCancelAutopilot={cancelAutopilot}
        onDock={dockAtNearestStar}
        onDeselect={() => selectStar(null)}
      />
      {state.phase === 'docked' && dockedStar && (
        <DockOverlay
          star={dockedStar}
          faction={dockedFaction}
          player={state.player}
          onRefuel={refuelAtStar}
          onRepair={repairAtStar}
          onUndock={undockFromStar}
        />
      )}
      {state.phase === 'encounter' && state.encounter && (
        <EncounterOverlay
          encounter={state.encounter}
          factions={state.factions}
          onChoice={resolveEncounterChoice}
        />
      )}
    </div>
  );
}
