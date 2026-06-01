// MeleeArena — top-down real-time ship duel canvas.
// Original art and mechanics; no derivative SC2 content.

import { useEffect, useRef } from 'react';
import { useGame } from '../game/GameContext';

const PAD = 20;

export default function MeleeArena() {
  const { state, actions } = useGame();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const melee = state.melee;

  useEffect(() => {
    if (!melee) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const dpr = window.devicePixelRatio;
    canvas.width = melee.arenaW * dpr;
    canvas.height = melee.arenaH * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, melee.arenaW, melee.arenaH);

    // Background — starfield + grid
    ctx.fillStyle = 'rgba(4, 8, 16, 1)';
    ctx.fillRect(0, 0, melee.arenaW, melee.arenaH);
    ctx.strokeStyle = 'rgba(0, 220, 220, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x < melee.arenaW; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, melee.arenaH); ctx.stroke();
    }
    for (let y = 0; y < melee.arenaH; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(melee.arenaW, y); ctx.stroke();
    }

    // Arena border (toroidal hint)
    ctx.strokeStyle = 'rgba(0, 220, 220, 0.25)';
    ctx.setLineDash([6, 6]);
    ctx.strokeRect(0.5, 0.5, melee.arenaW - 1, melee.arenaH - 1);
    ctx.setLineDash([]);

    // Projectiles
    for (const p of melee.projectiles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = p.owner === 'player' ? 'rgba(120, 240, 255, 1)' : 'rgba(255, 120, 90, 1)';
      ctx.shadowBlur = 8;
      ctx.shadowColor = p.owner === 'player' ? 'rgba(0, 220, 255, 0.8)' : 'rgba(255, 80, 60, 0.8)';
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Draw ship helper
    const drawShip = (
      x: number, y: number, heading: number,
      color: string, thrustVis: number, shield: number, maxShield: number
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(heading);
      // Engine flame
      if (thrustVis > 0.05) {
        ctx.beginPath();
        ctx.moveTo(-10, -3);
        ctx.lineTo(-14 - thrustVis * 8, 0);
        ctx.lineTo(-10, 3);
        ctx.closePath();
        ctx.fillStyle = `rgba(255, 180, 80, ${0.4 + thrustVis * 0.5})`;
        ctx.fill();
      }
      // Hull (arrowhead)
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-8, -9);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-8, 9);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      // Shield ring
      if (shield > 0) {
        const pct = shield / maxShield;
        ctx.beginPath();
        ctx.arc(x, y, 18, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(100, 200, 255, ${0.15 + pct * 0.45})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    };

    drawShip(melee.player.x, melee.player.y, melee.player.heading, 'hsl(180, 80%, 55%)', melee.player.thrustVisual, melee.player.shield, melee.player.maxShield);
    drawShip(melee.enemy.x, melee.enemy.y, melee.enemy.heading, 'hsl(0, 70%, 55%)', melee.enemy.thrustVisual, melee.enemy.shield, melee.enemy.maxShield);
  }, [melee]);

  if (!melee) return null;

  const Bar = ({ label, value, max, color }: { label: string; value: number; max: number; color: string }) => (
    <div className="min-w-[120px]">
      <div className="flex justify-between font-mono text-[9px] text-foreground/70">
        <span>{label}</span><span>{Math.round(value)}/{max}</span>
      </div>
      <div className="h-1 bg-secondary/40 rounded-full overflow-hidden mt-0.5">
        <div className="h-full rounded-full transition-all" style={{ width: `${(value / max) * 100}%`, backgroundColor: color }} />
      </div>
    </div>
  );

  const over = melee.result !== 'ongoing';

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-background/95">
      <div className="relative hud-panel rounded-sm p-3 max-w-[95vw]">
        {/* HUD bars */}
        <div className="flex items-center justify-between gap-4 mb-2">
          <div className="flex gap-3 items-center">
            <span className="font-display text-[10px] tracking-widest text-primary">WANDERER</span>
            <Bar label="HULL" value={melee.player.hull} max={melee.player.maxHull} color="hsl(140, 60%, 50%)" />
            <Bar label="SHIELD" value={melee.player.shield} max={melee.player.maxShield} color="hsl(200, 80%, 60%)" />
          </div>
          <div className="flex gap-3 items-center">
            <Bar label="SHIELD" value={melee.enemy.shield} max={melee.enemy.maxShield} color="hsl(200, 60%, 50%)" />
            <Bar label="HULL" value={melee.enemy.hull} max={melee.enemy.maxHull} color="hsl(0, 70%, 55%)" />
            <span className="font-display text-[10px] tracking-widest text-destructive">{melee.enemyName.toUpperCase()}</span>
          </div>
        </div>

        <canvas
          ref={canvasRef}
          style={{ width: melee.arenaW, height: melee.arenaH, maxWidth: '100%' }}
          className="border border-primary/30 bg-black"
        />

        <p className="font-mono text-[9px] text-muted-foreground/60 mt-2 tracking-widest text-center">
          W THRUST • A/D TURN • SPACE FIRE • Q FLEE (REACH EDGE)
        </p>

        {over && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/90">
            <div className="text-center space-y-3">
              <h2 className={`font-display text-2xl tracking-widest ${
                melee.result === 'victory' ? 'text-accent' : melee.result === 'defeat' ? 'text-destructive' : 'text-yellow-400'
              }`}>
                {melee.result === 'victory' ? '◆ VICTORY' : melee.result === 'defeat' ? '✗ DEFEAT' : '↪ DISENGAGED'}
              </h2>
              <p className="font-mono text-[11px] text-foreground/70">
                {melee.result === 'victory' && `Hostile destroyed. Salvage incoming.`}
                {melee.result === 'defeat' && `Your hull failed.`}
                {melee.result === 'fled' && `You break contact and flee.`}
              </p>
              <button
                onClick={() => actions.endMelee(melee.result)}
                className="font-display text-[10px] tracking-widest px-4 py-1.5 border border-primary/50 text-primary hover:bg-primary/10"
              >
                CONTINUE
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
