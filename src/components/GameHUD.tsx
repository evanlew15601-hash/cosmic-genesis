import { StarSystem, Faction, getStarColor } from '../game/galaxy';
import { PlayerShip } from '../game/state';

interface GameHUDProps {
  player: PlayerShip;
  selectedStar: StarSystem | null;
  playerStar: StarSystem;
  factions: Faction[];
  log: string[];
  onTravel: (id: string) => void;
  onDeselect: () => void;
}

export default function GameHUD({ player, selectedStar, playerStar, factions, log, onTravel, onDeselect }: GameHUDProps) {
  const canTravel = selectedStar && selectedStar.id !== player.currentStarId &&
    playerStar.connections.includes(selectedStar.id);
  const fuelCost = selectedStar && selectedStar.id !== player.currentStarId
    ? Math.ceil(Math.hypot(selectedStar.x - playerStar.x, selectedStar.y - playerStar.y) / 10)
    : 0;
  const hasEnoughFuel = player.fuel >= fuelCost;
  const faction = selectedStar?.factionId ? factions.find(f => f.id === selectedStar.factionId) : null;

  return (
    <div className="absolute inset-0 pointer-events-none z-10 flex flex-col">
      {/* Top HUD */}
      <div className="flex justify-between items-start p-3 gap-2">
        {/* Player status */}
        <div className="hud-panel rounded-sm px-3 py-2 pointer-events-auto min-w-[160px]">
          <p className="font-display text-[10px] tracking-widest text-primary mb-2">SHIP STATUS</p>
          <HudBar label="FUEL" value={player.fuel} max={player.maxFuel} color="hsl(187, 80%, 48%)" />
          <HudBar label="HULL" value={player.hull} max={player.maxHull} color="hsl(140, 60%, 45%)" />
          <p className="font-mono text-[10px] text-muted-foreground mt-1">
            ◈ {player.credits} CR
          </p>
        </div>

        {/* Current location */}
        <div className="hud-panel rounded-sm px-3 py-2 pointer-events-auto text-right">
          <p className="font-display text-[10px] tracking-widest text-muted-foreground">LOCATION</p>
          <p className="font-display text-sm text-primary text-glow">{playerStar.name}</p>
          <p className="font-mono text-[10px] text-muted-foreground">
            {playerStar.planets} planets • {playerStar.starClass.toUpperCase()}
          </p>
        </div>
      </div>

      {/* Selected star panel */}
      {selectedStar && selectedStar.id !== player.currentStarId && (
        <div className="absolute bottom-16 left-3 right-3 sm:left-auto sm:right-3 sm:w-72 hud-panel rounded-sm p-3 pointer-events-auto animate-warp-in">
          <button
            onClick={onDeselect}
            className="absolute top-2 right-2 font-mono text-xs text-muted-foreground hover:text-foreground"
          >
            ✕
          </button>

          <div className="flex items-center gap-2 mb-2">
            <div
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: getStarColor(selectedStar.starClass), boxShadow: `0 0 8px ${getStarColor(selectedStar.starClass)}` }}
            />
            <h3 className="font-display text-sm tracking-wider text-foreground">{selectedStar.name}</h3>
          </div>

          <div className="space-y-1 text-[11px] font-mono text-muted-foreground mb-3">
            <p>Class: <span className="text-foreground">{selectedStar.starClass.toUpperCase()}</span></p>
            <p>Planets: <span className="text-foreground">{selectedStar.planets}</span></p>
            <p>Resources: <span className="text-foreground">{Math.round(selectedStar.resources * 100)}%</span></p>
            {selectedStar.anomaly && <p className="text-accent">⚠ Anomaly detected</p>}
            {faction && (
              <p>Territory: <span style={{ color: `hsl(${faction.color})` }}>{faction.name}</span></p>
            )}
            {selectedStar.explored ? (
              <p className="text-faction-friendly">✓ Explored</p>
            ) : (
              <p className="text-faction-neutral">○ Unexplored</p>
            )}
          </div>

          {canTravel && (
            <button
              onClick={() => onTravel(selectedStar.id)}
              disabled={!hasEnoughFuel}
              className={`
                w-full font-display text-xs tracking-widest py-2 border transition-all
                ${hasEnoughFuel
                  ? 'border-primary text-primary hover:bg-primary/10 box-glow'
                  : 'border-destructive/50 text-destructive/50 cursor-not-allowed'}
              `}
            >
              TRAVEL ({fuelCost} FUEL)
            </button>
          )}
          {!canTravel && selectedStar.id !== player.currentStarId && (
            <p className="font-mono text-[10px] text-destructive/70 text-center">No direct route</p>
          )}
        </div>
      )}

      {/* Log */}
      <div className="mt-auto p-3">
        <div className="hud-panel rounded-sm px-3 py-2 pointer-events-auto max-h-24 overflow-y-auto">
          {log.slice(-5).map((entry, i) => (
            <p key={i} className={`font-mono text-[10px] ${i === log.length - 1 ? 'text-primary' : 'text-muted-foreground/60'}`}>
              › {entry}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

function HudBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = (value / max) * 100;
  return (
    <div className="mb-1">
      <div className="flex justify-between font-mono text-[10px]">
        <span className="text-muted-foreground">{label}</span>
        <span className="text-foreground">{value}/{max}</span>
      </div>
      <div className="h-1 bg-secondary rounded-full overflow-hidden mt-0.5">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}
