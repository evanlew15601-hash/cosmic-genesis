import { useRef, useState } from 'react';
import { useStarfield } from '../hooks/useStarfield';

interface TitleScreenProps {
  onNewGame: () => void;
  onContinue?: () => void;
}

export default function TitleScreen({ onNewGame, onContinue }: TitleScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hoveredBtn, setHoveredBtn] = useState<string | null>(null);
  useStarfield(canvasRef, 400);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-background">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* Nebula glow overlays */}
      <div className="absolute inset-0 pointer-events-none">
        <div
          className="absolute w-[600px] h-[600px] rounded-full animate-drift opacity-20"
          style={{
            background: 'radial-gradient(circle, hsl(270 60% 30% / 0.4), transparent 70%)',
            top: '10%',
            left: '60%',
          }}
        />
        <div
          className="absolute w-[500px] h-[500px] rounded-full animate-drift opacity-15"
          style={{
            background: 'radial-gradient(circle, hsl(187 80% 48% / 0.3), transparent 70%)',
            bottom: '20%',
            left: '10%',
            animationDelay: '-7s',
          }}
        />
      </div>

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center justify-center h-full px-4">
        {/* Title */}
        <div className="animate-warp-in text-center mb-16">
          <h1 className="font-display text-5xl sm:text-7xl md:text-8xl font-black tracking-widest text-primary text-glow leading-none">
            ORBITAL
          </h1>
          <h1 className="font-display text-3xl sm:text-5xl md:text-6xl font-light tracking-[0.4em] text-foreground/80 mt-2">
            REQUIEM
          </h1>
          <div className="mt-6 h-px w-48 mx-auto bg-gradient-to-r from-transparent via-primary to-transparent opacity-60" />
          <p className="font-mono text-xs sm:text-sm text-muted-foreground mt-4 tracking-widest uppercase">
            The stars remember what you forget
          </p>
        </div>

        {/* Menu */}
        <nav className="flex flex-col items-center gap-3 animate-warp-in" style={{ animationDelay: '0.3s' }}>
          <TitleButton
            label="NEW VOYAGE"
            active={hoveredBtn === 'new'}
            onHover={() => setHoveredBtn('new')}
            onLeave={() => setHoveredBtn(null)}
            onClick={onNewGame}
          />
          {onContinue && (
            <TitleButton
              label="CONTINUE"
              active={hoveredBtn === 'continue'}
              onHover={() => setHoveredBtn('continue')}
              onLeave={() => setHoveredBtn(null)}
              onClick={onContinue}
            />
          )}
          <TitleButton
            label="CODEX"
            active={hoveredBtn === 'codex'}
            onHover={() => setHoveredBtn('codex')}
            onLeave={() => setHoveredBtn(null)}
            onClick={() => {}}
            disabled
          />
        </nav>

        {/* Version */}
        <p className="absolute bottom-6 font-mono text-[10px] text-muted-foreground/50 tracking-widest">
          v0.1.0 — EXPERIMENTAL BUILD
        </p>
      </div>
    </div>
  );
}

function TitleButton({
  label, active, onHover, onLeave, onClick, disabled,
}: {
  label: string; active: boolean; onHover: () => void; onLeave: () => void;
  onClick: () => void; disabled?: boolean;
}) {
  return (
    <button
      className={`
        font-display text-sm sm:text-base tracking-[0.3em] px-10 py-3 
        border transition-all duration-300 min-w-[240px]
        ${disabled ? 'opacity-30 cursor-not-allowed border-border text-muted-foreground' :
          active
            ? 'border-primary bg-primary/10 text-primary text-glow box-glow'
            : 'border-border/50 text-foreground/70 hover:border-primary/50 hover:text-foreground'}
      `}
      onMouseEnter={onHover}
      onMouseLeave={onLeave}
      onClick={disabled ? undefined : onClick}
    >
      {active && !disabled && <span className="mr-2 text-primary">›</span>}
      {label}
    </button>
  );
}
