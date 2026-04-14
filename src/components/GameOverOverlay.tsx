// Game Over overlay — hull destroyed, mission failed

import { useGame } from '../game/GameContext';

export default function GameOverOverlay() {
  const { state, actions } = useGame();

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 animate-warp-in">
      <div className="text-center max-w-md mx-4">
        <div className="mb-6">
          <h2 className="font-display text-4xl tracking-widest text-destructive animate-pulse mb-2">
            HULL BREACH
          </h2>
          <div className="h-px w-32 mx-auto bg-gradient-to-r from-transparent via-destructive to-transparent" />
        </div>

        <p className="font-body text-sm text-foreground/70 leading-relaxed mb-2">
          Your vessel has been destroyed. The void claims another traveler.
        </p>
        <p className="font-mono text-[10px] text-muted-foreground mb-8">
          Stars explored: {state.player.starsExplored} • Credits earned: {state.player.credits} • Crew lost: {state.player.crew.length}
        </p>

        <div className="space-y-2">
          <button
            onClick={() => { actions.newGame(); actions.setPhase('galaxy'); }}
            className="font-display text-sm tracking-[0.3em] px-10 py-3 border border-primary/50 text-primary hover:bg-primary/10 transition-all min-w-[240px]"
          >
            NEW VOYAGE
          </button>
          <button
            onClick={() => actions.setPhase('title')}
            className="font-display text-sm tracking-[0.3em] px-10 py-3 border border-border/50 text-foreground/50 hover:text-foreground hover:border-foreground/30 transition-all min-w-[240px] block mx-auto"
          >
            TITLE SCREEN
          </button>
        </div>
      </div>
    </div>
  );
}
