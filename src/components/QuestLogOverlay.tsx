// QuestLogOverlay — main-arc progress panel. Toggle with HUD button or 'J'.
//
// Shows every stage of the arc with a status indicator, plus a short hint for
// the active stage so the player always knows the next concrete step.

import { useState } from 'react';
import { useGame } from '../game/GameContext';
import { QUEST_STAGES, QuestStageId, deriveStage } from '../game/quest';
import { BeatKind, getBeat } from '../game/narrative';
import { apertureCycle, knownExits, rankedExits, ExitPurpose } from '../game/quasispace';

const PURPOSE_COLOR: Record<ExitPurpose, string> = {
  source: 'text-accent',
  echo: 'text-primary',
  dig: 'text-[hsl(45_70%_60%)]',
  frontier: 'text-foreground/60',
  none: 'text-foreground/30',
};

const STAGE_ORDER: QuestStageId[] = ['signal', 'echoes', 'shards', 'confront', 'done'];

const KIND_FILTERS: { id: BeatKind | 'all'; label: string }[] = [
  { id: 'all', label: 'ALL' },
  { id: 'transmission', label: 'HAILS' },
  { id: 'memory', label: 'MEMORIES' },
  { id: 'chord', label: 'CHORDS' },
  { id: 'dispatch', label: 'DISPATCHES' },
];

const KIND_TINT: Record<BeatKind, string> = {
  transmission: 'text-primary/70',
  memory: 'text-accent/80',
  chord: 'text-primary/50',
  dispatch: 'text-foreground/50',
};

