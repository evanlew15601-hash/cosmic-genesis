import { StarSystem, Faction, getStarColor } from '../game/galaxy';
import { PlayerShip, GameObjective } from '../game/state';
import { ShipPhysics, getSpeedFraction, calcFuelCost } from '../game/travel';

interface GameHUDProps {
  player: PlayerShip;
  ship: ShipPhysics;
  selectedStar: StarSystem | null;
  nearestStar: StarSystem | null;
  factions: Faction[];
  objective: GameObjective;
  stars: StarSystem[];
  log: string[];
  canDock: boolean;
  onPlotCourse: (id: string) => void;
  onCancelAutopilot: () => void;
  onDock: () => void;
  onDeselect: () => void;
}

export default function GameHUD({
  player, ship, selectedStar, nearestStar, factions, objective, stars, log,
  canDock, onPlotCourse, onCancelAutopilot, onDock, onDeselect,
}: GameHUDProps) {
  const speed = getSpeedFraction(ship);
  const selectedFaction = selectedStar?.factionId ? factions.find(f => f.id === selectedStar.factionId) : null;
  const fuelCost = selectedStar ? calcFuelCost(ship.x, ship.y, selectedStar.x, selectedStar.y) : 0;
  const canAffordTrip = player.fuel >= fuelCost;
  const targetStar = objective.revealed ? stars.find(s => s.id === objective.targetStarId) : null;

  return (
    <div className="absolute inset-0 pointer-events-none z-10 flex flex-col">
      {/* Top bar — compact */}
      <div className="flex justify-between items-start p-2 gap-2">
        <div className="hud-panel rounded-sm px-2 py-1 pointer-events-auto flex items-center gap-3">
          <HudBar label="FUEL" value={player.fuel} max={player.maxFuel} color="hsl(var(--primary))" critical={player.fuel < 15} />
          <HudBar label="HULL" value={player.hull} max={player.maxHull} color="hsl(140, 60%, 45%)" critical={player.hull < 25} />
          <span className="font-mono text-[10px] text-muted-foreground">◈{player.credits}</span>
        </div>

        <div className="hud-panel rounded-sm px-2 py-1 pointer-events-auto flex items-center gap-2">
          <span className="font-mono text-[9px] text-muted-foreground">{Math.round(speed * 100)}%</span>
          <span className="font-mono text-[9px] text-foreground/50">{Math.round(((ship.heading * 180 / Math.PI) + 360) % 360)}°</span>
          {ship.autopilot && (
            <button onClick={onCancelAutopilot} className="font-display text-[8px] tracking-widest text-primary border border-primary/30 px-1 hover:bg-primary/10">
              AUTO
            </button>
          )}
        </div>
      </div>

      {/* Mission — top left, below status */}
      <div className="absolute top-10 left-2">
        <div className="hud-panel rounded-sm px-2 py-1 pointer-events-auto">
          <p className="font-mono text-[8px] text-muted-foreground/60">MISSION</p>
          {objective.completed ? (
            <p className="font-mono text-[9px] text-accent">◆ COMPLETE</p>
          ) : objective.revealed && targetStar ? (
            <p className="font-mono text-[9px] text-primary">▸ {targetStar.name}</p>
          ) : (
            <p className="font-mono text-[9px] text-foreground/50">{player.starsExplored}/{objective.starsNeeded} explored</p>
          )}
        </div>
      </div>

      {/* Dock prompt — center top */}
      {canDock && nearestStar && (
        <div className="absolute top-10 left-1/2 -translate-x-1/2">
          <button
            onClick={onDock}
            className="hud-panel rounded-sm px-3 py-1 pointer-events-auto font-display text-[9px] tracking-widest text-accent border-accent/40 hover:bg-accent/10 animate-pulse"
          >
            [E] DOCK AT {nearestStar.name.toUpperCase()}
          </button>
        </div>
      )}

      {/* Selected star — bottom right, minimal */}
      {selectedStar && (
        <div className="absolute bottom-12 right-2 w-48 hud-panel rounded-sm p-2 pointer-events-auto animate-warp-in">
          <button onClick={onDeselect} className="absolute top-1 right-1.5 font-mono text-[9px] text-muted-foreground hover:text-foreground">✕</button>
          <div className="flex items-center gap-1.5 mb-1">
            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: getStarColor(selectedStar.starClass) }} />
            <span className="font-display text-[10px] tracking-wider text-foreground">{selectedStar.name}</span>
          </div>
          <p className="font-mono text-[9px] text-muted-foreground mb-1">
            {selectedStar.starClass.toUpperCase()} • {selectedStar.planets}P
            {selectedFaction && <span style={{ color: `hsl(${selectedFaction.color})` }}> • {selectedFaction.name}</span>}
          </p>
          <p className={`font-mono text-[9px] mb-1.5 ${canAffordTrip ? 'text-foreground/60' : 'text-destructive'}`}>
            FUEL: {fuelCost} (have {Math.round(player.fuel)})
          </p>
          <button
            onClick={() => onPlotCourse(selectedStar.id)}
            disabled={!canAffordTrip}
            className={`w-full font-display text-[9px] tracking-widest py-1 border transition-all ${
              canAffordTrip
                ? 'border-primary/50 text-primary hover:bg-primary/10'
                : 'border-destructive/30 text-destructive/40 cursor-not-allowed'
            }`}
          >
            {canAffordTrip ? 'SET COURSE' : 'NO FUEL'}
          </button>
        </div>
      )}

      {/* Log — bottom, last 2 entries only */}
      <div className="mt-auto p-2">
        <div className="hud-panel rounded-sm px-2 py-1 pointer-events-auto max-w-md">
          {log.slice(-2).map((entry, i) => (
            <p key={i} className={`font-mono text-[9px] ${i === Math.min(1, log.length - 1) ? 'text-primary/80' : 'text-muted-foreground/40'}`}>
              › {entry}
            </p>
          ))}
        </div>
      </div>

      {/* Controls hint — very subtle */}
      <div className="absolute bottom-1 left-1/2 -translate-x-1/2">
        <p className="font-mono text-[7px] text-muted-foreground/20 tracking-widest">
          W THRUST • A/D STEER • E DOCK • CLICK STAR • DBL-CLICK COURSE
        </p>
      </div>
    </div>
  );
}

function HudBar({ label, value, max, color, critical }: { label: string; value: number; max: number; color: string; critical?: boolean }) {
  const pct = (value / max) * 100;
  return (
    <div className={`min-w-[60px] ${critical ? 'animate-pulse' : ''}`}>
      <div className="flex justify-between font-mono text-[8px]">
        <span className={critical ? 'text-destructive' : 'text-muted-foreground'}>{label}</span>
        <span className={critical ? 'text-destructive' : 'text-foreground/70'}>{Math.round(value)}</span>
      </div>
      <div className="h-[3px] bg-secondary rounded-full overflow-hidden mt-0.5">
        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, backgroundColor: critical ? 'hsl(0, 70%, 50%)' : color }} />
      </div>
    </div>
  );
}
