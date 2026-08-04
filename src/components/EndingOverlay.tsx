// EndingOverlay — multi-page epilogue shown when the Resonant Signal arc completes.
// Rendered when phase === 'epilogue'. Player pages through the finale narrative
// then chooses NEW VOYAGE or TITLE.

import { useState } from 'react';
import { useGame } from '../game/GameContext';

const PAGES: { title: string; body: string[] }[] = [
  {
    title: 'THE LOCK TURNS OUTWARD',
    body: [
      'The keeper stops. Not destroyed — released. Its weapons stow themselves in the same unhurried order they deployed in, and the four-word instruction it has been holding for tens of thousands of years finally completes across your bridge in a language nobody aboard will admit to understanding.',
      'CARRY IT OR LEAVE. You did not leave. That, it turns out, was the whole of the test: not strength, not fleet tonnage, not the shards. Willingness to be handed something heavy by strangers who are past being able to ask nicely.',
    ],
  },
  {
    title: 'THE EXHALE',
    body: [
      'The three shards lift out of your hold unassisted, describe one slow interval in the dark, and resolve. Then the tone — the note under every voyage in recorded history, the one the Collective has been trying to answer for fourteen hundred years — thins, and lets go.',
      'A held breath, released. Choralist Vane was right about the shape and wrong about who was holding it.',
      'What passes through the ship as it ends is not sound. It is the specific relief of a very old crowd being told, at last, that they may stop.',
    ],
  },
  {
    title: 'WHAT WAS ACTUALLY THERE',
    body: [
      'No throne, no engine, no armory. The source orbit holds a listening array the size of a moon, built to receive and never once used for that purpose, because nothing ever called.',
      'The Forebears did not encode themselves to rule or to hide. They did it to wait somewhere they could not be missed from, in case anyone in the Reach ever grew up enough to make the return trip.',
      'Their remainder updated for tens of thousands of years, and every update says the same thing, and the shards were only ever the postage.',
    ],
  },
  {
    title: 'THE REACH GOES QUIET',
    body: [
      'Across the spur, four powers register the silence within the same second and handle it exactly as their character demands. The Resonance Collective stops mid-hymn and does not resume for eleven days. Drift Sovereignty reprices nine insurance products.',
      'The Pale Accord opens its archive — all of it, unasked, to anyone who requests a copy. Keeper Ossian resigns the same evening, having spent a career guarding the answer to a question that is no longer being asked.',
      'The Cinderveil bank their furnaces one degree and hold a vigil, which nobody who knows them expected, and which nobody who knows them will be allowed to mention.',
    ],
  },
  {
    title: 'THE FIRST NIGHT AFTER',
    body: [
      'Voss takes the helm for the return leg and flies badly for an hour, then well, then quietly. "I keep listening for it," she says. "Nine years old, and I thought it was the sound the stars made. Now the stars don\'t make any sound at all."',
      'She is not sorry. She checks anyway, twice a shift, the way you touch a step that is no longer loose.',
      'Somewhere in the hold, the crate the shards travelled in is empty and slightly, permanently cold.',
    ],
  },
  {
    title: 'YOU ARE STILL HERE',
    body: [
      'You still have a ship, a crew, a fuel bill, and a map with gaps in it. The Reach is emptier of meaning than it was this morning and correspondingly larger.',
      'Whatever the next generation decides the silence meant, they will decide it without you. You have a charter, and it says exploration, and there is nothing in it about endings.',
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
