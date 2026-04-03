import { StarSystem, Faction, getStarColor } from '../game/galaxy';
import { PlayerShip } from '../game/state';
import { ShipPhysics, getSpeedFraction } from '../game/travel';

interface GameHUDProps {
  player: PlayerShip;
  ship: ShipPhysics;
  selectedStar: StarSystem | null;
  nearestStar: StarSystem | null;
  factions: Faction[];
  log: string[];
  onPlotCourse: (id: string) => void;
  onCancelAutopilot: () => void;
  onDeselect: () => void;
}

export default function GameHUD({ player, ship, selectedStar, nearestStar, factions, log, onPlotCourse, onCancelAutopilot, onDeselect }: GameHUDProps) {
  const speed = getSpeedFraction(ship);
  const faction = nearestStar?.factionId ? factions.find(f => f.id === nearestStar.factionId) : null;
  const selectedFaction = selectedStar?.factionId ? factions.find(f => f.id === selectedStar.factionId) : null;

  const distToSelected = selectedStar
    ? Math.hypot(selectedStar.x - ship.x, selectedStar.y - ship.y)
    : 0;
  const estFuel = Math.ceil(distToSelected * 0.08);

  return (
    <div className="absolute inset-0 pointer-events-none z-10 flex flex-col">
      {/* Top bar — minimal cockpit style */}
      <div className="flex justify-between items-start p-2 gap-2">
        {/* Ship status — compact */}
        <div className="hud-panel rounded-sm px-2 py-1.5 pointer-events-auto">
          <div className="flex items-center gap-3">
            <HudBar label="FUEL" value={player.fuel} max={player.maxFuel} color="hsl(187, 80%, 48%)" />
            <HudBar label="HULL" value={player.hull} max={player.maxHull} color="hsl(140, 60%, 45%)" />
            <div className="font-mono text-[10px] text-muted-foreground">
              ◈{player.credits}
            </div>
          </div>
        </div>

        {/* Speed + heading */}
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

      {/* Nearest star label — always visible */}
      {nearestStar && (
        <div className="absolute top-12 left-1/2 -translate-x-1/2">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: getStarColor(nearestStar.starClass) }} />
            <p className="font-display text-[10px] tracking-widest text-foreground/50">
              {nearestStar.name}
              {faction && <span style={{ color: `hsl(${faction.color})` }}> — {faction.name}</span>}
            </p>
          </div>
        </div>
      )}

      {/* Selected star — course plotting */}
      {selectedStar && (
        <div className="absolute bottom-14 left-2 right-2 sm:left-auto sm:right-2 sm:w-56 hud-panel rounded-sm p-2 pointer-events-auto animate-warp-in">
          <button
            onClick={onDeselect}
            className="absolute top-1 right-1.5 font-mono text-[10px] text-muted-foreground hover:text-foreground"
          >
            ✕
          </button>

          <div className="flex items-center gap-1.5 mb-1">
            <div
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: getStarColor(selectedStar.starClass), boxShadow: `0 0 6px ${getStarColor(selectedStar.starClass)}` }}
            />
            <span className="font-display text-xs tracking-wider text-foreground">{selectedStar.name}</span>
          </div>

          <div className="font-mono text-[10px] text-muted-foreground space-y-0.5 mb-2">
            <p>{selectedStar.starClass.toUpperCase()} • {selectedStar.planets}P • {Math.round(selectedStar.resources * 100)}% RES</p>
            {selectedStar.anomaly && <p className="text-accent">⚠ ANOMALY</p>}
            {selectedFaction && <p style={{ color: `hsl(${selectedFaction.color})` }}>{selectedFaction.name}</p>}
            <p>DIST: {Math.round(distToSelected)} • FUEL EST: {estFuel}</p>
          </div>

          <button
            onClick={() => onPlotCourse(selectedStar.id)}
            disabled={player.fuel < estFuel}
            className={`
              w-full font-display text-[10px] tracking-widest py-1.5 border transition-all
              ${player.fuel >= estFuel
                ? 'border-primary text-primary hover:bg-primary/10 box-glow'
                : 'border-destructive/50 text-destructive/50 cursor-not-allowed'}
            `}
          >
            SET COURSE ({estFuel} FUEL)
          </button>
        </div>
      )}

      {/* Log — bottom strip */}
      <div className="mt-auto p-2">
        <div className="hud-panel rounded-sm px-2 py-1 pointer-events-auto">
          {log.slice(-3).map((entry, i) => (
            <p key={i} className={`font-mono text-[9px] ${i === Math.min(2, log.length - 1) ? 'text-primary' : 'text-muted-foreground/50'}`}>
              › {entry}
            </p>
          ))}
        </div>
      </div>

      {/* Controls hint */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2">
        <p className="font-mono text-[8px] text-muted-foreground/30 tracking-widest">
          W/↑ THRUST • A/D STEER • CLICK STAR TO PLOT COURSE • ESC CANCEL
        </p>
      </div>
    </div>
  );
}

function HudBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = (value / max) * 100;
  return (
    <div className="min-w-[70px]">
      <div className="flex justify-between font-mono text-[9px]">
        <span className="text-muted-foreground">{label}</span>
        <span className="text-foreground">{Math.round(value)}</span>
      </div>
      <div className="h-1 bg-secondary rounded-full overflow-hidden mt-0.5">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}
