import { useRef, useEffect, useState, useCallback } from 'react';
import { StarSystem, Faction, getStarColor, getStarGlow } from '../game/galaxy';
import { ShipPhysics, calcFuelCost } from '../game/travel';
import { GameObjective } from '../game/state';

interface StarMapProps {
  stars: StarSystem[];
  factions: Faction[];
  ship: ShipPhysics;
  selectedStarId: string | null;
  objective: GameObjective;
  playerFuel: number;
  onSelectStar: (id: string | null) => void;
  onPlotCourse: (id: string) => void;
}

export default function StarMap({ stars, factions, ship, selectedStarId, objective, playerFuel, onSelectStar, onPlotCourse }: StarMapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [camera, setCamera] = useState({ x: ship.x, y: ship.y, zoom: 3.5 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [hovered, setHovered] = useState<string | null>(null);
  const [followShip, setFollowShip] = useState(true);
  const animRef = useRef(0);

  // Follow ship when in follow mode
  useEffect(() => {
    if (followShip) {
      setCamera(c => ({
        ...c,
        x: c.x + (ship.x - c.x) * 0.1,
        y: c.y + (ship.y - c.y) * 0.1,
      }));
    }
  }, [ship.x, ship.y, followShip]);

  const worldToScreen = useCallback((wx: number, wy: number, canvas: HTMLCanvasElement) => {
    const cx = canvas.offsetWidth / 2;
    const cy = canvas.offsetHeight / 2;
    return {
      sx: cx + (wx - camera.x) * camera.zoom,
      sy: cy + (wy - camera.y) * camera.zoom,
    };
  }, [camera]);

  const screenToWorld = useCallback((sx: number, sy: number, canvas: HTMLCanvasElement) => {
    const cx = canvas.offsetWidth / 2;
    const cy = canvas.offsetHeight / 2;
    return {
      wx: (sx - cx) / camera.zoom + camera.x,
      wy: (sy - cy) / camera.zoom + camera.y,
    };
  }, [camera]);

  // Render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;

    const resize = () => {
      canvas.width = canvas.offsetWidth * window.devicePixelRatio;
      canvas.height = canvas.offsetHeight * window.devicePixelRatio;
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = (timestamp: number) => {
      const w = canvas.offsetWidth;
      const h = canvas.offsetHeight;
      const dpr = window.devicePixelRatio;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Background
      ctx.fillStyle = 'hsl(230, 25%, 3%)';
      ctx.fillRect(0, 0, w, h);

      // Grid
      ctx.strokeStyle = 'rgba(100,140,180,0.04)';
      ctx.lineWidth = 0.5;
      const gridSize = 50 * camera.zoom;
      const offsetX = (w / 2 - camera.x * camera.zoom) % gridSize;
      const offsetY = (h / 2 - camera.y * camera.zoom) % gridSize;
      for (let x = offsetX; x < w; x += gridSize) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = offsetY; y < h; y += gridSize) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      // Connections — only draw for explored or nearby stars
      ctx.lineWidth = 0.5;
      for (const star of stars) {
        if (!star.explored) continue;
        const { sx, sy } = worldToScreen(star.x, star.y, canvas);
        for (const connId of star.connections) {
          const conn = stars.find(s => s.id === connId)!;
          const { sx: cx2, sy: cy2 } = worldToScreen(conn.x, conn.y, canvas);
          ctx.strokeStyle = 'rgba(0,200,220,0.12)';
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(cx2, cy2); ctx.stroke();
        }
      }

      // Faction territories
      for (const star of stars) {
        if (!star.factionId) continue;
        const faction = factions.find(f => f.id === star.factionId);
        if (!faction) continue;
        const { sx, sy } = worldToScreen(star.x, star.y, canvas);
        const r = 30 * camera.zoom;
        const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
        grad.addColorStop(0, `hsla(${faction.color}, 0.08)`);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
      }

      // Fuel range circle — shows how far the player can travel (UQM starmap pattern)
      const { sx: prx, sy: pry } = worldToScreen(ship.x, ship.y, canvas);
      const fuelRange = (playerFuel / 0.1) * camera.zoom; // fuel / rate * zoom
      ctx.beginPath();
      ctx.arc(prx, pry, fuelRange, 0, Math.PI * 2);
      ctx.strokeStyle = playerFuel < 15 ? 'rgba(255,80,80,0.15)' : 'rgba(0,220,220,0.08)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 8]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Stars

      for (const star of stars) {
        const { sx, sy } = worldToScreen(star.x, star.y, canvas);
        if (sx < -20 || sx > w + 20 || sy < -20 || sy > h + 20) continue;

        const r = Math.max(2.5, star.radius * camera.zoom * 0.8);
        const isSelected = star.id === selectedStarId;
        const isHovered = star.id === hovered;
        const isExplored = star.explored;

        // Glow — bigger and brighter
        const glowR = r * (isSelected ? 6 : isHovered ? 5 : isExplored ? 3 : 1.5);
        const glowGrad = ctx.createRadialGradient(sx, sy, 0, sx, sy, glowR);
        glowGrad.addColorStop(0, isExplored ? getStarGlow(star.starClass) : 'rgba(150,150,150,0.15)');
        glowGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(sx, sy, glowR, 0, Math.PI * 2);
        ctx.fill();

        // Star body — unexplored stars still visible but dimmer
        const displayR = isSelected ? r * 1.5 : isHovered ? r * 1.3 : r;
        ctx.beginPath();
        ctx.arc(sx, sy, displayR, 0, Math.PI * 2);
        ctx.fillStyle = isExplored ? getStarColor(star.starClass) : 'rgba(160,170,180,0.4)';
        ctx.fill();

        // Objective target marker
        if (star.id === objective.targetStarId && objective.revealed) {
          const pulseSize = r * 4 + Math.sin(Date.now() * 0.005) * r * 2;
          ctx.beginPath();
          ctx.arc(sx, sy, pulseSize, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255,200,0,0.5)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,200,0,0.9)';
          ctx.font = `${12 * camera.zoom}px Orbitron`;
          ctx.textAlign = 'center';
          ctx.fillText('◆', sx, sy - pulseSize - 4);
        }

        // Name label
        if (camera.zoom > 0.8 || isSelected || isHovered) {
          ctx.font = `${Math.max(8, 10 * camera.zoom)}px 'Share Tech Mono'`;
          ctx.fillStyle = isSelected ? 'rgba(0,220,220,0.9)' : 'rgba(180,200,220,0.5)';
          ctx.textAlign = 'center';
          ctx.fillText(star.name, sx, sy + displayR + 12 * camera.zoom);
        }
      }

      // Course line
      if (ship.courseTarget) {
        const { sx: sx1, sy: sy1 } = worldToScreen(ship.x, ship.y, canvas);
        const { sx: sx2, sy: sy2 } = worldToScreen(ship.courseTarget.x, ship.courseTarget.y, canvas);
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = 'rgba(0,220,220,0.3)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sx1, sy1);
        ctx.lineTo(sx2, sy2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Player ship — drawn as a directional triangle
      const { sx: psx, sy: psy } = worldToScreen(ship.x, ship.y, canvas);
      const shipSize = 6 * camera.zoom;
      const heading = ship.heading;

      // Thrust trail
      if (ship.thrusting) {
        const trailLen = 12 * camera.zoom;
        const trailX = psx - Math.cos(heading) * trailLen;
        const trailY = psy - Math.sin(heading) * trailLen;
        const trailGrad = ctx.createLinearGradient(psx, psy, trailX, trailY);
        trailGrad.addColorStop(0, 'rgba(0,200,255,0.6)');
        trailGrad.addColorStop(0.5, 'rgba(0,150,255,0.2)');
        trailGrad.addColorStop(1, 'transparent');
        ctx.strokeStyle = trailGrad;
        ctx.lineWidth = 2 * camera.zoom;
        ctx.beginPath();
        ctx.moveTo(psx, psy);
        ctx.lineTo(trailX, trailY);
        ctx.stroke();

        // Engine glow
        const glowGrad = ctx.createRadialGradient(psx, psy, 0, psx, psy, 8 * camera.zoom);
        glowGrad.addColorStop(0, 'rgba(0,200,255,0.3)');
        glowGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(psx, psy, 8 * camera.zoom, 0, Math.PI * 2);
        ctx.fill();
      }

      // Ship body (triangle pointing in heading direction)
      ctx.save();
      ctx.translate(psx, psy);
      ctx.rotate(heading);
      ctx.beginPath();
      ctx.moveTo(shipSize, 0);
      ctx.lineTo(-shipSize * 0.6, -shipSize * 0.5);
      ctx.lineTo(-shipSize * 0.4, 0);
      ctx.lineTo(-shipSize * 0.6, shipSize * 0.5);
      ctx.closePath();
      ctx.fillStyle = 'rgba(0,220,220,0.9)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,255,255,0.6)';
      ctx.lineWidth = 0.5;
      ctx.stroke();
      ctx.restore();

      // Ship radar pulse
      const pulse = 1 + 0.3 * Math.sin(timestamp * 0.003);
      ctx.beginPath();
      ctx.arc(psx, psy, shipSize * 3 * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(0,220,220,0.2)';
      ctx.lineWidth = 0.5;
      ctx.stroke();

      animRef.current = requestAnimationFrame(draw);
    };

    animRef.current = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(animRef.current);
      window.removeEventListener('resize', resize);
    };
  }, [stars, factions, camera, selectedStarId, hovered, ship, worldToScreen]);

  // Mouse interactions
  const handleMouseDown = (e: React.MouseEvent) => {
    setDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const canvas = canvasRef.current!;
    if (dragging) {
      setFollowShip(false);
      const dx = (e.clientX - dragStart.x) / camera.zoom;
      const dy = (e.clientY - dragStart.y) / camera.zoom;
      setCamera(c => ({ ...c, x: c.x - dx, y: c.y - dy }));
      setDragStart({ x: e.clientX, y: e.clientY });
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const { wx, wy } = screenToWorld(mx, my, canvas);

    let closestId: string | null = null;
    let closestDist = 15 / camera.zoom;
    for (const star of stars) {
      const d = Math.hypot(star.x - wx, star.y - wy);
      if (d < closestDist) {
        closestDist = d;
        closestId = star.id;
      }
    }
    setHovered(closestId);
    canvas.style.cursor = closestId ? 'pointer' : 'grab';
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (dragging) {
      const moved = Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y);
      if (moved < 5 && hovered) {
        onSelectStar(hovered);
      } else if (moved < 5) {
        onSelectStar(null);
        setFollowShip(true);
      }
    }
    setDragging(false);
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    // Double-click a star to immediately plot course
    if (hovered) {
      onPlotCourse(hovered);
      setFollowShip(true);
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.9 : 1.1;
    setCamera(c => ({ ...c, zoom: Math.max(0.3, Math.min(4, c.zoom * factor)) }));
  };

  // Touch support
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setDragging(true);
      setDragStart({ x: e.touches[0].clientX, y: e.touches[0].clientY });
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (dragging && e.touches.length === 1) {
      setFollowShip(false);
      const dx = (e.touches[0].clientX - dragStart.x) / camera.zoom;
      const dy = (e.touches[0].clientY - dragStart.y) / camera.zoom;
      setCamera(c => ({ ...c, x: c.x - dx, y: c.y - dy }));
      setDragStart({ x: e.touches[0].clientX, y: e.touches[0].clientY });
    }
  };

  const handleTouchEnd = () => setDragging(false);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onDoubleClick={handleDoubleClick}
      onMouseLeave={() => { setDragging(false); setHovered(null); }}
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      style={{ touchAction: 'none' }}
    />
  );
}
