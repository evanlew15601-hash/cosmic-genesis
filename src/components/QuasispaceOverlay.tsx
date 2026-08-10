// QuasispaceOverlay — the Quiet Side.
//
// Presentation deliberately unlike the star map: no grid, no factions, no
// distances. A slow standing wave across the whole screen (the "carrier floor"),
// a list of apertures you can surface at, and the Tender's shop.

import { useEffect, useMemo, useRef } from 'react';
import { useGame } from '../game/GameContext';
import {
  TENDER_CHART_COST, TENDER_CHART_STARS, TENDER_FUEL_RATE, TENDER_HULL_RATE,
  TENDER_SERVICES, knownExits, rankedExits, ExitPurpose,
} from '../game/quasispace';
import { QUEST_STAGES, deriveStage } from '../game/quest';
import { getModuleEffect } from '../game/crew';
import { QUASI_TRANSIT_TICKS } from '../game/state';

const PURPOSE_COLOR: Record<ExitPurpose, string> = {
  source: 'text-accent',
  echo: 'text-primary',
  dig: 'text-[hsl(45_70%_60%)]',
  frontier: 'text-foreground/60',
  none: 'text-foreground/30',
};


/** Slow, wide standing wave — the floor you are parked on. */
function CarrierFloor() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const hsl = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '187 80% 48%';
    let raf = 0;
    let t = 0;

    const draw = () => {
      const w = (canvas.width = canvas.offsetWidth * 2);
      const h = (canvas.height = canvas.offsetHeight * 2);
      ctx.clearRect(0, 0, w, h);
      t += 0.006;

      for (let line = 0; line < 14; line++) {
        const depth = line / 13;
        ctx.beginPath();
        ctx.lineWidth = 1.5 + (1 - depth) * 1.5;
        ctx.strokeStyle = `hsla(${hsl.split(' ')[0]}, 70%, 55%, ${0.03 + (1 - depth) * 0.09})`;
        for (let x = 0; x <= w; x += 8) {
          const p = x / w;
          const y =
            h * (0.18 + depth * 0.7) +
            Math.sin(p * 6 + t * 2 + line * 0.5) * (26 - depth * 18) +
            Math.sin(p * 17 - t * 1.3 + line) * (9 - depth * 6);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={ref} className="absolute inset-0 w-full h-full opacity-70" />;
}

export default function QuasispaceOverlay() {
  const { state, actions } = useGame();
  const { player, stars, factions, apertures, activeApertureId } = state;

  const mods = getModuleEffect(player.modules);
  const maxFuel = player.maxFuel + (mods.fuelBonus ?? 0);
  const maxHull = player.maxHull + (mods.hullBonus ?? 0);

  const exits = useMemo(() => knownExits(apertures, stars), [apertures, stars]);
  const currentAperture = activeApertureId ? apertures.find(a => a.id === activeApertureId) ?? null : null;

  const stage = deriveStage(state.quest, {
    signalRevealed: state.objective.revealed,
    signalConfronted: state.quest.stage === 'done',
  });
  const stageInfo = QUEST_STAGES[stage];

  const ranked = useMemo(
    () => rankedExits(exits, {
      stage,
      echoFactionIds: state.quest.echoFactionIds,
      sourceStarId: state.objective.revealed ? state.objective.targetStarId : null,
      stars,
      factions,
    }),
    [exits, stage, state.quest.echoFactionIds, state.objective.revealed, state.objective.targetStarId, stars, factions],
  );
  const bestExit = ranked[0]?.guidance.priority ? ranked[0] : null;

  const fuelNeeded = Math.max(0, Math.floor(maxFuel - player.fuel));
  const hullNeeded = Math.max(0, Math.floor(maxHull - player.hull));


  const priceFor = (id: string) => {
    if (id === 'isotope') return fuelNeeded > 0 ? `${Math.min(fuelNeeded * TENDER_FUEL_RATE, player.credits)} CR for up to ${fuelNeeded}` : 'tank full';
    if (id === 'plating') return hullNeeded > 0 ? `${Math.min(hullNeeded * TENDER_HULL_RATE, player.credits)} CR for up to ${hullNeeded}` : 'hull sound';
    if (id === 'charts') return `${TENDER_CHART_COST} CR · ${TENDER_CHART_STARS} systems`;
    return 'free';
  };

  const canAfford = (id: string) => {
    if (id === 'isotope') return fuelNeeded > 0 && player.credits >= TENDER_FUEL_RATE;
    if (id === 'plating') return hullNeeded > 0 && player.credits >= TENDER_HULL_RATE;
    if (id === 'charts') return player.credits >= TENDER_CHART_COST;
    return true;
  };

  return (
    <div className="absolute inset-0 z-40 bg-[hsl(215_40%_4%)] overflow-hidden">
      <CarrierFloor />

      <div className="relative h-full w-full flex flex-col p-4 md:p-8 overflow-y-auto">
        <header className="mb-4">
          <p className="font-mono text-[9px] tracking-[0.3em] text-primary/60">THE QUIET SIDE · NO BEARING · NO DISTANCE</p>
          <h1 className="font-display text-xl md:text-2xl tracking-[0.2em] text-primary">BELOW THE CARRIER</h1>
          <p className="font-mono text-[10px] text-foreground/50 mt-1 max-w-xl">
            Dropped through {currentAperture?.code ?? 'an aperture'}. The drive is cold and the isotope gauge has
            stopped moving. Surfacing costs nothing to burn — it only costs time, and the Reach spends that whether
            you are watching or not.
          </p>
        </header>

        {/* Why you came down here — current objective, restated for this layer. */}
        <section className="hud-panel rounded-sm px-3 py-2 mb-4 border-accent/30">
          <div className="flex items-baseline justify-between gap-3 flex-wrap">
            <p className="font-display text-[10px] tracking-widest text-accent">
              CURRENT OBJECTIVE · {stageInfo.title.toUpperCase()}
            </p>
            {bestExit && (
              <button
                onClick={() => actions.surfaceAtAperture(bestExit.aperture.id)}
                className="font-display text-[9px] tracking-widest px-2 py-0.5 border border-accent/50 text-accent hover:bg-accent/10 transition-colors"
              >
                SURFACE AT {bestExit.aperture.code} ▸
              </button>
            )}
          </div>
          <p className="font-mono text-[9px] text-foreground/50 mt-1 max-w-2xl leading-relaxed">{stageInfo.hint}</p>
          {bestExit?.guidance.note && (
            <p className="font-mono text-[9px] text-accent/70 mt-1">
              Best exit: {bestExit.aperture.code} — {bestExit.guidance.note}
            </p>
          )}
        </section>


        <div className="grid md:grid-cols-2 gap-4 flex-1 min-h-0">
          {/* Exits */}
          <section className="hud-panel rounded-sm p-3">
            <p className="font-mono text-[9px] tracking-widest text-muted-foreground/70 mb-2">
              SURFACE POINTS ({exits.length}) · CHARTED HOSTS ONLY
            </p>
            <div className="space-y-1.5 max-h-[46vh] overflow-y-auto pr-1">
              {exits.length === 0 && (
                <p className="font-mono text-[10px] text-foreground/40">
                  No charted host systems. Surface where you came in and go survey something.
                </p>
              )}
              {ranked.map(({ aperture: a, guidance }) => {
                const host = stars.find(s => s.id === a.nearStarId);
                const faction = host?.factionId ? factions.find(f => f.id === host.factionId) : null;
                const isEntry = a.id === activeApertureId;
                const isBest = bestExit?.aperture.id === a.id;
                return (
                  <button
                    key={a.id}
                    onClick={() => actions.surfaceAtAperture(a.id)}
                    className={`w-full text-left border transition-colors px-2 py-1.5 ${
                      isBest
                        ? 'border-accent/60 bg-accent/5 hover:bg-accent/10'
                        : 'border-primary/20 hover:border-primary/60 hover:bg-primary/5'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-[10px] tracking-widest text-primary">
                        {a.code} {isEntry && <span className="text-foreground/40">· ENTRY</span>}
                      </span>
                      <span className="font-mono text-[9px] text-foreground/50">
                        {host?.name ?? 'uncharted'}
                      </span>
                    </div>
                    {guidance.badge && (
                      <p className={`font-display text-[9px] tracking-widest mt-0.5 ${PURPOSE_COLOR[guidance.purpose]}`}>
                        ▸ {guidance.badge}
                      </p>
                    )}
                    {guidance.note && (
                      <p className="font-mono text-[9px] text-foreground/45 leading-relaxed">{guidance.note}</p>
                    )}
                    <p className="font-mono text-[9px] text-foreground/40">
                      {faction ? (
                        <span style={{ color: `hsl(${faction.color})` }}>{faction.name}</span>
                      ) : (
                        'unclaimed volume'
                      )}
                      <span className="text-foreground/25"> · surfacing costs 0 isotope</span>
                    </p>
                  </button>
                );
              })}

            </div>
            <p className="font-mono text-[8px] text-muted-foreground/40 mt-2">
              Each crossing burns roughly {Math.round(QUASI_TRANSIT_TICKS / 60)}s of world time.
            </p>
          </section>

          {/* Tender */}
          <section className="hud-panel rounded-sm p-3">
            <p className="font-mono text-[9px] tracking-widest text-muted-foreground/70 mb-1">THE TENDER · NO REGISTRY</p>
            <p className="font-mono text-[9px] text-foreground/45 mb-2">
              ◈{player.credits} CR · FUEL {Math.round(player.fuel)}/{maxFuel} · HULL {Math.round(player.hull)}/{maxHull}
            </p>
            <div className="space-y-2 max-h-[46vh] overflow-y-auto pr-1">
              {TENDER_SERVICES.map(svc => {
                const affordable = canAfford(svc.id);
                return (
                  <div key={svc.id} className="border border-accent/15 px-2 py-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-[10px] tracking-wider text-accent">{svc.name}</span>
                      <span className="font-mono text-[9px] text-foreground/50">{priceFor(svc.id)}</span>
                    </div>
                    <p className="font-mono text-[9px] text-foreground/40 my-1 leading-relaxed">{svc.pitch}</p>
                    <button
                      onClick={() => actions.useTenderService(svc.id)}
                      disabled={!affordable}
                      className={`font-display text-[9px] tracking-widest px-2 py-0.5 border transition-colors ${
                        affordable
                          ? 'border-accent/50 text-accent hover:bg-accent/10'
                          : 'border-foreground/15 text-foreground/25 cursor-not-allowed'
                      }`}
                    >
                      {svc.id === 'account' ? 'LISTEN' : affordable ? 'TAKE IT' : 'CANNOT'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <footer className="mt-4 flex items-center justify-between gap-3">
          <p className="font-mono text-[8px] text-muted-foreground/30 tracking-widest">
            APERTURES CYCLE · YOU CANNOT RE-ENTER FROM OUT THERE UNTIL ONE OPENS AGAIN
          </p>
          {currentAperture && (
            <button
              onClick={() => actions.surfaceAtAperture(currentAperture.id)}
              className="hud-panel rounded-sm px-3 py-1 font-display text-[9px] tracking-widest text-primary border-primary/40 hover:bg-primary/10"
            >
              SURFACE WHERE I CAME IN
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