export default function QuestLogOverlay() {
  const { state, actions } = useGame();
  const [filter, setFilter] = useState<BeatKind | 'all'>('all');
  if (!state.showQuestLog) return null;

  const q = state.quest;
  const activeStage = deriveStage(q, {
    signalRevealed: state.objective.revealed,
    signalConfronted: q.stage === 'done',
  });
  // Story beats already performed, in the order they happened.
  const archive = [...state.narrativeSeen].map(getBeat).filter((b): b is NonNullable<ReturnType<typeof getBeat>> => !!b);

  const targetStar = state.stars.find(s => s.id === state.objective.targetStarId);

  // Concrete next-step hints per stage.
  const pendingEchoFactions = state.factions
    .filter(f => !q.echoFactionIds.includes(f.id))
    .map(f => f.name);
  const starsLeft = Math.max(0, state.objective.starsNeeded - state.player.starsExplored);

  const dynamicHint = (id: QuestStageId): string | null => {
    if (id === 'signal') return starsLeft > 0 ? `${starsLeft} more star${starsLeft === 1 ? '' : 's'} to triangulate the source.` : null;
    if (id === 'echoes') {
      if (pendingEchoFactions.length === 0) return null;
      const list = pendingEchoFactions.slice(0, 3).join(', ');
      return `Hail & ask about lore at: ${list}.`;
    }
    if (id === 'shards') {
      const need = q.shardsRequired - q.shards;
      return need > 0 ? `${need} shard${need === 1 ? '' : 's'} left. Scan planets and mine xenocryst / darkmatter deposits.` : null;
    }
    if (id === 'confront' && targetStar) return `Set course for ${targetStar.name} and dock. Prepare for combat — the source will not yield quietly.`;
    return null;
  };

  const stageStatus = (id: QuestStageId): 'done' | 'active' | 'locked' => {
    if (q.stage === 'done') return id === 'done' ? 'active' : 'done';
    const idx = STAGE_ORDER.indexOf(id);
    const activeIdx = STAGE_ORDER.indexOf(activeStage);
    if (idx < activeIdx) return 'done';
    if (idx === activeIdx) return 'active';
    return 'locked';
  };

  // Render only the meaningful stages (skip 'done' tile unless arc complete)
  const visibleStages = STAGE_ORDER.filter(s => s !== 'done' || q.stage === 'done');

  // Overall arc completion: every tracked step across all stages.
  const stepsTotal = state.objective.starsNeeded + q.echoesRequired + q.shardsRequired + 1;
  const stepsDone =
    Math.min(state.player.starsExplored, state.objective.starsNeeded) +
    Math.min(q.echoFactionIds.length, q.echoesRequired) +
    Math.min(q.shards, q.shardsRequired) +
    (q.stage === 'done' ? 1 : 0);
  const arcPct = Math.round((Math.min(stepsDone, stepsTotal) / stepsTotal) * 100);

  // Quiet Side routes — which charted aperture serves the active stage.
  const routes = rankedExits(knownExits(state.apertures, state.stars), {
    stage: activeStage,
    echoFactionIds: q.echoFactionIds,
    sourceStarId: state.objective.revealed ? state.objective.targetStarId : null,
    stars: state.stars,
    factions: state.factions,
  })
    .filter(r => r.guidance.priority > 0)
    .slice(0, 3);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center pointer-events-auto">
      <div className="absolute inset-0 bg-background/85 backdrop-blur-sm" onClick={actions.toggleQuestLog} />
      <div className="relative hud-panel rounded-sm p-5 w-[560px] max-w-[92vw] max-h-[85vh] overflow-y-auto animate-warp-in">
        <div className="mb-4 pb-2 border-b border-primary/30">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-display text-[10px] tracking-[0.3em] text-primary">QUEST LOG</p>
              <p className="font-mono text-[9px] text-muted-foreground/70 italic">The Resonant Signal</p>
            </div>
            <button onClick={actions.toggleQuestLog}
              className="font-mono text-[10px] text-muted-foreground hover:text-foreground border border-foreground/20 px-2 py-0.5">
              ✕ CLOSE [J]
            </button>
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <div className="flex-1 h-[3px] bg-foreground/10 overflow-hidden">
              <div className="h-full bg-primary transition-all duration-500" style={{ width: `${arcPct}%` }} />
            </div>
            <span className="font-mono text-[8px] text-primary/70 tracking-widest">{arcPct}% ARC</span>
          </div>
        </div>


        <div className="space-y-3">
          {visibleStages.map(id => {
            const info = QUEST_STAGES[id];
            const status = stageStatus(id);
            const isActive = status === 'active';
            const isDone = status === 'done';
            const isLocked = status === 'locked';

            return (
              <div
                key={id}
                className={`px-3 py-2 border-l-2 ${
                  isActive ? 'border-primary bg-primary/[0.04]' :
                  isDone ? 'border-accent/60' :
                  'border-foreground/15'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <p className={`font-display text-[10px] tracking-widest ${
                    isActive ? 'text-primary' :
                    isDone ? 'text-accent' :
                    'text-muted-foreground/50'
                  }`}>
                    {isDone ? '◆ ' : isActive ? '▸ ' : '○ '}{info.title}
                  </p>
                  <StageBadge id={id} />
                </div>
                <p className={`font-mono text-[10px] leading-relaxed ${
                  isLocked ? 'text-muted-foreground/40' : 'text-foreground/75'
                }`}>
                  {info.summary}
                </p>
                {isActive && (
                  <p className="mt-1.5 font-mono text-[9px] text-primary/80">
                    » {dynamicHint(id) ?? info.hint}
                  </p>
                )}
                {isActive && id === 'confront' && targetStar && (
                  <button
                    onClick={() => { actions.plotCourse(targetStar.id); actions.toggleQuestLog(); }}
                    className="mt-2 font-mono text-[9px] tracking-widest text-primary border border-primary/40 hover:bg-primary/10 px-2 py-1"
                  >
                    ▸ PLOT COURSE — {targetStar.name.toUpperCase()}
                  </button>
                )}

              </div>
            );
          })}
        </div>

        {/* Quiet Side routes — apertures that shorten the current objective. */}
        {routes.length > 0 && (
          <div className="mt-5 pt-3 border-t border-foreground/10">
            <p className="font-display text-[9px] tracking-[0.3em] text-primary/80 mb-2">
              QUIET SIDE ROUTES <span className="font-mono text-foreground/40">{routes.length}</span>
            </p>
            <div className="space-y-1">
              {routes.map(({ aperture, guidance }) => {
                const host = state.stars.find(s => s.id === aperture.nearStarId);
                const cyc = apertureCycle(aperture, state.tick);
                return (
                  <div key={aperture.id} className="px-2 py-1.5 border-l-2 border-primary/30">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-[10px] tracking-widest text-primary">
                        {aperture.code} <span className="font-mono text-foreground/50">· {host?.name ?? 'uncharted'}</span>
                      </span>
                      <span className="font-mono text-[8px] text-foreground/45">
                        {cyc.open
                          ? `open · shuts in ${Math.ceil(cyc.ticksToFlip / 60)}s`
                          : `shut · opens in ${Math.ceil(cyc.ticksToFlip / 60)}s`}
                      </span>
                    </div>
                    {guidance.badge && (
                      <p className={`font-display text-[8px] tracking-widest mt-0.5 ${PURPOSE_COLOR[guidance.purpose]}`}>
                        ▸ {guidance.badge}
                      </p>
                    )}
                    {guidance.note && (
                      <p className="font-mono text-[9px] text-foreground/50 leading-relaxed">{guidance.note}</p>
                    )}
                    {host && (
                      <button
                        onClick={() => { actions.plotCourse(host.id); actions.toggleQuestLog(); }}
                        className="mt-1 font-mono text-[8px] tracking-widest text-primary border border-primary/40 hover:bg-primary/10 px-2 py-0.5"
                      >
                        ▸ PLOT COURSE TO {aperture.code} HOST
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="mt-1.5 font-mono text-[8px] text-muted-foreground/40">
              Fly into an open aperture and press [X] to drop through — surfacing burns time, not isotope.
            </p>
          </div>
        )}

        {/* Transmission archive — every story beat already performed, replayable. */}
        {archive.length > 0 && (
          <div className="mt-5 pt-3 border-t border-foreground/10">
            <p className="font-display text-[9px] tracking-[0.3em] text-accent/80 mb-2">
              TRANSMISSION ARCHIVE <span className="font-mono text-foreground/40">{archive.length}</span>
            </p>
            <div className="flex flex-wrap gap-1 mb-2">
              {KIND_FILTERS.map(f => {
                const count = f.id === 'all' ? archive.length : archive.filter(b => b.kind === f.id).length;
                if (count === 0 && f.id !== 'all') return null;
                const on = filter === f.id;
                return (
                  <button
                    key={f.id}
                    onClick={() => setFilter(f.id)}
                    className={`font-mono text-[8px] tracking-widest px-1.5 py-0.5 border ${
                      on ? 'border-accent/60 text-accent bg-accent/10' : 'border-foreground/15 text-muted-foreground/60 hover:text-foreground/80'
                    }`}
                  >
                    {f.label} {count}
                  </button>
                );
              })}
            </div>
            <div className="space-y-1">
              {archive.filter(b => filter === 'all' || b.kind === filter).map(b => (
                <button
                  key={b.id}
                  onClick={() => actions.replayBeat(b.id)}
                  className="w-full text-left px-2 py-1.5 border-l-2 border-transparent hover:border-accent hover:bg-foreground/[0.03] transition-colors group"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-[10px] text-foreground/80">{b.title}</span>
                    <span className="font-mono text-[8px] text-muted-foreground/40 group-hover:text-accent">
                      ▶ REPLAY
                    </span>
                  </div>
                  <div className={`font-mono text-[8px] tracking-widest ${KIND_TINT[b.kind]}`}>
                    {b.label}{b.speaker ? ` · ${b.speaker}` : ''}
                    {b.codexUnlock?.length ? (
                      <span className="text-accent/70"> · ◈ {b.codexUnlock.length} CODEX</span>
                    ) : null}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="mt-4 font-mono text-[8px] text-muted-foreground/40 text-center tracking-widest">
          Press [J] anywhere to toggle this log.
        </p>
      </div>

    </div>
  );
}

function StageBadge({ id }: { id: QuestStageId }) {
  const { state } = useGame();
  const q = state.quest;
  const exploredCount = state.player.starsExplored;
  const exploreGoal = state.objective.starsNeeded;

  let text = '';
  if (id === 'signal') text = `${Math.min(exploredCount, exploreGoal)}/${exploreGoal} stars`;
  else if (id === 'echoes') text = `${q.echoFactionIds.length}/${q.echoesRequired} echoes`;
  else if (id === 'shards') text = `${q.shards}/${q.shardsRequired} shards`;
  else if (id === 'confront') text = state.objective.revealed ? 'ready' : '???';
  else if (id === 'done') text = 'complete';

  return (
    <span className="font-mono text-[9px] text-foreground/50 ml-2">{text}</span>
  );
}
