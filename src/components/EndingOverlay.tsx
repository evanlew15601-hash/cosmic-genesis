// EndingOverlay — multi-page epilogue shown when the Resonant Signal arc completes.
// Rendered when phase === 'epilogue'. Player pages through the finale narrative
// then chooses NEW VOYAGE or TITLE.

import { useState } from 'react';
import { useGame } from '../game/GameContext';

const PAGES: { title: string; body: string[] }[] = [
  {
    title: 'THE LOCK TURNS OUTWARD',
    body: [
      'The keeper stops. Not wrecked — stood down. Its weapons stow in the same unhurried order they came up in, and the four-word instruction it has been carrying for tens of thousands of years finishes itself across your bridge in a language nobody aboard will admit to reading.',
      'CARRY IT OR LEAVE. You didn\'t leave. That was the whole test, apparently. Not tonnage, not the shards. Just whether someone would agree to take on a job from strangers who were long past being able to ask for help.',
    ],
  },
  {
    title: 'THE EXHALE',
    body: [
      'The three shards lift out of the hold on their own, hang there a moment, and settle into one clean interval. Then the tone — the note under every voyage on record, the one the Collective has been trying to finish for fourteen centuries — thins out and lets go.',
      'Vane had the shape of it right and the owner of it wrong. Nobody was holding that breath on purpose by the end.',
      'What goes through the ship isn\'t a sound. It\'s closer to the feeling of a very old crowd being told they can go home.',
    ],
  },
  {
    title: 'WHAT WAS ACTUALLY THERE',
    body: [
      'No throne, no weapon, no vault. The source orbit holds a listening array about the size of a moon, built to receive, never once used for it, because nothing ever called.',
      'The Forebears didn\'t move into the carrier to rule or to hide. They did it to wait somewhere they couldn\'t be overlooked, in case anybody in the Reach ever came looking.',
      'They kept updating for tens of thousands of years, and every update said the same short thing, and the shards were only ever the key to the door.',
    ],
  },
  {
    title: 'THE REACH GOES QUIET',
    body: [
      'Four powers register the silence inside the same second and each handles it exactly the way you\'d expect. The Resonance Collective stops mid-hymn and doesn\'t sing again for eleven days. Drift Sovereignty reprices nine insurance products before the shift ends.',
      'The Pale Accord opens its archive — all of it, unasked, to anyone who files for a copy. Keeper Ossian resigns that evening, having spent a career guarding the answer to a question nobody is asking anymore.',
      'The Cinderveil bank their furnaces a single degree and hold a vigil, which no one expected of them and no one will be permitted to bring up.',
    ],
  },
  {
    title: 'THE FIRST NIGHT AFTER',
    body: [
      'Voss takes the helm for the return leg and flies badly for an hour, then well, then without saying anything. "I keep listening for it," she says. "I was nine. I thought it was the sound stars made. Now they don\'t make any sound at all."',
      'She isn\'t sorry about it. She still checks twice a shift, the way you keep testing a stair that got fixed.',
      'The crate the shards travelled in is empty, and cold, and stays cold.',
    ],
  },
  {
    title: 'YOU ARE STILL HERE',
    body: [
      'You still have a ship, a crew, a fuel bill, and a chart with holes in it. Nothing about that changed this morning.',
      'Whatever the next generation decides the silence was worth, they\'ll decide it without you. Your charter says exploration. It doesn\'t say anything about stopping.',
      'The arc is closed. The map isn\'t.',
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
