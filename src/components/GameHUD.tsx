// GameHUD — minimal cockpit overlay with crew indicators (uses GameContext)

import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { getStarColor } from '../game/galaxy';
import { getSpeedFraction, calcFuelCost, DOCK_THRESHOLD_EXPORT } from '../game/travel';
import { useGame } from '../game/GameContext';
import { getModuleEffect } from '../game/crew';
import { getCargoUsed } from '../game/cargo';
import { getManifestUsed } from '../game/jobs';
import { APERTURE_ENTRY_RADIUS, apertureCycle, nearestAperture } from '../game/quasispace';
import { pressureLabel } from '../game/war';

export default function GameHUD() {
  const { state, actions } = useGame();
  const { player, ship, stars, factions, objective, log, nearestStarId } = state;

  // Toast deliveries when the docking transition produces a recentDeliveries payload
  const lastDeliveryTickRef = useRef<number | null>(null);
  useEffect(() => {
    const rd = state.recentDeliveries;
    if (!rd) { lastDeliveryTickRef.current = null; return; }
    if (lastDeliveryTickRef.current === rd.tick) return;
    lastDeliveryTickRef.current = rd.tick;
    const summary = rd.items.map(d => `${d.cargoQty} ${d.cargoType}`).join(', ');
    toast.success(`◆ Delivered ${rd.items.length} job${rd.items.length > 1 ? 's' : ''}: +${rd.totalCredits} CR`, {
      description: summary,
    });
  }, [state.recentDeliveries]);


  const modEffects = getModuleEffect(player.modules);
  const effectiveMaxFuel = player.maxFuel + (modEffects.fuelBonus ?? 0);
  const effectiveMaxHull = player.maxHull + (modEffects.hullBonus ?? 0);
  const effectiveCargoCap = player.cargoCapacity + (modEffects.cargoBonus ?? 0);
  const activeJobs = state.jobs.filter(j => player.activeJobIds.includes(j.id));
  const manifestUnits = getManifestUsed(activeJobs);
  const cargoUsed = getCargoUsed(player.cargo) + manifestUnits;

  const selectedStar = state.selectedStarId ? stars.find(s => s.id === state.selectedStarId) ?? null : null;
  const nearestStar = nearestStarId ? stars.find(s => s.id === nearestStarId) ?? null : null;
  const nearestDist = nearestStar ? Math.hypot(nearestStar.x - ship.x, nearestStar.y - ship.y) : Infinity;
  const canDock = nearestDist < DOCK_THRESHOLD_EXPORT && state.phase === 'galaxy';

  const speed = getSpeedFraction(ship);
  const selectedFaction = selectedStar?.factionId ? factions.find(f => f.id === selectedStar.factionId) : null;
  const fuelCost = selectedStar ? calcFuelCost(ship.x, ship.y, selectedStar.x, selectedStar.y) : 0;
  const canAffordTrip = player.fuel >= fuelCost;
  const targetStar = objective.revealed ? stars.find(s => s.id === objective.targetStarId) : null;

  const isAdrift = player.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 5;
  const canBeacon = isAdrift && !state.distressBeaconCooldown;
  const canScavenge = state.nearbyDebris;

  // Nearest quasispace aperture — prompt when in range and open.
  const nearAp = nearestAperture(state.apertures, ship.x, ship.y);
  const apCycle = nearAp ? apertureCycle(nearAp.aperture, state.tick) : null;
  const apInRange = !!nearAp && nearAp.dist <= APERTURE_ENTRY_RADIUS;
  const apCanEnter = apInRange && !!apCycle?.open && state.phase === 'galaxy';
  const apNearby = !!nearAp && nearAp.dist < 90;
  const latestWarEvent = state.war.events[0] ?? null;

  return (
    <div className="absolute inset-0 pointer-events-none z-10 flex flex-col">
      {/* Top bar */}
      <div className="flex justify-between items-start p-2 gap-2">
        <div className="hud-panel rounded-sm px-2 py-1 pointer-events-auto flex items-center gap-3">
          <HudBar label="FUEL" value={player.fuel} max={effectiveMaxFuel} color="hsl(var(--primary))" critical={player.fuel < 15} />
          <HudBar label="HULL" value={player.hull} max={effectiveMaxHull} color="hsl(140, 60%, 45%)" critical={player.hull < 25} />
          <span className="font-mono text-[10px] text-muted-foreground">◈{player.credits}</span>
          <span className={`font-mono text-[9px] ${cargoUsed >= effectiveCargoCap ? 'text-destructive animate-pulse' : 'text-foreground/60'}`}
                title={player.cargo.map(c => `${c.quantity} ${c.type}`).join(', ') || 'Empty'}>
            ▣{cargoUsed}/{effectiveCargoCap}
          </span>
          {/* Crew indicator */}
          <span className="font-mono text-[9px] text-foreground/40" title={player.crew.map(c => `${c.name} (${c.role})`).join(', ')}>
            👤{player.crew.length}
          </span>
        </div>

        <div className="hud-panel rounded-sm px-2 py-1 pointer-events-auto flex items-center gap-2">
          <span className="font-mono text-[9px] text-muted-foreground">{Math.round(speed * 100)}%</span>
          <span className="font-mono text-[9px] text-foreground/50">{Math.round(((ship.heading * 180 / Math.PI) + 360) % 360)}°</span>
          {ship.autopilot && (
            <button onClick={actions.cancelAutopilot} className="font-display text-[8px] tracking-widest text-primary border border-primary/30 px-1 hover:bg-primary/10">AUTO</button>
          )}
        </div>
      </div>

      {/* Mission */}
      <div className="absolute top-10 left-2 flex gap-1.5">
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
        <button onClick={actions.toggleQuestLog}
          className="hud-panel rounded-sm px-2 py-1 pointer-events-auto text-left hover:bg-primary/10 transition-colors"
          title="Open quest log [J]">
          <p className="font-mono text-[8px] text-muted-foreground/60">QUEST [J]</p>
          <p className="font-mono text-[9px] text-primary">
            ◈ {state.quest.echoFactionIds.length}/{state.quest.echoesRequired}E
            <span className="text-foreground/40 mx-1">·</span>
            {state.quest.shards}/{state.quest.shardsRequired}S
          </p>
        </button>
        <button onClick={actions.toggleCodex}
          className="hud-panel rounded-sm px-2 py-1 pointer-events-auto text-left hover:bg-accent/10 transition-colors"
          title="Open codex [K]">
          <p className="font-mono text-[8px] text-muted-foreground/60">CODEX [K]</p>
          <p className="font-mono text-[9px] text-accent">◉ {state.codexUnlocked.size}</p>
        </button>
      </div>

      {/* Active manifests */}
      {activeJobs.length > 0 && (
        <div className="absolute top-10 left-56 hud-panel rounded-sm px-2 py-1 pointer-events-auto max-w-[200px]">
          <p className="font-mono text-[8px] text-muted-foreground/60">MANIFESTS ({activeJobs.length})</p>
          {activeJobs.slice(0, 3).map(j => {
            const dest = stars.find(s => s.id === j.destStarId);
            const dockedHere = ship.dockedAtStarId === j.destStarId;
            const closeToDest = !dockedHere && nearestStarId === j.destStarId && nearestDist < DOCK_THRESHOLD_EXPORT;
            const deliverHere = dockedHere || closeToDest;
            return (
              <button key={j.id} onClick={() => actions.plotCourse(j.destStarId)}
                className={`block w-full text-left font-mono text-[9px] truncate ${deliverHere ? 'text-accent animate-pulse' : 'text-accent/80 hover:text-primary'}`}
                title={`Deliver ${j.cargoQty} ${j.cargoType} for ${j.reward} CR`}>
                {deliverHere ? '◆ DELIVER HERE: ' : '▸ '}{dest?.name ?? '???'} ({j.cargoQty} {j.cargoType})
              </button>
            );
          })}
        </div>
      )}

      {/* Dock prompt */}
      {canDock && nearestStar && (
        <div className="absolute top-10 left-1/2 -translate-x-1/2">
          <button onClick={actions.dockAtNearestStar}
            className="hud-panel rounded-sm px-3 py-1 pointer-events-auto font-display text-[9px] tracking-widest text-accent border-accent/40 hover:bg-accent/10 animate-pulse">
            [E] DOCK AT {nearestStar.name.toUpperCase()}
          </button>
        </div>
      )}

      {/* Adrift */}
      {isAdrift && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1">
          <p className="font-mono text-[10px] text-destructive animate-pulse tracking-widest">⚠ ADRIFT — NO FUEL</p>
          {canBeacon && (
            <button onClick={actions.sendDistressBeacon}
              className="hud-panel rounded-sm px-3 py-1 pointer-events-auto font-display text-[9px] tracking-widest text-yellow-400 border-yellow-500/40 hover:bg-yellow-500/10">
              [B] SEND DISTRESS BEACON
            </button>
          )}
          {state.distressBeaconCooldown && <p className="font-mono text-[8px] text-muted-foreground">Beacon active... awaiting response</p>}
        </div>
      )}

      {/* Scavenge */}
      {canScavenge && !isAdrift && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2">
          <button onClick={actions.scavengeDebris}
            className="hud-panel rounded-sm px-3 py-1 pointer-events-auto font-display text-[9px] tracking-widest text-yellow-300 border-yellow-400/30 hover:bg-yellow-400/10">
            [F] SCAVENGE DEBRIS
          </button>
        </div>
      )}

      {/* Aperture proximity / entry */}
      {apNearby && !isAdrift && (
        <div className="absolute top-28 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1">
          {apCanEnter ? (
            <button onClick={actions.enterAperture}
              className="hud-panel rounded-sm px-3 py-1 pointer-events-auto font-display text-[9px] tracking-widest text-[hsl(165_80%_70%)] border-[hsl(165_70%_50%)]/40 hover:bg-[hsl(165_70%_50%)]/10 animate-pulse">
              [X] ENTER APERTURE {nearAp!.aperture.code}
            </button>
          ) : (
            <p className="font-mono text-[9px] text-[hsl(165_50%_65%)]/60">
              ◍ {nearAp!.aperture.code} {apCycle?.open ? `open — ${Math.round(nearAp!.dist)} units off` : `shut — reopens in ${Math.ceil((apCycle?.ticksToFlip ?? 0) / 60)}s`}
            </p>
          )}
        </div>
      )}

      {/* Reach timeline ticker */}
      {latestWarEvent && (
        <div className="absolute bottom-24 left-2 hud-panel rounded-sm px-2 py-1 pointer-events-auto max-w-[280px]">
          <p className="font-mono text-[8px] text-muted-foreground/60">
            REACH DISPATCH · SOURCE WATCH: {pressureLabel(state.war.sourcePressure)}
          </p>
          <p className="font-mono text-[9px] text-foreground/60 leading-snug">{latestWarEvent.text}</p>
        </div>
      )}


      {/* Selected star */}
      {selectedStar && (
        <div className="absolute bottom-12 right-2 w-48 hud-panel rounded-sm p-2 pointer-events-auto animate-warp-in">
          <button onClick={() => actions.selectStar(null)} className="absolute top-1 right-1.5 font-mono text-[9px] text-muted-foreground hover:text-foreground">✕</button>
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
          <button onClick={() => actions.plotCourse(selectedStar.id)} disabled={!canAffordTrip}
            className={`w-full font-display text-[9px] tracking-widest py-1 border transition-all ${
              canAffordTrip ? 'border-primary/50 text-primary hover:bg-primary/10' : 'border-destructive/30 text-destructive/40 cursor-not-allowed'}`}>
            {canAffordTrip ? 'SET COURSE' : 'NO FUEL'}
          </button>
        </div>
      )}

      {/* Log */}
      <div className="mt-auto p-2">
        <div className="hud-panel rounded-sm px-2 py-1 pointer-events-auto max-w-md">
          {log.slice(-2).map((entry, i) => (
            <p key={i} className={`font-mono text-[9px] ${i === Math.min(1, log.length - 1) ? 'text-primary/80' : 'text-muted-foreground/40'}`}>› {entry}</p>
          ))}
        </div>
      </div>

      {/* Controls */}
      <div className="absolute bottom-1 left-1/2 -translate-x-1/2">
        <p className="font-mono text-[7px] text-muted-foreground/20 tracking-widest">
          W THRUST • A/D STEER • E DOCK • X APERTURE • F SCAVENGE • B BEACON • J QUESTS • K CODEX • CLICK STAR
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
