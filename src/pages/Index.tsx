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
import MeleeArena from '../components/MeleeArena';
import ConversationOverlay from '../components/ConversationOverlay';
import QuestLogOverlay from '../components/QuestLogOverlay';
import CodexOverlay from '../components/CodexOverlay';
import TransmissionOverlay from '../components/TransmissionOverlay';
import QuasispaceOverlay from '../components/QuasispaceOverlay';
import GalaxyBackground from '../components/three/GalaxyBackground';
import EndingOverlay from '../components/EndingOverlay';

function GameView() {
  const { state } = useGame();

  if (state.phase === 'title') return <TitleScreen />;

  if (state.phase === 'game_over') {
    return (
      <div className="w-full h-screen bg-background relative overflow-hidden">
        <GalaxyBackground />
        <StarMap />
        <GameOverOverlay />
      </div>
    );
  }

  return (
    <div className="w-full h-screen bg-background relative overflow-hidden">
      <GalaxyBackground />
      <StarMap />
      <GameHUD />

      {/* Minimap — shrunken & repositioned to top-right under the speed panel,
          keeps the bottom-right reserved for the selected-star/objective panel. */}
      <div className="absolute top-12 right-2 z-20 pointer-events-none">
        <Minimap />
      </div>

      {state.phase === 'docked' && (
        <>
          <DockOverlay />
          {state.showPlanetScanner && <PlanetScanner />}
        </>
      )}
      {state.phase === 'encounter' && state.encounter && <EncounterOverlay />}
      {state.phase === 'quasispace' && <QuasispaceOverlay />}
      {state.phase === 'melee' && state.melee && <MeleeArena />}
      {state.conversation && <ConversationOverlay />}
      <QuestLogOverlay />
      <CodexOverlay />
      <TransmissionOverlay />
      {state.phase === 'epilogue' && <EndingOverlay />}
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
