// TransmissionOverlay — how the story is *performed*.
//
// Consumes GameState.narrativeQueue one beat at a time. Instead of dropping
// story text into the ship log, a beat takes over the screen: letterbox bars
// slide in, a carrier-tone waveform runs live off the beat's kind, and the
// prose types itself out. 'memory' beats decode out of glyph noise — the text
// ahead of the cursor is visibly corrupted and resolves as it is read.
//
// Space / Enter / click completes the typing, then advances. Escape skips.

import { useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../game/GameContext';
import { CODEX_ENTRIES } from '../game/codex';
import { BeatKind, NOISE_GLYPHS, getBeat } from '../game/narrative';

const TYPE_SPEED: Record<BeatKind, number> = {
  transmission: 48,
  memory: 36,
  chord: 30,
  dispatch: 56,
};

const ACCENT: Record<BeatKind, { text: string; border: string; glow: string; bar: string }> = {
  transmission: { text: 'text-primary', border: 'border-primary/40', glow: 'shadow-[0_0_60px_-20px_hsl(var(--primary))]', bar: 'from-primary/70' },
  memory: { text: 'text-accent', border: 'border-accent/40', glow: 'shadow-[0_0_60px_-20px_hsl(var(--accent))]', bar: 'from-accent/70' },
  chord: { text: 'text-primary/80', border: 'border-primary/25', glow: 'shadow-[0_0_80px_-24px_hsl(var(--primary))]', bar: 'from-primary/50' },
  dispatch: { text: 'text-foreground/80', border: 'border-foreground/20', glow: '', bar: 'from-foreground/40' },
};

const DEFAULT_DISMISS: Record<BeatKind, string> = {
  transmission: 'CLOSE CHANNEL',
  memory: 'END PLAYBACK',
  chord: 'LET IT PASS',
  dispatch: 'ACKNOWLEDGE',
};

/** Live carrier-tone visualizer. Character of the wave follows the beat kind. */
function CarrierWave({ kind, active }: { kind: BeatKind; active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const token = kind === 'memory' ? '--accent' : '--primary';
    const hsl = getComputedStyle(document.documentElement).getPropertyValue(token).trim() || '187 80% 48%';
    let raf = 0;
    let t = 0;

    const draw = () => {
      const w = canvas.width = canvas.offsetWidth * 2;
      const h = canvas.height = canvas.offsetHeight * 2;
      ctx.clearRect(0, 0, w, h);
      t += active ? 0.03 : 0.008;

      for (let pass = 0; pass < 2; pass++) {
        ctx.beginPath();
        ctx.lineWidth = pass === 0 ? 5 : 2;
        ctx.strokeStyle = `hsl(${hsl} / ${pass === 0 ? 0.12 : 0.75})`;
        for (let x = 0; x <= w; x += 3) {
          const p = x / w;
          // chord = beating interval, memory = jittered decay, others = clean tone
          let y = Math.sin(p * 26 + t * 4) * 0.5;
          if (kind === 'chord') y += Math.sin(p * 33.5 + t * 3.1) * 0.5;
          if (kind === 'memory') y *= 0.6 + 0.4 * Math.sin(p * 90 + t * 11);
          if (kind === 'dispatch') y *= 0.35;
          const amp = (active ? 1 : 0.35) * h * 0.28;
          const yy = h / 2 + y * amp * (0.55 + 0.45 * Math.sin(p * Math.PI));
          x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [kind, active]);

  return <canvas ref={ref} className="w-full h-10 block" />;
}

function noiseFor(seedChar: string, i: number, tick: number) {
  const n = (seedChar.charCodeAt(0) * 31 + i * 17 + tick * 7) % NOISE_GLYPHS.length;
  return NOISE_GLYPHS[n];
}

export default function TransmissionOverlay() {
  const { state, actions } = useGame();
  const beatId = state.narrativeQueue[0] ?? null;
  const beat = beatId ? getBeat(beatId) : null;

  const [revealed, setRevealed] = useState(0);
  const [noiseTick, setNoiseTick] = useState(0);

  const fullText = useMemo(() => (beat ? beat.lines.join('\n') : ''), [beat]);
  const done = revealed >= fullText.length;

  // Reset the typewriter whenever a new beat comes to the front of the queue.
  useEffect(() => { setRevealed(0); }, [beatId]);

  useEffect(() => {
    if (!beat || done) return;
    const speed = TYPE_SPEED[beat.kind];
    const id = window.setInterval(() => {
      setRevealed(r => Math.min(fullText.length, r + Math.max(1, Math.round(speed / 22))));
    }, 1000 / speed);
    return () => window.clearInterval(id);
  }, [beat, done, fullText.length]);

  // Drives the shimmer of undecoded glyphs on memory beats.
  useEffect(() => {
    if (!beat || beat.kind !== 'memory' || done) return;
    const id = window.setInterval(() => setNoiseTick(n => n + 1), 70);
    return () => window.clearInterval(id);
  }, [beat, done]);

  useEffect(() => {
    if (!beat) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        done ? actions.advanceNarrative() : setRevealed(fullText.length);
      } else if (e.key === 'Escape') {
        actions.advanceNarrative();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [beat, done, fullText.length, actions]);

  if (!beat) return null;

  const accent = ACCENT[beat.kind];
  // Codex entries this beat reveals that the player does not have yet.
  const newCodex = (beat.codexUnlock ?? [])
    .filter(id => !state.codexUnlocked.includes(id))
    .map(id => CODEX_ENTRIES.find(e => e.id === id)?.title)
    .filter((t): t is string => !!t);

  // Slice the concatenated reveal back out per line, with a decoding window.
  let cursor = 0;
  const rendered = beat.lines.map(line => {
    const start = cursor;
    cursor += line.length + 1;
    const local = Math.max(0, Math.min(line.length, revealed - start));
    const plain = line.slice(0, local);
    const decodeWindow = beat.kind === 'memory' ? 28 : 0;
    const garble = line
      .slice(local, local + decodeWindow)
      .split('')
      .map((c, i) => (c === ' ' ? ' ' : noiseFor(c, i, noiseTick)))
      .join('');
    return { plain, garble, visible: local > 0 || revealed > start };
  });

  return (
    <div
      className="absolute inset-0 z-[60] pointer-events-auto bg-background/95 backdrop-blur-[2px] flex flex-col animate-warp-in"
      onClick={() => (done ? actions.advanceNarrative() : setRevealed(fullText.length))}
    >
      {/* Letterbox */}
      <div className="h-[8vh] shrink-0 bg-black/80 border-b border-foreground/10" />

      <div className="flex-1 flex items-center justify-center px-5 overflow-y-auto">
        <div className={`w-full max-w-2xl border ${accent.border} ${accent.glow} bg-background/70 p-5 sm:p-7`}>
          <div className="flex items-baseline justify-between gap-3 mb-1">
            <p className={`font-mono text-[9px] tracking-[0.4em] ${accent.text}`}>{beat.label}</p>
            <p className="font-mono text-[8px] tracking-[0.25em] text-muted-foreground/50">
              {state.narrativeQueue.length > 1 ? `+${state.narrativeQueue.length - 1} QUEUED` : 'END OF QUEUE'}
            </p>
          </div>

          <h2 className={`font-display text-xl sm:text-2xl tracking-[0.22em] ${accent.text} leading-tight`}>
            {beat.title}
          </h2>
          {beat.speaker && (
            <p className="font-mono text-[10px] text-muted-foreground/70 italic mt-1">— {beat.speaker}</p>
          )}

          <div className={`mt-3 mb-4 h-px w-full bg-gradient-to-r ${accent.bar} to-transparent`} />

          <CarrierWave kind={beat.kind} active={!done} />

          <div className="mt-4 space-y-3 min-h-[9rem]">
            {rendered.map((r, i) =>
              r.visible ? (
                <p
                  key={i}
                  className={`font-body text-[13px] sm:text-[14px] leading-relaxed ${
                    beat.kind === 'chord' ? 'text-foreground/75 italic' : 'text-foreground/90'
                  }`}
                >
                  {r.plain}
                  {r.garble && <span className={`${accent.text} opacity-50 font-mono`}>{r.garble}</span>}
                  {!done && !r.garble && <span className={`${accent.text} animate-pulse`}>▌</span>}
                </p>
              ) : null,
            )}
          </div>

          {/* Beats that reveal lore say so, so the codex feels earned. */}
          {done && newCodex.length > 0 && (
            <div className="mt-4 pt-2 border-t border-foreground/10">
              <p className="font-mono text-[8px] tracking-[0.25em] text-accent/80">
                ◈ ARCHIVED TO CODEX [K]
              </p>
              <p className="font-mono text-[9px] text-foreground/60 mt-0.5">
                {newCodex.join(' · ')}
              </p>
            </div>
          )}

          <div className="mt-5 flex items-center justify-between gap-3">
            <p className="font-mono text-[8px] tracking-widest text-muted-foreground/40">
              {done ? '[SPACE] CONTINUE' : '[SPACE] SKIP TYPING'}
            </p>
            <button
              onClick={e => { e.stopPropagation(); done ? actions.advanceNarrative() : setRevealed(fullText.length); }}
              className={`font-display text-[11px] tracking-[0.28em] px-5 py-2 border ${accent.border} ${accent.text} transition-colors hover:bg-foreground/[0.06]`}
            >
              {done ? (beat.dismiss ?? DEFAULT_DISMISS[beat.kind]) : 'SKIP'}
            </button>
          </div>
        </div>
      </div>

      <div className="h-[8vh] shrink-0 bg-black/80 border-t border-foreground/10" />
    </div>
  );
}
