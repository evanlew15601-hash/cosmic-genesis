// Index — game root. Uses GameContext to eliminate prop drilling.

import { GameProvider, useGame } from '../game/GameContext';
import TitleScreen from '../components/TitleScreen';
import StarMap from '../components/StarMap';
import GameHUD from '../components/GameHUD';
import Minimap from '../components/Minimap';
import EncounterOverlay from '../components/EncounterOverlay';
import DockOverlay from '../components/DockOverlay';
import PlanetScanner from '../components/PlanetScanner';
import GameOverOverlay from '../components/GameOverOverlay';

function GameView() {
  const { state } = useGame();

  if (state.phase === 'title') return <TitleScreen />;

  if (state.phase === 'game_over') {
    return (
      <div className="w-full h-screen bg-background relative overflow-hidden">
        <StarMap />
        <GameOverOverlay />
      </div>
    );
  }

  return (
    <div className="w-full h-screen bg-background relative overflow-hidden">
      <StarMap />
      <GameHUD />

      <div className="absolute bottom-2 right-2 z-20 pointer-events-none">
        <Minimap />
      </div>

      {state.phase === 'docked' && (
        <>
          <DockOverlay />
          {state.showPlanetScanner && <PlanetScanner />}
        </>
      )}
      {state.phase === 'encounter' && state.encounter && <EncounterOverlay />}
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
