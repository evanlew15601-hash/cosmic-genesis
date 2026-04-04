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
  const faction = nearestStar?.factionId ? factions.find(f => f.id === nearestStar.factionId) : null;
  const selectedFaction = selectedStar?.factionId ? factions.find(f => f.id === selectedStar.factionId) : null;

  const fuelCost = selectedStar ? calcFuelCost(ship.x, ship.y, selectedStar.x, selectedStar.y) : 0;
  const canAffordTrip = player.fuel >= fuelCost;

  // Objective display
  const targetStar = objective.revealed ? stars.find(s => s.id === objective.targetStarId) : null;

  return (
    <div className="absolute inset-0 pointer-events-none z-10 flex flex-col">
      {/* Top bar */}
      <div className="flex justify-between items-start p-2 gap-2">
        {/* Ship status */}
        <div className="hud-panel rounded-sm px-2 py-1.5 pointer-events-auto">
          <div className="flex items-center gap-3">
            <HudBar label="FUEL" value={player.fuel} max={player.maxFuel} color="hsl(187, 80%, 48%)" critical={player.fuel < 15} />
            <HudBar label="HULL" value={player.hull} max={player.maxHull} color="hsl(140, 60%, 45%)" critical={player.hull < 25} />
            <div className="font-mono text-[10px] text-muted-foreground">
              ◈{player.credits}
            </div>
          </div>
        </div>

        {/* Speed + heading + autopilot */}
        <div className="hud-panel rounded-sm px-2 py-1.5 pointer-events-auto text-right">
          <div className="flex items-center gap-3">
            <div>
              <p className="font-mono text-[9px] text-muted-foreground">SPD</p>
              <p className="font-display text-xs text-primary">{Math.round(speed * 100)}%</p>
            </div>
            <div>
              <p className="font-mono text-[9px] text-muted-foreground">HDG</p>
              <p className="font-display text-xs text-foreground">
                {Math.round(((ship.heading * 180 / Math.PI) + 360) % 360)}°
              </p>
            </div>
            {ship.autopilot && (
              <button
                onClick={onCancelAutopilot}
                className="font-display text-[9px] tracking-widest text-primary border border-primary/40 px-1.5 py-0.5 hover:bg-primary/10"
              >
                AUTO
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Objective tracker */}
      <div className="absolute top-12 left-2">
        <div className="hud-panel rounded-sm px-2 py-1 pointer-events-auto">
          <p className="font-mono text-[9px] text-muted-foreground">MISSION</p>
          {objective.completed ? (
            <p className="font-mono text-[10px] text-accent">◆ SIGNAL SOURCE FOUND</p>
          ) : objective.revealed && targetStar ? (
            <p className="font-mono text-[10px] text-primary">
              ▸ Reach {targetStar.name} ({calcFuelCost(ship.x, ship.y, targetStar.x, targetStar.y)} fuel)
            </p>
          ) : (
            <p className="font-mono text-[10px] text-foreground/60">
              Explore stars: {player.starsExplored}/{objective.starsNeeded}
            </p>
          )}
        </div>
      </div>

      {/* Nearest star + dock prompt */}
      {nearestStar && (
        <div className="absolute top-12 left-1/2 -translate-x-1/2">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: getStarColor(nearestStar.starClass) }} />
            <p className="font-display text-[10px] tracking-widest text-foreground/50">
              {nearestStar.name}
              {faction && <span style={{ color: `hsl(${faction.color})` }}> — {faction.name}</span>}
            </p>
            {canDock && (
              <button
                onClick={onDock}
                className="font-display text-[9px] tracking-widest text-accent border border-accent/40 px-1.5 py-0.5 hover:bg-accent/10 pointer-events-auto animate-pulse"
              >
                [E] DOCK
              </button>
            )}
          </div>
        </div>
      )}

      {/* Selected star panel */}
      {selectedStar && (
        <div className="absolute bottom-14 left-2 right-2 sm:left-auto sm:right-2 sm:w-56 hud-panel rounded-sm p-2 pointer-events-auto animate-warp-in">
          <button onClick={onDeselect} className="absolute top-1 right-1.5 font-mono text-[10px] text-muted-foreground hover:text-foreground">✕</button>

          <div className="flex items-center gap-1.5 mb-1">
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: getStarColor(selectedStar.starClass), boxShadow: `0 0 6px ${getStarColor(selectedStar.starClass)}` }} />
            <span className="font-display text-xs tracking-wider text-foreground">{selectedStar.name}</span>
            {selectedStar.id === objective.targetStarId && objective.revealed && (
              <span className="font-mono text-[9px] text-accent">◆ TARGET</span>
            )}
          </div>

          <div className="font-mono text-[10px] text-muted-foreground space-y-0.5 mb-2">
            <p>{selectedStar.starClass.toUpperCase()} • {selectedStar.planets}P • {Math.round(selectedStar.resources * 100)}% RES</p>
            {selectedFaction && <p style={{ color: `hsl(${selectedFaction.color})` }}>{selectedFaction.name}</p>}
            <p className={canAffordTrip ? 'text-foreground/70' : 'text-destructive'}>
              FUEL COST: {fuelCost} (have {Math.round(player.fuel)})
            </p>
          </div>

          <button
            onClick={() => onPlotCourse(selectedStar.id)}
            disabled={!canAffordTrip}
            className={`w-full font-display text-[10px] tracking-widest py-1.5 border transition-all ${
              canAffordTrip
                ? 'border-primary text-primary hover:bg-primary/10 box-glow'
                : 'border-destructive/50 text-destructive/50 cursor-not-allowed'
            }`}
          >
            {canAffordTrip ? `SET COURSE (${fuelCost} FUEL)` : 'INSUFFICIENT FUEL'}
          </button>
        </div>
      )}

      {/* Log */}
      <div className="mt-auto p-2">
        <div className="hud-panel rounded-sm px-2 py-1 pointer-events-auto">
          {log.slice(-3).map((entry, i) => (
            <p key={i} className={`font-mono text-[9px] ${i === Math.min(2, log.length - 1) ? 'text-primary' : 'text-muted-foreground/50'}`}>
              › {entry}
            </p>
          ))}
        </div>
      </div>

      {/* Controls */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2">
        <p className="font-mono text-[8px] text-muted-foreground/30 tracking-widest">
          W THRUST • A/D STEER • E DOCK • CLICK STAR → COURSE • ESC CANCEL
        </p>
      </div>
    </div>
  );
}

function HudBar({ label, value, max, color, critical }: { label: string; value: number; max: number; color: string; critical?: boolean }) {
  const pct = (value / max) * 100;
  return (
    <div className={`min-w-[70px] ${critical ? 'animate-pulse' : ''}`}>
      <div className="flex justify-between font-mono text-[9px]">
        <span className={critical ? 'text-destructive' : 'text-muted-foreground'}>{label}</span>
        <span className={critical ? 'text-destructive' : 'text-foreground'}>{Math.round(value)}</span>
      </div>
      <div className="h-1 bg-secondary rounded-full overflow-hidden mt-0.5">
        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, backgroundColor: critical ? 'hsl(0, 70%, 50%)' : color }} />
      </div>
    </div>
  );
}
