// CodexOverlay — browsable setting bible. Toggle with 'K' or the HUD button.
//
// Left: category list with unlocked/total counters.
// Middle: entries in the active category (locked entries show as "???").
// Right: the selected entry's body.

import { useMemo, useState } from 'react';
import { useGame } from '../game/GameContext';
import { CODEX_ENTRIES, CODEX_CATEGORY_INFO, CodexCategory } from '../game/codex';

const CATEGORY_ORDER: CodexCategory[] = ['universe', 'factions', 'forebears', 'phenomena', 'arc'];

export default function CodexOverlay() {
  const { state, actions } = useGame();
  const unlocked = state.codexUnlocked;

  const [cat, setCat] = useState<CodexCategory>('universe');
  const entriesInCat = useMemo(
    () => CODEX_ENTRIES.filter(e => e.category === cat),
    [cat],
  );
  const firstUnlockedInCat = entriesInCat.find(e => unlocked.has(e.id))?.id ?? entriesInCat[0]?.id ?? null;
  const [selectedId, setSelectedId] = useState<string | null>(firstUnlockedInCat);

  const selected = CODEX_ENTRIES.find(e => e.id === selectedId) ?? null;
  const selectedUnlocked = selected ? unlocked.has(selected.id) : false;

  if (!state.showCodex) return null;

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center pointer-events-auto">
      <div className="absolute inset-0 bg-background/90 backdrop-blur-sm" onClick={actions.toggleCodex} />
      <div className="relative hud-panel rounded-sm w-[820px] max-w-[95vw] h-[560px] max-h-[88vh] flex flex-col animate-warp-in">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-primary/30">
          <div>
            <p className="font-display text-[11px] tracking-[0.35em] text-primary">CODEX</p>
            <p className="font-mono text-[9px] text-muted-foreground/70 italic">Field notes from the Coilspur Reach</p>
          </div>
          <button onClick={actions.toggleCodex}
            className="font-mono text-[10px] text-muted-foreground hover:text-foreground border border-foreground/20 px-2 py-0.5">
            ✕ CLOSE [K]
          </button>
        </div>

        <div className="flex-1 grid grid-cols-[140px_200px_1fr] min-h-0">
          {/* Categories */}
          <div className="border-r border-foreground/10 py-2 overflow-y-auto">
            {CATEGORY_ORDER.map(c => {
              const info = CODEX_CATEGORY_INFO[c];
              const inCat = CODEX_ENTRIES.filter(e => e.category === c);
              const unlockedCount = inCat.filter(e => unlocked.has(e.id)).length;
              const isActive = c === cat;
              return (
                <button key={c}
                  onClick={() => { setCat(c); const first = inCat.find(e => unlocked.has(e.id)) ?? inCat[0]; setSelectedId(first?.id ?? null); }}
                  className={`w-full text-left px-3 py-2 font-display text-[10px] tracking-widest border-l-2 transition-colors ${
                    isActive ? 'border-primary text-primary bg-primary/[0.06]' : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <div>{info.label}</div>
                  <div className="font-mono text-[8px] text-foreground/40 mt-0.5">{unlockedCount}/{inCat.length}</div>
                </button>
              );
            })}
          </div>

          {/* Entry list */}
          <div className="border-r border-foreground/10 py-2 overflow-y-auto">
            {entriesInCat.map(e => {
              const isUnlocked = unlocked.has(e.id);
              const isActive = e.id === selectedId;
              return (
                <button key={e.id}
                  onClick={() => setSelectedId(e.id)}
                  className={`w-full text-left px-3 py-1.5 border-l-2 transition-colors ${
                    isActive ? 'border-accent bg-foreground/[0.03]' : 'border-transparent hover:bg-foreground/[0.02]'
                  }`}
                >
                  <div className={`font-mono text-[10px] ${isUnlocked ? 'text-foreground/85' : 'text-muted-foreground/40 italic'}`}>
                    {isUnlocked ? e.title : '??? — unclassified'}
                  </div>
                  {isUnlocked && e.subtitle && (
                    <div className="font-mono text-[8px] text-muted-foreground/50 mt-0.5">{e.subtitle}</div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Body */}
          <div className="p-4 overflow-y-auto">
            {selected && selectedUnlocked ? (
              <>
                <p className="font-mono text-[9px] tracking-widest text-primary/60 mb-1">
                  {CODEX_CATEGORY_INFO[selected.category].label}
                </p>
                <h2 className="font-display text-lg tracking-[0.2em] text-foreground mb-1">{selected.title}</h2>
                {selected.subtitle && (
                  <p className="font-mono text-[10px] text-accent/80 italic mb-3">{selected.subtitle}</p>
                )}
                <div className="h-px w-16 bg-gradient-to-r from-primary/60 to-transparent mb-3" />
                <div className="space-y-2.5">
                  {selected.body.map((p, i) => (
                    <p key={i} className="font-body text-[12px] leading-relaxed text-foreground/85">{p}</p>
                  ))}
                </div>
              </>
            ) : selected ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-6">
                <p className="font-display text-sm tracking-[0.3em] text-muted-foreground/40 mb-2">— LOCKED —</p>
                <p className="font-mono text-[10px] text-muted-foreground/50 max-w-xs">
                  This entry has not been unclassified yet. Explore the Reach, hail its factions, and follow the Signal.
                </p>
              </div>
            ) : (
              <p className="font-mono text-[10px] text-muted-foreground/40">No entry selected.</p>
            )}
          </div>
        </div>

        <div className="px-3 py-1.5 border-t border-foreground/10 text-center">
          <p className="font-mono text-[8px] text-muted-foreground/40 tracking-widest">
            Press [K] anywhere to toggle the codex.
          </p>
        </div>
      </div>
    </div>
  );
}
