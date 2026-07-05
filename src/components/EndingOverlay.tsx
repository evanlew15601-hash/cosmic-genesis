// EndingOverlay — multi-page epilogue shown when the Resonant Signal arc completes.
// Rendered when phase === 'epilogue'. Player pages through the finale narrative
// then chooses NEW VOYAGE or TITLE.

import { useState } from 'react';
import { useGame } from '../game/GameContext';

const PAGES: { title: string; body: string[] }[] = [
  {
    title: 'THE SOURCE ANSWERS',
    body: [
      'The Warden falls silent. Its hull cools. The tone that has bled through hyperspace for a thousand years thins to a single, held note — then stops.',
      'For the first time in your life, the void is quiet.',
    ],
  },
  {
    title: 'THE SHARDS SING',
    body: [
      'The three Precursor Shards lift from your cargo hold of their own accord. They orbit one another, describe a slow chord in the dark, and are gone.',
      'What remains in their place is not an object. It is a memory that was never yours: a species older than any star on your map, choosing to sleep so that yours could wake.',
    ],
  },
  {
    title: 'THE ECHOES DISPERSE',
    body: [
      'Across the spiral, four factions feel the signal end at the same instant. The Resonance Collective sings a lower key. The Sovereignty logs the silence and does not comment. The Pale Accord updates its archive. The Cinderveil banks its furnace by one degree.',
      'They will disagree, later, on what it meant. That is how the galaxy stays alive.',
    ],
  },
  {
    title: 'YOU ARE STILL HERE',
    body: [
      'You still have a ship. You still have a crew. The stars you have not yet visited still turn on their axes, indifferent and waiting.',
      'The arc is closed. The map is not.',
    ],
  },
];

export default function EndingOverlay() {
  const { state, actions } = useGame();
  const [page, setPage] = useState(0);
  const p = PAGES[page];
  const last = page === PAGES.length - 1;

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/95 animate-warp-in pointer-events-auto">
      <div className="max-w-2xl mx-4 hud-panel rounded-sm p-8">
        <p className="font-mono text-[9px] tracking-[0.4em] text-primary/60 mb-2">
          RESONANT SIGNAL — EPILOGUE {page + 1}/{PAGES.length}
        </p>
        <h2 className="font-display text-2xl tracking-[0.25em] text-primary mb-4">{p.title}</h2>
        <div className="h-px w-24 bg-gradient-to-r from-primary/60 to-transparent mb-5" />

        <div className="space-y-3 mb-6">
          {p.body.map((line, i) => (
            <p key={i} className="font-body text-[13px] text-foreground/85 leading-relaxed">
              {line}
            </p>
          ))}
        </div>

        {last && (
          <div className="mb-5 px-3 py-2 border-l-2 border-accent/60 bg-foreground/[0.02]">
            <p className="font-mono text-[9px] tracking-widest text-accent mb-1">FINAL LOG</p>
            <p className="font-mono text-[10px] text-foreground/70">
              Stars explored: <span className="text-foreground">{state.player.starsExplored}</span>
              {'  •  '}Credits: <span className="text-foreground">{state.player.credits}</span>
              {'  •  '}Crew: <span className="text-foreground">{state.player.crew.length}</span>
            </p>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => setPage(p => Math.max(0, p - 1))}
            disabled={page === 0}
            className="font-mono text-[10px] tracking-widest px-3 py-1.5 border border-foreground/20 text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed"
          >
            ◂ BACK
          </button>

          {!last ? (
            <button
              onClick={() => setPage(p => p + 1)}
              className="font-display text-[11px] tracking-[0.3em] px-6 py-2 border border-primary/50 text-primary hover:bg-primary/10"
            >
              CONTINUE ▸
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                onClick={() => actions.setPhase('galaxy')}
                className="font-display text-[10px] tracking-widest px-4 py-2 border border-foreground/30 text-foreground/70 hover:text-foreground"
              >
                KEEP EXPLORING
              </button>
              <button
                onClick={() => { actions.newGame(); actions.setPhase('galaxy'); }}
                className="font-display text-[10px] tracking-widest px-4 py-2 border border-primary/50 text-primary hover:bg-primary/10"
              >
                NEW VOYAGE
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
