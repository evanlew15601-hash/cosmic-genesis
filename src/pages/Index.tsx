import { useGameState } from '../game/state';
import TitleScreen from '../components/TitleScreen';
import StarMap from '../components/StarMap';
import GameHUD from '../components/GameHUD';
import EncounterOverlay from '../components/EncounterOverlay';

export default function Index() {
  const { state, setPhase, selectStar, plotCourse, cancelAutopilot, resolveEncounterChoice, newGame } = useGameState();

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

  return (
    <div className="w-full h-screen bg-background relative overflow-hidden">
      <StarMap
        stars={state.stars}
        factions={state.factions}
        ship={state.ship}
        selectedStarId={state.selectedStarId}
        onSelectStar={selectStar}
        onPlotCourse={plotCourse}
      />
      <GameHUD
        player={state.player}
        ship={state.ship}
        selectedStar={selectedStar}
        nearestStar={nearestStar}
        factions={state.factions}
        log={state.log}
        onPlotCourse={plotCourse}
        onCancelAutopilot={cancelAutopilot}
        onDeselect={() => selectStar(null)}
      />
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
