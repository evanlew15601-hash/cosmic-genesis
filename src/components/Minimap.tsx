// Minimap — corner overview of full galaxy (UQM-style)
// Shows all stars, player position, explored status, objective marker

import { useRef, useEffect } from 'react';
import { useGame } from '../game/GameContext';
import { getStarColor } from '../game/galaxy';

const SIZE = 140;
const PADDING = 8;
const GALAXY_SIZE = 1000;

export default function Minimap() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { state, actions } = useGame();
  const animRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const dpr = window.devicePixelRatio;
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, SIZE, SIZE);

      // Background
      ctx.fillStyle = 'rgba(8, 12, 20, 0.85)';
      ctx.fillRect(0, 0, SIZE, SIZE);

      // Border
      ctx.strokeStyle = 'rgba(0, 220, 220, 0.15)';
      ctx.lineWidth = 1;
      ctx.strokeRect(0.5, 0.5, SIZE - 1, SIZE - 1);

      const scale = (SIZE - PADDING * 2) / GALAXY_SIZE;
      const toX = (wx: number) => PADDING + wx * scale;
      const toY = (wy: number) => PADDING + wy * scale;

      // Faction territories — subtle fills
      for (const star of state.stars) {
        if (!star.factionId || !star.explored) continue;
        const faction = state.factions.find(f => f.id === star.factionId);
        if (!faction) continue;
        const sx = toX(star.x);
        const sy = toY(star.y);
        const parts = faction.color.split(' ');
        ctx.fillStyle = `hsla(${parts[0]}, ${parts[1]}, ${parts[2]}, 0.12)`;
        ctx.beginPath();
        ctx.arc(sx, sy, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Stars
      for (const star of state.stars) {
        const sx = toX(star.x);
        const sy = toY(star.y);
        const r = star.explored ? 1.5 : 0.8;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fillStyle = star.explored ? getStarColor(star.starClass) : 'rgba(100,110,120,0.3)';
        ctx.fill();
      }

      // Objective marker — pulsing
      if (state.objective.revealed && !state.objective.completed) {
        const target = state.stars.find(s => s.id === state.objective.targetStarId);
        if (target) {
          const tx = toX(target.x);
          const ty = toY(target.y);
          const pulse = 3 + Math.sin(Date.now() * 0.005) * 1.5;
          ctx.beginPath();
          ctx.arc(tx, ty, pulse, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255, 200, 0, 0.7)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // Active job destination markers — green diamonds
      const activeJobs = state.jobs.filter(j => state.player.activeJobIds.includes(j.id));
      for (const j of activeJobs) {
        const dest = state.stars.find(s => s.id === j.destStarId);
        if (!dest) continue;
        const dx = toX(dest.x);
        const dy = toY(dest.y);
        const pulse = 2.5 + Math.sin(Date.now() * 0.006) * 1;
        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = 'rgba(80, 230, 140, 0.85)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-pulse, -pulse, pulse * 2, pulse * 2);
        ctx.restore();
      }

      // Player position — bright cyan dot
      const px = toX(state.ship.x);
      const py = toY(state.ship.y);

      // Player glow
      const glow = ctx.createRadialGradient(px, py, 0, px, py, 6);
      glow.addColorStop(0, 'rgba(0, 220, 255, 0.5)');
      glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();

      // Player dot
      ctx.beginPath();
      ctx.arc(px, py, 2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 240, 255, 1)';
      ctx.fill();

      // Fuel range circle on minimap
      const fuelRange = (state.player.fuel / 0.1) * scale;
      if (fuelRange > 2) {
        ctx.beginPath();
        ctx.arc(px, py, Math.min(fuelRange, SIZE / 2), 0, Math.PI * 2);
        ctx.strokeStyle = state.player.fuel < 15 ? 'rgba(255,80,80,0.2)' : 'rgba(0,220,220,0.1)';
        ctx.lineWidth = 0.5;
        ctx.setLineDash([2, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Course line
      if (state.ship.courseTarget) {
        const cx = toX(state.ship.courseTarget.x);
        const cy = toY(state.ship.courseTarget.y);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(cx, cy);
        ctx.strokeStyle = 'rgba(0, 220, 220, 0.3)';
        ctx.lineWidth = 0.5;
        ctx.setLineDash([2, 2]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      animRef.current = requestAnimationFrame(draw);
    };

    animRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animRef.current);
  }, [state.stars, state.factions, state.ship, state.objective, state.player.fuel, state.jobs, state.player.activeJobIds]);

  const handleClick = (e: React.MouseEvent) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const scale = (SIZE - PADDING * 2) / GALAXY_SIZE;
    const wx = (mx - PADDING) / scale;
    const wy = (my - PADDING) / scale;

    // Find nearest star
    let closest: string | null = null;
    let closestDist = 30;
    for (const star of state.stars) {
      const d = Math.hypot(star.x - wx, star.y - wy);
      if (d < closestDist) {
        closestDist = d;
        closest = star.id;
      }
    }
    if (closest) actions.selectStar(closest);
  };

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-auto cursor-crosshair"
      style={{ width: SIZE, height: SIZE }}
      onClick={handleClick}
      title="Galaxy Map"
    />
  );
}
