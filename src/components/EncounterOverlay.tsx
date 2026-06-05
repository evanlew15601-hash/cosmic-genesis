// Encounter overlay — uses GameContext directly (no prop drilling)

import { useGame } from '../game/GameContext';
import Ship3D from './three/Ship3D';

export default function EncounterOverlay() {
  const { state, actions } = useGame();
  const encounter = state.encounter;
  if (!encounter) return null;

  const faction = encounter.factionId ? state.factions.find(f => f.id === encounter.factionId) : null;
  const isHostile = encounter.type === 'ambush';

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-warp-in">
      <div className="max-w-lg w-full mx-4 border border-primary/30 bg-background/95 p-6">
        <div className="flex items-center gap-3 mb-4">
          {isHostile ? (
            <Ship3D kind="enemy" size={72} />
          ) : (
            <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          )}
          <h2 className="font-display text-lg tracking-widest text-primary text-glow uppercase">
            {encounter.title}
          </h2>
        </div>

        {faction && (
          <div className="mb-3">
            <span
              className="font-mono text-[10px] tracking-widest px-2 py-0.5 border"
              style={{ color: `hsl(${faction.color})`, borderColor: `hsl(${faction.color} / 0.3)` }}
            >
              {faction.name.toUpperCase()}
            </span>
          </div>
        )}

        <p className="font-body text-sm text-foreground/90 leading-relaxed mb-6">
          {encounter.description}
        </p>

        {/* Crew intel — gunner bonus shown */}
        {state.player.crew.some(c => c.role === 'gunner') && encounter.type === 'ambush' && (
          <div className="mb-4 px-2 py-1 border border-accent/20 bg-accent/5">
            <p className="font-mono text-[9px] text-accent">
              ★ GUNNER ABOARD — Combat outcomes improved
            </p>
          </div>
        )}

        <div className="h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent mb-4" />

        <div className="space-y-2">
          {encounter.choices.map((choice, i) => {
            // Intercept FIGHT on ambush encounters → real-time melee arena
            const isCombat = encounter.type === 'ambush' && choice.verb === 'FIGHT';
            return (
              <button
                key={i}
                onClick={() => isCombat ? actions.startMelee() : actions.resolveEncounterChoice(i)}
                className="w-full text-left px-4 py-3 border border-border/50 hover:border-primary/60 hover:bg-primary/5 transition-all duration-200 group"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-display text-xs tracking-widest text-primary/80 group-hover:text-primary mr-3">
                      [{choice.verb}{isCombat ? ' — REAL-TIME' : ''}]
                    </span>
                    <span className="font-body text-sm text-foreground/80 group-hover:text-foreground">
                      {choice.label}
                    </span>
                  </div>
                  {choice.risk > 0 && !isCombat && (
                    <span className={`font-mono text-[10px] ${
                      choice.risk > 0.3 ? 'text-destructive' : choice.risk > 0.15 ? 'text-yellow-500' : 'text-muted-foreground'
                    }`}>
                      RISK: {Math.round(choice.risk * 100)}%
                    </span>
                  )}
                  {isCombat && (
                    <span className="font-mono text-[10px] text-accent">PILOT IT</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <p className="font-mono text-[9px] text-muted-foreground/50 mt-4 text-center tracking-widest">
          CHOOSE YOUR ACTION — CONSEQUENCES ARE PERMANENT
        </p>
      </div>
    </div>
  );
}
