import { useGameState } from '../game/state';
import TitleScreen from '../components/TitleScreen';
import StarMap from '../components/StarMap';
import GameHUD from '../components/GameHUD';

export default function Index() {
  const { state, setPhase, selectStar, travelTo, newGame } = useGameState();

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

  const playerStar = state.stars.find(s => s.id === state.player.currentStarId)!;
  const selectedStar = state.selectedStarId ? state.stars.find(s => s.id === state.selectedStarId) ?? null : null;

  return (
    <div className="w-full h-screen bg-background relative overflow-hidden">
      <StarMap
        stars={state.stars}
        factions={state.factions}
        playerStarId={state.player.currentStarId}
        selectedStarId={state.selectedStarId}
        onSelectStar={selectStar}
        onTravel={travelTo}
      />
      <GameHUD
        player={state.player}
        selectedStar={selectedStar}
        playerStar={playerStar}
        factions={state.factions}
        log={state.log}
        onTravel={travelTo}
        onDeselect={() => selectStar(null)}
      />
    </div>
  );
}
