// Docking overlay — UQM starbase-style services at stars
// Refuel, repair, scan planets, and get intel when docked

import { StarSystem, Faction, getStarColor } from '../game/galaxy';
import { PlayerShip } from '../game/state';

interface DockOverlayProps {
  star: StarSystem;
  faction: Faction | null;
  player: PlayerShip;
  onRefuel: () => void;
  onRepair: () => void;
  onScanPlanets: () => void;
  onUndock: () => void;
}

export default function DockOverlay({ star, faction, player, onRefuel, onRepair, onScanPlanets, onUndock }: DockOverlayProps) {
  const fuelCost = 2;
  const repairCost = 3;
  const fuelNeeded = player.maxFuel - player.fuel;
  const hullNeeded = player.maxHull - player.hull;
  const fuelPrice = Math.ceil(fuelNeeded * fuelCost);
  const repairPrice = Math.ceil(hullNeeded * repairCost);
  const canRefuel = fuelNeeded > 0 && player.credits >= fuelCost;
  const canRepair = hullNeeded > 0 && player.credits >= repairCost;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-auto">
      <div className="absolute inset-0 bg-background/70" />

      <div className="relative hud-panel rounded-sm p-4 w-[320px] max-w-[90vw] animate-warp-in">
        {/* Star header */}
        <div className="flex items-center gap-2 mb-3 border-b border-primary/20 pb-2">
          <div
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: getStarColor(star.starClass), boxShadow: `0 0 8px ${getStarColor(star.starClass)}` }}
          />
          <div>
            <h2 className="font-display text-sm tracking-widest text-foreground">{star.name}</h2>
            <p className="font-mono text-[9px] text-muted-foreground">
              {star.starClass.toUpperCase()} CLASS • {star.planets} PLANETS • {Math.round(star.resources * 100)}% RES
            </p>
          </div>
        </div>

        {/* Faction */}
        {faction && (
          <div className="mb-3 font-mono text-[10px]" style={{ color: `hsl(${faction.color})` }}>
            {faction.name} territory — disposition: {faction.disposition > 20 ? 'FRIENDLY' : faction.disposition < -20 ? 'HOSTILE' : 'NEUTRAL'}
          </div>
        )}

        {/* Services */}
        <div className="space-y-2 mb-3">
          <button
            onClick={onRefuel}
            disabled={!canRefuel}
            className={`w-full text-left font-mono text-[11px] px-2 py-1.5 border transition-all ${
              canRefuel ? 'border-primary/40 text-primary hover:bg-primary/10' : 'border-secondary text-muted-foreground/40 cursor-not-allowed'
            }`}
          >
            <div className="flex justify-between">
              <span>▸ REFUEL ({Math.round(fuelNeeded)} units needed)</span>
              <span>{fuelPrice} CR</span>
            </div>
            <div className="text-[9px] text-muted-foreground mt-0.5">
              FUEL: {Math.round(player.fuel)}/{player.maxFuel}
            </div>
          </button>

          <button
            onClick={onRepair}
            disabled={!canRepair}
            className={`w-full text-left font-mono text-[11px] px-2 py-1.5 border transition-all ${
              canRepair ? 'border-accent/40 text-accent hover:bg-accent/10' : 'border-secondary text-muted-foreground/40 cursor-not-allowed'
            }`}
          >
            <div className="flex justify-between">
              <span>▸ REPAIR HULL ({Math.round(hullNeeded)} pts needed)</span>
              <span>{repairPrice} CR</span>
            </div>
            <div className="text-[9px] text-muted-foreground mt-0.5">
              HULL: {Math.round(player.hull)}/{player.maxHull}
            </div>
          </button>

          {/* Planet scanning */}
          {star.planets > 0 && (
            <button
              onClick={onScanPlanets}
              className="w-full text-left font-mono text-[11px] px-2 py-1.5 border border-yellow-500/30 text-yellow-400 hover:bg-yellow-500/10 transition-all"
            >
              <div className="flex justify-between">
                <span>▸ SCAN PLANETS ({star.planets} bodies)</span>
                <span className="text-[9px] text-muted-foreground">MINE ORE</span>
              </div>
              <div className="text-[9px] text-muted-foreground mt-0.5">
                Survey for mineral deposits and extract resources
              </div>
            </button>
          )}
        </div>

        {/* Status */}
        <div className="font-mono text-[9px] text-muted-foreground/60 mb-3 border-t border-primary/10 pt-2">
          CREDITS: {player.credits} • {star.anomaly ? '⚠ ANOMALY DETECTED' : 'STABLE SYSTEM'}
        </div>

        {/* Undock */}
        <button
          onClick={onUndock}
          className="w-full font-display text-[10px] tracking-widest py-1.5 border border-foreground/30 text-foreground hover:bg-foreground/10 transition-all"
        >
          DEPART {star.name.toUpperCase()}
        </button>
      </div>
    </div>
  );
}
