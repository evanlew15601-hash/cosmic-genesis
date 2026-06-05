// Docking overlay — UQM starbase-style with crew hiring, modules, faction dialogue
// Uses GameContext directly (no prop drilling)

import { useGame } from '../game/GameContext';
import { getStarColor } from '../game/galaxy';
import { getFactionDialogue } from '../game/dialogue';
import { getModuleCatalog, getCrewHireCost, getCrewRoleDescription, ALL_CREW_ROLES } from '../game/crew';
import { getModuleEffect } from '../game/crew';
import { getCargoUsed, getSellPrice, getFactionDemand, getDemandLabel } from '../game/cargo';
import { getMineralColor, getMineralValue } from '../game/planets';
import { getManifestUsed } from '../game/jobs';
import { useState } from 'react';
import { toast } from 'sonner';
import Star3D from './three/Star3D';
import Ship3D from './three/Ship3D';

type DockTab = 'services' | 'jobs' | 'trade' | 'crew' | 'modules';

export default function DockOverlay() {
  const { state, actions } = useGame();
  const [tab, setTab] = useState<DockTab>('services');
  const [sellQty, setSellQty] = useState<Record<string, number>>({});

  const star = state.ship.dockedAtStarId ? state.stars.find(s => s.id === state.ship.dockedAtStarId) ?? null : null;
  if (!star) return null;

  const faction = star.factionId ? state.factions.find(f => f.id === star.factionId) ?? null : null;
  const { player } = state;
  const modEffects = getModuleEffect(player.modules);
  const effectiveMaxFuel = player.maxFuel + (modEffects.fuelBonus ?? 0);
  const effectiveMaxHull = player.maxHull + (modEffects.hullBonus ?? 0);
  const effectiveCargoCap = player.cargoCapacity + (modEffects.cargoBonus ?? 0);
  const activeJobs = state.jobs.filter(j => player.activeJobIds.includes(j.id));
  const manifestUnits = getManifestUsed(activeJobs);
  const cargoUsed = getCargoUsed(player.cargo) + manifestUnits;
  const availableJobs = state.jobs.filter(j => j.status === 'available' && j.originStarId === star.id);

  const fuelCost = 2;
  const repairCost = 3;
  const fuelNeeded = effectiveMaxFuel - player.fuel;
  const hullNeeded = effectiveMaxHull - player.hull;
  const fuelPrice = Math.ceil(fuelNeeded * fuelCost);
  const repairPrice = Math.ceil(hullNeeded * repairCost);
  const canRefuel = fuelNeeded > 0 && player.credits >= fuelCost;
  const canRepair = hullNeeded > 0 && player.credits >= repairCost;

  // Faction dialogue
  const dialogue = faction ? getFactionDialogue(faction, state.tick) : null;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-auto">
      <div className="absolute inset-0 bg-background/70" />

      <div className="relative hud-panel rounded-sm p-4 w-[380px] max-w-[90vw] max-h-[85vh] overflow-y-auto animate-warp-in">
        {/* Star header */}
        <div className="flex items-center gap-3 mb-2 border-b border-primary/20 pb-2">
          <Star3D starClass={star.starClass} size={56} />
          <div className="flex-1">
            <h2 className="font-display text-sm tracking-widest text-foreground">{star.name}</h2>
            <p className="font-mono text-[9px] text-muted-foreground">
              {star.starClass.toUpperCase()} CLASS • {star.planets} PLANETS • {Math.round(star.resources * 100)}% RES
            </p>
          </div>
          <Ship3D size={56} />
        </div>

        {/* Recent deliveries — prominent confirmation that jobs were completed */}
        {state.recentDeliveries && state.recentDeliveries.starId === star.id && (
          <div className="mb-3 px-2 py-1.5 border border-accent/60 bg-accent/10 rounded-sm">
            <div className="flex items-center justify-between mb-1">
              <p className="font-display text-[9px] tracking-widest text-accent">
                ◆ DELIVERIES COMPLETED ({state.recentDeliveries.items.length})
              </p>
              <p className="font-mono text-[10px] text-accent">+{state.recentDeliveries.totalCredits} CR</p>
            </div>
            <div className="space-y-0.5">
              {state.recentDeliveries.items.map(d => (
                <p key={d.jobId} className="font-mono text-[9px] text-foreground/80">
                  ▸ {d.cargoQty} {d.cargoType.toUpperCase()} → {d.factionName} <span className="text-accent">+{d.reward} CR</span>
                </p>
              ))}
            </div>
          </div>
        )}

        {/* Faction dialogue — UQM-style greeting */}
        {dialogue && faction && (
          <div className="mb-3 px-2 py-1.5 border-l-2" style={{ borderColor: `hsl(${faction.color})` }}>
            <div className="flex items-center justify-between mb-0.5">
              <p className="font-mono text-[8px] tracking-widest" style={{ color: `hsl(${faction.color})` }}>
                {dialogue.speaker}
              </p>
              <button
                onClick={actions.startConversation}
                className="font-display text-[8px] tracking-widest px-2 py-0.5 border hover:bg-foreground/5 transition-all"
                style={{ borderColor: `hsl(${faction.color} / 0.5)`, color: `hsl(${faction.color})` }}
              >
                ▸ HAIL CAPTAIN
              </button>
            </div>
            <p className="font-body text-[11px] text-foreground/80 italic leading-relaxed">
              "{dialogue.text}"
            </p>
          </div>
        )}

        {/* Tab bar */}
        <div className="flex gap-1 mb-3 flex-wrap">
          {(['services', 'jobs', 'trade', 'crew', 'modules'] as DockTab[]).map(t => {
            const badge = t === 'jobs' ? availableJobs.length : 0;
            return (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`relative font-display text-[9px] tracking-widest px-3 py-1 border transition-all ${
                  tab === t ? 'border-primary/50 text-primary bg-primary/5' : 'border-border/30 text-muted-foreground hover:text-foreground'
                }`}
              >
                {t.toUpperCase()}
                {badge > 0 && (
                  <span className="ml-1 font-mono text-[8px] text-accent">[{badge}]</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Tab content */}
        {tab === 'services' && (
          <div className="space-y-2 mb-3">
            <button onClick={actions.refuelAtStar} disabled={!canRefuel}
              className={`w-full text-left font-mono text-[11px] px-2 py-1.5 border transition-all ${canRefuel ? 'border-primary/40 text-primary hover:bg-primary/10' : 'border-secondary text-muted-foreground/40 cursor-not-allowed'}`}>
              <div className="flex justify-between"><span>▸ REFUEL ({Math.round(fuelNeeded)} units)</span><span>{fuelPrice} CR</span></div>
              <div className="text-[9px] text-muted-foreground mt-0.5">FUEL: {Math.round(player.fuel)}/{effectiveMaxFuel}</div>
            </button>
            <button onClick={actions.repairAtStar} disabled={!canRepair}
              className={`w-full text-left font-mono text-[11px] px-2 py-1.5 border transition-all ${canRepair ? 'border-accent/40 text-accent hover:bg-accent/10' : 'border-secondary text-muted-foreground/40 cursor-not-allowed'}`}>
              <div className="flex justify-between"><span>▸ REPAIR ({Math.round(hullNeeded)} pts)</span><span>{repairPrice} CR</span></div>
              <div className="text-[9px] text-muted-foreground mt-0.5">HULL: {Math.round(player.hull)}/{effectiveMaxHull}</div>
            </button>
            {star.planets > 0 && (
              <button onClick={actions.openPlanetScanner}
                className="w-full text-left font-mono text-[11px] px-2 py-1.5 border border-yellow-500/30 text-yellow-400 hover:bg-yellow-500/10 transition-all">
                <div className="flex justify-between"><span>▸ SCAN PLANETS ({star.planets} bodies)</span><span className="text-[9px] text-muted-foreground">MINE ORE</span></div>
              </button>
            )}
          </div>
        )}

        {tab === 'jobs' && (
          <div className="space-y-2 mb-3">
            {/* Active manifests */}
            {activeJobs.length > 0 && (
              <>
                <p className="font-mono text-[8px] text-muted-foreground/60">ACTIVE MANIFESTS ({manifestUnits} units locked)</p>
                {activeJobs.map(j => {
                  const dest = state.stars.find(s => s.id === j.destStarId);
                  const issuer = state.factions.find(f => f.id === j.factionId);
                  const isHere = j.destStarId === star.id;
                  return (
                    <div key={j.id} className="border border-accent/30 bg-accent/5 px-2 py-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] text-accent">
                          {j.cargoQty} {j.cargoType.toUpperCase()} → {dest?.name ?? '???'}
                        </span>
                        <span className="font-mono text-[9px] text-foreground/60">{j.reward} CR</span>
                      </div>
                      <div className="flex items-center justify-between mt-0.5">
                        <span className="font-mono text-[8px]" style={{ color: issuer ? `hsl(${issuer.color})` : undefined }}>
                          {issuer?.name ?? 'Client'}
                        </span>
                        <div className="flex gap-1">
                          {!isHere && dest && (
                            <button onClick={() => { actions.plotCourse(j.destStarId); toast.success(`Course set: ${dest.name}`); }}
                              className="font-display text-[8px] tracking-widest px-1.5 py-0.5 border border-primary/40 text-primary hover:bg-primary/10">
                              PLOT
                            </button>
                          )}
                          <button onClick={() => { actions.abandonJob(j.id); toast.error(`Manifest jettisoned`); }}
                            className="font-display text-[8px] tracking-widest px-1.5 py-0.5 border border-destructive/40 text-destructive hover:bg-destructive/10">
                            ABANDON
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div className="h-px bg-border/20 my-2" />
              </>
            )}

            <p className="font-mono text-[8px] text-muted-foreground/60">
              {faction ? `${faction.name.toUpperCase()} JOB BOARD` : 'NO JOBS POSTED HERE'}
            </p>
            {availableJobs.length === 0 ? (
              <p className="font-mono text-[10px] text-muted-foreground/40 text-center py-3">
                {faction ? 'No contracts posted. Check back later.' : 'Independent station — no faction work.'}
              </p>
            ) : (
              availableJobs.map(j => {
                const dest = state.stars.find(s => s.id === j.destStarId);
                const destFaction = dest?.factionId ? state.factions.find(f => f.id === dest.factionId) : null;
                const dist = dest ? Math.hypot(dest.x - star.x, dest.y - star.y) : 0;
                const free = effectiveCargoCap - cargoUsed;
                const canAccept = free >= j.cargoQty;
                return (
                  <div key={j.id} className={`border px-2 py-1.5 ${canAccept ? 'border-border/30 hover:border-primary/40' : 'border-destructive/20'}`}>
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="font-mono text-[10px] text-foreground/80">
                        {j.cargoQty} {j.cargoType.toUpperCase()} → {dest?.name ?? '???'}
                      </span>
                      <span className="font-mono text-[10px] text-accent">{j.reward} CR</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[8px] text-muted-foreground">
                        {Math.round(dist)} ly
                        {destFaction && <span style={{ color: `hsl(${destFaction.color})` }}> • {destFaction.name}</span>}
                        {dest && !dest.explored && <span className="text-yellow-500/70"> • UNCHARTED</span>}
                      </span>
                      <button onClick={() => { actions.acceptJob(j.id); toast.success(`Accepted: deliver to ${dest?.name}`); }}
                        disabled={!canAccept}
                        className={`font-display text-[8px] tracking-widest px-2 py-0.5 border transition-all ${
                          canAccept ? 'border-primary/40 text-primary hover:bg-primary/10' : 'border-destructive/30 text-destructive/40 cursor-not-allowed'
                        }`}>
                        {canAccept ? 'ACCEPT' : 'NO SPACE'}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'trade' && (
          <div className="space-y-1.5 mb-3">
            <div className="flex items-center justify-between mb-1">
              <p className="font-mono text-[8px] text-muted-foreground/60">CARGO HOLD ({cargoUsed}/{effectiveCargoCap})</p>
              <p className="font-mono text-[8px] text-muted-foreground/60">
                {faction ? `${faction.name.toUpperCase()} MARKET` : 'INDEPENDENT BROKER (0.7x BASE)'}
              </p>
            </div>

            {player.cargo.length === 0 ? (
              <p className="font-mono text-[10px] text-muted-foreground/40 text-center py-4">Cargo hold empty. Mine planets to acquire minerals.</p>
            ) : (
              <>
                {player.cargo.map(item => {
                  const price = getSellPrice(item.type, faction);
                  const qty = Math.max(1, Math.min(item.quantity, sellQty[item.type] ?? item.quantity));
                  const total = price * qty;
                  const stackTotal = price * item.quantity;
                  const demand = faction ? getFactionDemand(faction.id, item.type) : 1;
                  const dem = getDemandLabel(demand);
                  const colorHsl = getMineralColor(item.type);
                  const setQ = (n: number) => setSellQty(s => ({ ...s, [item.type]: Math.max(1, Math.min(item.quantity, Math.floor(n))) }));
                  // Best buyer hint — highest-paying faction across the galaxy for this mineral
                  let best: { name: string; color: string; price: number } | null = null;
                  for (const f of state.factions) {
                    const p = getSellPrice(item.type, f);
                    if (!best || p > best.price) best = { name: f.name, color: f.color, price: p };
                  }
                  const baseVal = getMineralValue(item.type);
                  const margin = price - baseVal;
                  const isHere = best && faction && best.name === faction.name;
                  return (
                    <div key={item.type} className="border border-border/30 px-2 py-1.5">
                      <div className="flex items-center justify-between mb-0.5">
                        <div className="flex items-center gap-1.5">
                          <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: `hsl(${colorHsl})` }} />
                          <span className="font-mono text-[10px] text-foreground/80 uppercase">{item.type}</span>
                          <span className="font-mono text-[9px] text-muted-foreground">×{item.quantity}</span>
                        </div>
                        {faction && (
                          <span className="font-mono text-[8px]" style={{ color: dem.color }}>{dem.label}</span>
                        )}
                      </div>
                      <div className="font-mono text-[9px] text-muted-foreground mb-0.5">
                        {price} CR/u
                        <span className={margin >= 0 ? 'text-accent ml-1' : 'text-destructive ml-1'}>
                          ({margin >= 0 ? '+' : ''}{margin} vs base {baseVal})
                        </span>
                        <span className="ml-1">• stack {stackTotal} CR</span>
                      </div>
                      {best && (
                        <div className="font-mono text-[8px] mb-1">
                          <span className="text-muted-foreground/70">BEST: </span>
                          <span style={{ color: `hsl(${best.color})` }}>{best.name}</span>
                          <span className="text-muted-foreground/70"> @ {best.price} CR</span>
                          {isHere && <span className="text-accent ml-1">◆ HERE</span>}
                        </div>
                      )}
                      <div className="flex items-center gap-1">
                        <button onClick={() => setQ(qty - 10)} disabled={qty <= 1}
                          className="font-mono text-[10px] w-6 h-6 border border-border/40 text-foreground/70 hover:bg-primary/10 disabled:opacity-30">−10</button>
                        <button onClick={() => setQ(qty - 1)} disabled={qty <= 1}
                          className="font-mono text-[12px] w-6 h-6 border border-border/40 text-foreground/70 hover:bg-primary/10 disabled:opacity-30">−</button>
                        <input
                          type="number" min={1} max={item.quantity} value={qty}
                          onChange={e => setQ(Number(e.target.value) || 1)}
                          className="flex-1 h-6 bg-background/40 border border-border/40 text-center font-mono text-[10px] text-foreground/90 focus:outline-none focus:border-primary/50"
                        />
                        <button onClick={() => setQ(qty + 1)} disabled={qty >= item.quantity}
                          className="font-mono text-[12px] w-6 h-6 border border-border/40 text-foreground/70 hover:bg-primary/10 disabled:opacity-30">+</button>
                        <button onClick={() => setQ(qty + 10)} disabled={qty >= item.quantity}
                          className="font-mono text-[10px] w-6 h-6 border border-border/40 text-foreground/70 hover:bg-primary/10 disabled:opacity-30">+10</button>
                        <button onClick={() => setQ(item.quantity)}
                          className="font-mono text-[9px] px-1.5 h-6 border border-border/40 text-foreground/70 hover:bg-primary/10">MAX</button>
                      </div>
                      <div className="flex items-center justify-between mt-1">
                        <span className="font-mono text-[10px] text-accent">SELL {qty} → {total} CR</span>
                        <button onClick={() => {
                          actions.sellCargo(item.type, qty);
                          setSellQty(s => { const n = { ...s }; delete n[item.type]; return n; });
                          toast.success(`Sold ${qty} ${item.type.toUpperCase()}`, {
                            description: `${price} CR/unit • +${total} CR`,
                          });
                        }}
                          className="font-display text-[8px] tracking-widest px-2 py-0.5 border border-accent/40 text-accent hover:bg-accent/10 transition-all">
                          SELL
                        </button>
                      </div>
                    </div>
                  );
                })}
                <button onClick={() => {
                  const lines = player.cargo.map(it => {
                    const p = getSellPrice(it.type, faction);
                    return { name: it.type, qty: it.quantity, price: p, total: p * it.quantity };
                  });
                  const grand = lines.reduce((s, l) => s + l.total, 0);
                  const units = lines.reduce((s, l) => s + l.qty, 0);
                  actions.sellAllCargo();
                  setSellQty({});
                  toast.success(`Sold ${units} units → +${grand} CR`, {
                    description: lines.map(l => `${l.qty} ${l.name} @ ${l.price} = ${l.total}`).join(' • '),
                  });
                }}
                  className="w-full font-display text-[9px] tracking-widest py-1.5 border border-primary/40 text-primary hover:bg-primary/10 transition-all mt-2">
                  ▸ SELL ALL CARGO
                </button>
              </>
            )}

            {faction && (
              <p className="font-mono text-[7px] text-muted-foreground/40 leading-relaxed mt-2">
                Prices reflect {faction.name}'s demand and disposition ({faction.disposition > 0 ? '+' : ''}{faction.disposition}). Friendlier factions pay more.
              </p>
            )}
          </div>
        )}

        {tab === 'crew' && (
          <div className="space-y-1.5 mb-3">
            <p className="font-mono text-[8px] text-muted-foreground/60 mb-1">CREW ({player.crew.length}/5)</p>
            {player.crew.map(c => (
              <div key={c.name} className="flex items-center justify-between px-2 py-1 border border-border/20">
                <div>
                  <span className="font-mono text-[10px] text-foreground/80">{c.name}</span>
                  <span className="font-mono text-[8px] text-muted-foreground ml-2">{c.role.toUpperCase()}</span>
                </div>
                <span className="font-mono text-[8px] text-primary">★{(c.skill * 100).toFixed(0)}%</span>
              </div>
            ))}
            {player.crew.length < 5 && (
              <>
                <div className="h-px bg-border/20 my-2" />
                <p className="font-mono text-[8px] text-muted-foreground/60">AVAILABLE FOR HIRE</p>
                {ALL_CREW_ROLES.filter(r => !player.crew.some(c => c.role === r)).map(role => {
                  const cost = getCrewHireCost(role);
                  const canAfford = player.credits >= cost;
                  return (
                    <button key={role} onClick={() => actions.hireCrew(role)} disabled={!canAfford}
                      className={`w-full text-left px-2 py-1 border transition-all ${canAfford ? 'border-primary/30 hover:bg-primary/5 text-foreground/70' : 'border-border/10 text-muted-foreground/30 cursor-not-allowed'}`}>
                      <div className="flex justify-between">
                        <span className="font-mono text-[10px] uppercase">{role}</span>
                        <span className="font-mono text-[9px]">{cost} CR</span>
                      </div>
                      <p className="font-mono text-[8px] text-muted-foreground">{getCrewRoleDescription(role)}</p>
                    </button>
                  );
                })}
              </>
            )}
          </div>
        )}

        {tab === 'modules' && (
          <div className="space-y-1.5 mb-3">
            {player.modules.length > 0 && (
              <>
                <p className="font-mono text-[8px] text-muted-foreground/60 mb-1">INSTALLED</p>
                {player.modules.map(m => (
                  <div key={m.id} className="flex items-center justify-between px-2 py-1 border border-primary/20 bg-primary/5">
                    <span className="font-mono text-[10px] text-primary">{m.name}</span>
                    <span className="font-mono text-[8px] text-muted-foreground">T{m.tier}</span>
                  </div>
                ))}
                <div className="h-px bg-border/20 my-2" />
              </>
            )}
            <p className="font-mono text-[8px] text-muted-foreground/60">AVAILABLE</p>
            {getModuleCatalog().filter(m => !player.modules.some(pm => pm.id === m.id)).map(mod => {
              const canAfford = player.credits >= mod.cost;
              const hasBetter = player.modules.some(pm => pm.type === mod.type && pm.tier >= mod.tier);
              return (
                <button key={mod.id} onClick={() => actions.buyModule(mod.id)} disabled={!canAfford || hasBetter}
                  className={`w-full text-left px-2 py-1 border transition-all ${canAfford && !hasBetter ? 'border-accent/30 hover:bg-accent/5 text-foreground/70' : 'border-border/10 text-muted-foreground/30 cursor-not-allowed'}`}>
                  <div className="flex justify-between">
                    <span className="font-mono text-[10px]">{mod.name} <span className="text-muted-foreground">T{mod.tier}</span></span>
                    <span className="font-mono text-[9px]">{mod.cost} CR</span>
                  </div>
                  <p className="font-mono text-[8px] text-muted-foreground">
                    {mod.effect.thrustBonus ? `+${mod.effect.thrustBonus * 100}% thrust` : ''}
                    {mod.effect.hullBonus ? `+${mod.effect.hullBonus} max hull` : ''}
                    {mod.effect.fuelBonus ? `+${mod.effect.fuelBonus} max fuel` : ''}
                    {mod.effect.miningYield ? `${mod.effect.miningYield}x mining yield` : ''}
                    {mod.effect.scanRange ? `+scan range` : ''}
                    {mod.effect.cargoBonus ? `+${mod.effect.cargoBonus} cargo capacity` : ''}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {/* Status */}
        <div className="font-mono text-[9px] text-muted-foreground/60 mb-3 border-t border-primary/10 pt-2">
          CREDITS: {player.credits} • CARGO: {cargoUsed}/{effectiveCargoCap} • CREW: {player.crew.length}/5
        </div>

        <button onClick={actions.undockFromStar}
          className="w-full font-display text-[10px] tracking-widest py-1.5 border border-foreground/30 text-foreground hover:bg-foreground/10 transition-all">
          DEPART {star.name.toUpperCase()}
        </button>
      </div>
    </div>
  );
}
