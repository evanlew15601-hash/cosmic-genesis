// StarMap — main galaxy view canvas (uses GameContext, no prop drilling)

import { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { getStarColor, getStarGlow } from '../game/galaxy';
import { useGame } from '../game/GameContext';
import { getMineralValue } from '../game/planets';
import { getCargoUsed } from '../game/cargo';
import { getModuleEffect } from '../game/crew';
import { getManifestUsed } from '../game/jobs';
import Star3D from './three/Star3D';
import StarMapScene3D from './three/StarMapScene3D';
import { APERTURE_ENTRY_RADIUS, apertureCycle } from '../game/quasispace';

export default function StarMap() {
  const { state, actions } = useGame();
  const { stars, factions, ship, selectedStarId, objective, player, apertures, tick } = state;
  const playerFuel = player.fuel;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [camera, setCamera] = useState({ x: ship.x, y: ship.y, zoom: 2.5 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [hovered, setHovered] = useState<string | null>(null);
  const [followShip, setFollowShip] = useState(true);
  const [jobHoverDestId, setJobHoverDestId] = useState<string | null>(null);
  const [jobHoverPos, setJobHoverPos] = useState<{ x: number; y: number } | null>(null);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const animRef = useRef(0);

  const activeJobs = useMemo(
    () => state.jobs.filter(j => player.activeJobIds.includes(j.id)),
    [state.jobs, player.activeJobIds],
  );
  const jobsByDest = useMemo(() => {
    const m = new Map<string, typeof activeJobs>();
    for (const j of activeJobs) {
      const arr = m.get(j.destStarId) ?? [];
      arr.push(j);
      m.set(j.destStarId, arr);
    }
    return m;
  }, [activeJobs]);

  useEffect(() => {
    if (followShip) {
      setCamera(c => ({ ...c, x: c.x + (ship.x - c.x) * 0.12, y: c.y + (ship.y - c.y) * 0.12 }));
    }
  }, [ship.x, ship.y, followShip]);

  const worldToScreen = useCallback((wx: number, wy: number, canvas: HTMLCanvasElement) => {
    const cx = canvas.offsetWidth / 2;
    const cy = canvas.offsetHeight / 2;
    return { sx: cx + (wx - camera.x) * camera.zoom, sy: cy + (wy - camera.y) * camera.zoom };
  }, [camera]);

  const screenToWorld = useCallback((sx: number, sy: number, canvas: HTMLCanvasElement) => {
    const cx = canvas.offsetWidth / 2;
    const cy = canvas.offsetHeight / 2;
    return { wx: (sx - cx) / camera.zoom + camera.x, wy: (sy - cy) / camera.zoom + camera.y };
  }, [camera]);

  // Render
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;

    const resize = () => {
      canvas.width = canvas.offsetWidth * window.devicePixelRatio;
      canvas.height = canvas.offsetHeight * window.devicePixelRatio;
      setViewport({ width: canvas.offsetWidth, height: canvas.offsetHeight });
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      const w = canvas.offsetWidth;
      const h = canvas.offsetHeight;
      const dpr = window.devicePixelRatio;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Dark, restrained playfield so navigable stars read immediately.
      ctx.fillStyle = 'hsla(230, 25%, 3%, 0.9)';
      ctx.fillRect(0, 0, w, h);

      // Grid
      ctx.strokeStyle = 'rgba(100,140,180,0.03)';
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

      // Connections
      ctx.lineWidth = 0.5;
      ctx.strokeStyle = 'rgba(0,200,220,0.08)';
      for (const star of stars) {
        if (!star.explored) continue;
        const { sx, sy } = worldToScreen(star.x, star.y, canvas);
        for (const connId of star.connections) {
          const conn = stars.find(s => s.id === connId);
          if (!conn) continue;
          const { sx: cx2, sy: cy2 } = worldToScreen(conn.x, conn.y, canvas);
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(cx2, cy2); ctx.stroke();
        }
      }

      // Faction territory
      for (const star of stars) {
        if (!star.factionId || !star.explored) continue;
        const faction = factions.find(f => f.id === star.factionId);
        if (!faction) continue;
        const { sx, sy } = worldToScreen(star.x, star.y, canvas);
        const r = 25 * camera.zoom;
        const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
        const [hue, sat, lit] = faction.color.split(' ');
        grad.addColorStop(0, `hsla(${hue}, ${sat}, ${lit}, 0.06)`);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fuel range circle
      const { sx: prx, sy: pry } = worldToScreen(ship.x, ship.y, canvas);
      const fuelRange = (playerFuel / 0.1) * camera.zoom;
      ctx.beginPath();
      ctx.arc(prx, pry, fuelRange, 0, Math.PI * 2);
      ctx.strokeStyle = playerFuel < 15 ? 'rgba(255,80,80,0.1)' : 'rgba(0,220,220,0.06)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 8]);
      ctx.stroke();
      ctx.setLineDash([]);

       // Stars
      for (const star of stars) {
        const { sx, sy } = worldToScreen(star.x, star.y, canvas);
        if (sx < -30 || sx > w + 30 || sy < -30 || sy > h + 30) continue;

        const r = Math.max(2, star.radius * camera.zoom * 0.7);
        const isSelected = star.id === selectedStarId;
        const isHovered = star.id === hovered;
        const isExplored = star.explored;

         const glowR = r * (isSelected ? 4.2 : isHovered ? 3.2 : isExplored ? 2.1 : 1.1);
        const glowGrad = ctx.createRadialGradient(sx, sy, 0, sx, sy, glowR);
        glowGrad.addColorStop(0, isExplored ? getStarGlow(star.starClass) : 'rgba(150,150,150,0.08)');
        glowGrad.addColorStop(1, 'transparent');
        const displayR = isSelected ? r * 1.4 : isHovered ? r * 1.2 : r;
         ctx.fillStyle = glowGrad;
         ctx.beginPath();
         ctx.arc(sx, sy, glowR, 0, Math.PI * 2);
         ctx.fill();

        ctx.beginPath();
        ctx.arc(sx, sy, displayR, 0, Math.PI * 2);
        ctx.fillStyle = isExplored ? getStarColor(star.starClass) : 'rgba(160,170,180,0.3)';
        ctx.fill();

        if (isSelected) {
          ctx.beginPath();
          ctx.arc(sx, sy, displayR + 4, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(0,220,220,0.6)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        if (star.id === objective.targetStarId && objective.revealed) {
          const pulseSize = r * 4 + Math.sin(Date.now() * 0.004) * r * 1.5;
          ctx.beginPath();
          ctx.arc(sx, sy, pulseSize, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255,200,0,0.4)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        if ((camera.zoom > 1.5 && isExplored) || isSelected || isHovered) {
          ctx.font = `${Math.max(8, 9 * camera.zoom)}px 'Share Tech Mono'`;
          ctx.fillStyle = isSelected ? 'rgba(0,220,220,0.9)' : 'rgba(180,200,220,0.4)';
          ctx.textAlign = 'center';
          ctx.fillText(star.name, sx, sy + displayR + 10 * camera.zoom);
        }
      }

      // Quasispace apertures — a breathing ring off certain stars. Bright and
      // rotating while open, a dim dashed outline while shut.
      for (const ap of apertures) {
        const { sx, sy } = worldToScreen(ap.x, ap.y, canvas);
        if (sx < -60 || sx > w + 60 || sy < -60 || sy > h + 60) continue;
        const cyc = apertureCycle(ap, tick);
        const ringR = Math.max(9, APERTURE_ENTRY_RADIUS * camera.zoom * 0.55);
        const spin = Date.now() * 0.0011;

        if (cyc.open) {
          const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, ringR * 1.8);
          grad.addColorStop(0, 'rgba(120,255,220,0.10)');
          grad.addColorStop(1, 'transparent');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(sx, sy, ringR * 1.8, 0, Math.PI * 2);
          ctx.fill();

          for (let arc = 0; arc < 3; arc++) {
            const a0 = spin * (arc % 2 === 0 ? 1 : -1) + (arc * Math.PI * 2) / 3;
            ctx.beginPath();
            ctx.lineWidth = 1.6;
            ctx.strokeStyle = `rgba(140,255,225,${0.75 - arc * 0.18})`;
            ctx.arc(sx, sy, ringR - arc * 2.5, a0, a0 + Math.PI * 1.1);
            ctx.stroke();
          }
          ctx.font = "9px 'Share Tech Mono'";
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(140,255,225,0.9)';
          ctx.fillText(`◍ ${ap.code} OPEN`, sx, sy - ringR - 6);
        } else {
          ctx.setLineDash([2, 4]);
          ctx.beginPath();
          ctx.lineWidth = 1;
          ctx.strokeStyle = 'rgba(120,200,190,0.22)';
          ctx.arc(sx, sy, ringR * 0.8, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          if (camera.zoom > 1.4) {
            ctx.font = "8px 'Share Tech Mono'";
            ctx.textAlign = 'center';
            ctx.fillStyle = 'rgba(120,200,190,0.35)';
            ctx.fillText(`${ap.code} ${Math.ceil(cyc.ticksToFlip / 60)}s`, sx, sy - ringR - 4);
          }
        }
      }

      // Active job destination markers — faction-colored diamonds + labels
      for (const [destId, jobs] of jobsByDest) {
        const dest = stars.find(s => s.id === destId);
        if (!dest) continue;
        const { sx, sy } = worldToScreen(dest.x, dest.y, canvas);
        if (sx < -80 || sx > w + 80 || sy < -80 || sy > h + 80) continue;
        const faction = factions.find(f => f.id === jobs[0].factionId);
        const [fh, fs, fl] = (faction?.color ?? '150 80% 60%').split(' ');
        const stroke = `hsla(${fh}, ${fs}, ${fl}, 0.95)`;
        const fill = `hsla(${fh}, ${fs}, ${fl}, 0.18)`;
        const baseR = Math.max(10, 14 * Math.min(camera.zoom, 2));
        const pulse = baseR + Math.sin(Date.now() * 0.005) * 2;

        const isJobHover = destId === jobHoverDestId;

        // Diamond marker
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = isJobHover ? `hsla(${fh}, ${fs}, ${fl}, 0.35)` : fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = isJobHover ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.rect(-pulse, -pulse, pulse * 2, pulse * 2);
        ctx.fill();
        ctx.stroke();
        if (isJobHover) {
          ctx.strokeStyle = `hsla(${fh}, ${fs}, ${fl}, 0.45)`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.rect(-pulse - 4, -pulse - 4, (pulse + 4) * 2, (pulse + 4) * 2);
          ctx.stroke();
        }
        ctx.restore();

        // Label box: faction tag + JOB count
        const factionLabel = (faction?.name ?? 'JOB').toUpperCase();
        const countLabel = jobs.length > 1 ? ` ×${jobs.length}` : '';
        const label = `▸ ${factionLabel}${countLabel}`;
        ctx.font = "10px 'Share Tech Mono'";
        ctx.textAlign = 'left';
        const padX = 5;
        const padY = 3;
        const textW = ctx.measureText(label).width;
        const boxX = sx + pulse + 6;
        const boxY = sy - 8;
        ctx.fillStyle = 'rgba(8, 12, 20, 0.85)';
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.rect(boxX, boxY, textW + padX * 2, 16);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = `hsla(${fh}, ${fs}, ${Math.min(85, parseFloat(fl) + 15)}%, 1)`;
        ctx.fillText(label, boxX + padX, boxY + 11 + padY - 3);
      }

      // Course line
      if (ship.courseTarget) {
        const { sx: sx1, sy: sy1 } = worldToScreen(ship.x, ship.y, canvas);
        const { sx: sx2, sy: sy2 } = worldToScreen(ship.courseTarget.x, ship.courseTarget.y, canvas);
        ctx.setLineDash([3, 5]);
        ctx.strokeStyle = 'rgba(0,220,220,0.25)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(sx1, sy1); ctx.lineTo(sx2, sy2); ctx.stroke();
        ctx.setLineDash([]);
      }

      // Player ship is rendered by StarMapScene3D overlay; draw only a faint
      // halo at the ship position so the 2D layer doesn't compete with the model.
      const { sx: psx, sy: psy } = worldToScreen(ship.x, ship.y, canvas);
      const haloR = Math.max(12, 9 * camera.zoom);
      const haloGrad = ctx.createRadialGradient(psx, psy, 0, psx, psy, haloR);
      haloGrad.addColorStop(0, 'rgba(0,220,255,0.18)');
      haloGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(psx, psy, haloR, 0, Math.PI * 2);
      ctx.fill();

      animRef.current = requestAnimationFrame(draw);
    };

    animRef.current = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(animRef.current); window.removeEventListener('resize', resize); };
  }, [stars, factions, camera, selectedStarId, hovered, ship, worldToScreen, objective, playerFuel, jobsByDest, jobHoverDestId, apertures, tick]);

  // Mouse handlers
  const getJobTargetAtCanvasPoint = useCallback((mx: number, my: number, canvas: HTMLCanvasElement) => {
    let closestId: string | null = null;
    let closestDist = 26;

    for (const destId of jobsByDest.keys()) {
      const dest = stars.find(s => s.id === destId);
      if (!dest) continue;
      const { sx, sy } = worldToScreen(dest.x, dest.y, canvas);
      const d = Math.hypot(sx - mx, sy - my);
      if (d < closestDist) {
        closestDist = d;
        closestId = destId;
      }
    }

    return closestId;
  }, [jobsByDest, stars, worldToScreen]);

  const getTargetAtCanvasPoint = useCallback((mx: number, my: number, canvas: HTMLCanvasElement) => {
    const jobTarget = getJobTargetAtCanvasPoint(mx, my, canvas);
    if (jobTarget) return jobTarget;

    let closestId: string | null = null;
    let closestDist = Infinity;

    for (const star of stars) {
      const { sx, sy } = worldToScreen(star.x, star.y, canvas);
      const d = Math.hypot(sx - mx, sy - my);
      const hitRadius = Math.max(20, star.radius * camera.zoom * 3.2);
      if (d <= hitRadius && d < closestDist) {
        closestDist = d;
        closestId = star.id;
      }
    }

    return closestId;
  }, [camera.zoom, getJobTargetAtCanvasPoint, stars, worldToScreen]);

  const commitStarCourse = useCallback((targetId: string) => {
    actions.selectStar(targetId);
    actions.plotCourse(targetId);
    setFollowShip(true);
  }, [actions]);

  const dragAnchorRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);
  const lastTouchSelectAtRef = useRef(0);

  const handleMouseDown = (e: React.MouseEvent) => {
    suppressClickRef.current = false;
    setDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
    dragAnchorRef.current = { x: e.clientX, y: e.clientY };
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
    const jobHit = getJobTargetAtCanvasPoint(mx, my, canvas);
    setJobHoverDestId(jobHit);
    setJobHoverPos(jobHit ? { x: mx, y: my } : null);

    const closestId = getTargetAtCanvasPoint(mx, my, canvas);
    setHovered(closestId);
    canvas.style.cursor = (closestId || jobHit) ? 'pointer' : dragging ? 'grabbing' : 'default';
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    const dragAnchor = dragAnchorRef.current;
    dragAnchorRef.current = null;
    if (dragging && canvas && dragAnchor) {
      const moved = Math.hypot(e.clientX - dragAnchor.x, e.clientY - dragAnchor.y);
      suppressClickRef.current = moved >= 5;
    }
    setDragging(false);
  };

  const handleCanvasClick = (e: React.MouseEvent) => {
    if (Date.now() - lastTouchSelectAtRef.current < 450) return;
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const target = getTargetAtCanvasPoint(mx, my, canvas);
    if (target) {
      commitStarCourse(target);
    } else {
      actions.selectStar(null);
    }
    setFollowShip(true);
  };

  const handleDoubleClick = () => {
    const target = hovered ?? jobHoverDestId;
    if (target) { actions.plotCourse(target); setFollowShip(true); }
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.9 : 1.1;
    setCamera(c => ({ ...c, zoom: Math.max(0.8, Math.min(6, c.zoom * factor)) }));
  };

  const tapStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setDragging(true);
      setDragStart({ x: e.touches[0].clientX, y: e.touches[0].clientY });
      tapStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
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
  const handleTouchEnd = (e: React.TouchEvent) => {
    const canvas = canvasRef.current;
    const start = tapStartRef.current;
    tapStartRef.current = null;
    setDragging(false);
    if (!canvas || !start) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const moved = Math.hypot(touch.clientX - start.x, touch.clientY - start.y);
    if (moved > 8) return;
    const rect = canvas.getBoundingClientRect();
    const mx = touch.clientX - rect.left;
    const my = touch.clientY - rect.top;
    const closestId = getTargetAtCanvasPoint(mx, my, canvas);
    if (closestId) {
      lastTouchSelectAtRef.current = Date.now();
      commitStarCourse(closestId);
    } else {
      actions.selectStar(null);
      setFollowShip(true);
    }
  };

  // Tooltip data for hovered job marker
  const hoveredJobs = jobHoverDestId ? jobsByDest.get(jobHoverDestId) ?? [] : [];
  const hoveredDestStar = jobHoverDestId ? stars.find(s => s.id === jobHoverDestId) : null;

  // Side panel: jobs related to the selected star
  const selectedStar = selectedStarId ? stars.find(s => s.id === selectedStarId) ?? null : null;
  const selectedActiveJobs = useMemo(
    () => (selectedStarId ? activeJobs.filter(j => j.destStarId === selectedStarId) : []),
    [activeJobs, selectedStarId],
  );
  const selectedAvailableJobs = useMemo(
    () => (selectedStarId
      ? state.jobs.filter(j => j.status === 'available' && j.originStarId === selectedStarId)
      : []),
    [state.jobs, selectedStarId],
  );

  // "Current" star = where the ship is docked, or the nearest star within dock range.
  const DOCK_RANGE = 6; // matches travel.DOCK_THRESHOLD; small overestimate is fine for UI gate
  const currentStarId = useMemo(() => {
    if (ship.dockedAtStarId) return ship.dockedAtStarId;
    if (!state.nearestStarId) return null;
    const ns = stars.find(s => s.id === state.nearestStarId);
    if (!ns) return null;
    return Math.hypot(ns.x - ship.x, ns.y - ship.y) < DOCK_RANGE ? ns.id : null;
  }, [ship.dockedAtStarId, ship.x, ship.y, state.nearestStarId, stars]);
  const currentStar = currentStarId ? stars.find(s => s.id === currentStarId) ?? null : null;
  const deliverableJobs = useMemo(
    () => (currentStarId ? activeJobs.filter(j => j.destStarId === currentStarId) : []),
    [activeJobs, currentStarId],
  );
  const canDeliverNow = deliverableJobs.length > 0 && state.phase !== 'docked';
  const deliverableTotal = deliverableJobs.reduce((s, j) => s + j.reward, 0);

  const showJobsPanel =
    (!!selectedStar && (selectedActiveJobs.length > 0 || selectedAvailableJobs.length > 0))
    || canDeliverNow;

  const dockedHere = state.phase === 'docked' && ship.dockedAtStarId === selectedStarId;

  // Cargo capacity tracking for accept-job previews
  const cargoCapacity = player.cargoCapacity + (getModuleEffect(player.modules).cargoBonus ?? 0);
  const manifestUsed = getManifestUsed(state.jobs.filter(j => player.activeJobIds.includes(j.id)));
  const cargoUsed = getCargoUsed(player.cargo) + manifestUsed;
  const cargoFree = Math.max(0, cargoCapacity - cargoUsed);
  const cargoPct = cargoCapacity > 0 ? cargoUsed / cargoCapacity : 0;
  const nearCap = cargoPct >= 0.8;
  const screenProject = useCallback((wx: number, wy: number) => {
    const cx = viewport.width / 2;
    const cy = viewport.height / 2;
    return { sx: cx + (wx - camera.x) * camera.zoom, sy: cy + (wy - camera.y) * camera.zoom };
  }, [camera, viewport.height, viewport.width]);
  const visibleStars3D = useMemo(() => stars
    .map((star) => {
      const { sx, sy } = screenProject(star.x, star.y);
      const inView = sx >= -48 && sx <= viewport.width + 48 && sy >= -48 && sy <= viewport.height + 48;
      if (!inView) return null;
      const r = Math.max(2, star.radius * camera.zoom * 0.7);
      return {
        id: star.id,
        x: sx,
        y: sy,
        scale: Math.max(6, r * 1.7),
        starClass: star.starClass,
        explored: star.explored,
        selected: star.id === selectedStarId,
        objective: star.id === objective.targetStarId && objective.revealed,
      };
    })
    .filter((star): star is NonNullable<typeof star> => Boolean(star)), [camera.zoom, objective.revealed, objective.targetStarId, screenProject, selectedStarId, stars, viewport.height, viewport.width]);
  const playerShip3D = useMemo(() => {
    const { sx, sy } = screenProject(ship.x, ship.y);
    return { x: sx, y: sy, heading: ship.heading, thrusting: ship.thrusting, kind: 'player' as const };
  }, [screenProject, ship.heading, ship.thrusting, ship.x, ship.y]);

  return (
    <div className="relative w-full h-full">
      <canvas
        ref={canvasRef}
        className="relative z-[1] w-full h-full"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onClick={handleCanvasClick}
        onDoubleClick={handleDoubleClick}
        onMouseLeave={() => { setDragging(false); setHovered(null); setJobHoverDestId(null); setJobHoverPos(null); }}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{ touchAction: 'none' }}
      />
      {viewport.width > 0 && viewport.height > 0 && (
        <StarMapScene3D
          width={viewport.width}
          height={viewport.height}
          stars={visibleStars3D}
          ship={playerShip3D}
        />
      )}
      <div className="pointer-events-none absolute inset-0 z-[3]">
        {visibleStars3D.map((star) => {
          const hitSize = Math.max(36, star.scale * 3.2);
          return (
            <button
              key={`hit-${star.id}`}
              type="button"
              aria-label={`Set course to ${stars.find(s => s.id === star.id)?.name ?? 'star'}`}
              className="pointer-events-auto absolute rounded-full bg-transparent p-0 outline-none"
              style={{
                left: star.x - hitSize / 2,
                top: star.y - hitSize / 2,
                width: hitSize,
                height: hitSize,
              }}
              onPointerDown={(event) => {
                event.stopPropagation();
                dragAnchorRef.current = { x: event.clientX, y: event.clientY };
              }}
              onPointerUp={(event) => {
                event.stopPropagation();
                const anchor = dragAnchorRef.current;
                dragAnchorRef.current = null;
                if (anchor && Math.hypot(event.clientX - anchor.x, event.clientY - anchor.y) > 8) return;
                commitStarCourse(star.id);
              }}
              onPointerEnter={() => setHovered(star.id)}
              onPointerLeave={() => setHovered(null)}
              onDoubleClick={(event) => {
                event.stopPropagation();
                commitStarCourse(star.id);
              }}
            />
          );
        })}
      </div>
      {jobHoverPos && hoveredDestStar && hoveredJobs.length > 0 && (() => {
        const faction = factions.find(f => f.id === hoveredJobs[0].factionId);
        const [fh, fs, fl] = (faction?.color ?? '150 80% 60%').split(' ');
        const accent = `hsl(${fh}, ${fs}, ${fl})`;
        const canvas = canvasRef.current;
        const cw = canvas?.offsetWidth ?? 0;
        const tipLeft = Math.min(jobHoverPos.x + 16, cw - 272);
        const tipTop = Math.max(8, jobHoverPos.y + 16);
        return (
          <div
            className="pointer-events-none absolute z-10 w-64 rounded-sm border bg-background/95 p-2 font-mono text-[11px] text-foreground shadow-lg backdrop-blur-sm"
            style={{ left: tipLeft, top: tipTop, borderColor: accent }}
          >
            <div className="mb-1 flex items-center justify-between border-b pb-1" style={{ borderColor: `${accent}55` }}>
              <span className="text-[10px] uppercase tracking-wider" style={{ color: accent }}>
                ▸ {faction?.name ?? 'Unknown'}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {hoveredJobs.length} JOB{hoveredJobs.length > 1 ? 'S' : ''}
              </span>
            </div>
            <div className="mb-1 text-[10px] text-muted-foreground">
              DEST: <span className="text-foreground">{hoveredDestStar.name}</span>
            </div>
            <div className="space-y-1.5">
              {hoveredJobs.slice(0, 4).map(j => {
                const origin = stars.find(s => s.id === j.originStarId);
                return (
                  <div key={j.id} className="rounded-sm border-l-2 pl-1.5" style={{ borderColor: accent }}>
                    <div className="flex items-center justify-between">
                      <span className="uppercase">{j.cargoType} ×{j.cargoQty}</span>
                      <span style={{ color: accent }}>+{j.reward} CR</span>
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      {origin?.name ?? '???'} → {hoveredDestStar.name}
                      {' · base ~'}{getMineralValue(j.cargoType) * j.cargoQty} CR
                    </div>
                  </div>
                );
              })}
              {hoveredJobs.length > 4 && (
                <div className="text-[10px] text-muted-foreground">+{hoveredJobs.length - 4} more…</div>
              )}
            </div>
            <div className="mt-1.5 border-t pt-1 text-[10px] text-muted-foreground" style={{ borderColor: `${accent}33` }}>
              CLICK: select · DBL-CLICK: plot course
            </div>
          </div>
        );
      })()}

      {showJobsPanel && (() => {
        const factionOf = (id: string) => factions.find(f => f.id === id);
        const accentOf = (fid: string) => {
          const f = factionOf(fid);
          const [h, s, l] = (f?.color ?? '150 80% 60%').split(' ');
          return `hsl(${h}, ${s}, ${l})`;
        };
        const headerStar = selectedStar ?? currentStar;
        return (
          <div className="pointer-events-auto absolute right-2 top-2 z-20 w-72 max-h-[calc(100%-1rem)] overflow-y-auto rounded-sm border border-primary/40 bg-background/95 p-2 font-mono text-[11px] text-foreground shadow-lg backdrop-blur-sm">
            <div className="mb-2 flex items-center justify-between gap-2 border-b border-primary/30 pb-1">
              <div className="flex items-center gap-2">
                {headerStar && <Star3D starClass={headerStar.starClass} size={44} />}
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-primary">▸ Jobs</div>
                  <div className="text-foreground">{headerStar?.name ?? '—'}</div>
                </div>
              </div>
              <button
                className="text-[10px] text-muted-foreground hover:text-foreground"
                onClick={() => actions.selectStar(null)}
              >
                ✕
              </button>
            </div>

            {canDeliverNow && currentStar && (
              <div className="mb-2 rounded-sm border border-emerald-400/50 bg-emerald-400/10 p-1.5">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-wider text-emerald-300">
                    ◆ Deliverable here ({deliverableJobs.length})
                  </span>
                  <span className="text-[10px] text-emerald-300">+{deliverableTotal} CR</span>
                </div>
                <div className="space-y-1 mb-1.5">
                  {deliverableJobs.map(j => {
                    const accent = accentOf(j.factionId);
                    return (
                      <div key={j.id} className="flex items-center justify-between border-l-2 pl-1.5 text-[10px]" style={{ borderColor: accent }}>
                        <span className="uppercase">{j.cargoType} ×{j.cargoQty}</span>
                        <span className="text-muted-foreground">
                          {factionOf(j.factionId)?.name ?? 'Client'} · +{j.reward} CR
                        </span>
                      </div>
                    );
                  })}
                </div>
                <button
                  className="w-full rounded-sm border border-emerald-400/60 bg-emerald-400/20 px-1.5 py-1 text-[10px] uppercase tracking-wider text-emerald-200 hover:bg-emerald-400/30"
                  onClick={() => actions.dockAtNearestStar()}
                  title="Dock at this station to complete all deliveries"
                >
                  ▸ Deliver All ({deliverableJobs.length}) · +{deliverableTotal} CR
                </button>
              </div>
            )}

            {selectedStar && (
              <div className="mb-2 rounded-sm border border-primary/20 bg-muted/10 p-1.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="uppercase tracking-wider text-muted-foreground">Cargo</span>
                  <span className={nearCap ? 'text-amber-400' : 'text-foreground'}>
                    {cargoUsed}/{cargoCapacity} · {cargoFree} free
                  </span>
                </div>
                <div className="mt-1 h-1 w-full overflow-hidden rounded-sm bg-muted/30">
                  <div
                    className={`h-full transition-all ${cargoPct >= 1 ? 'bg-destructive' : nearCap ? 'bg-amber-400' : 'bg-primary'}`}
                    style={{ width: `${Math.min(100, cargoPct * 100)}%` }}
                  />
                </div>
                {manifestUsed > 0 && (
                  <div className="mt-0.5 text-[10px] text-muted-foreground">
                    Manifests reserve {manifestUsed} u
                  </div>
                )}
                {nearCap && (
                  <div className="mt-0.5 text-[10px] text-amber-400">
                    ⚠ Near capacity — accepting more may not fit.
                  </div>
                )}
              </div>
            )}



            {selectedActiveJobs.length > 0 && (
              <div className="mb-2">
                <div className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                  Active deliveries ({selectedActiveJobs.length})
                </div>
                <div className="space-y-1.5">
                  {selectedActiveJobs.map(j => {
                    const origin = stars.find(s => s.id === j.originStarId);
                    const accent = accentOf(j.factionId);
                    return (
                      <div key={j.id} className="rounded-sm border-l-2 bg-muted/20 p-1.5 pl-2" style={{ borderColor: accent }}>
                        <div className="flex items-center justify-between">
                          <span className="uppercase">{j.cargoType} ×{j.cargoQty}</span>
                          <span style={{ color: accent }}>+{j.reward} CR</span>
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {origin?.name ?? '???'} → {selectedStar?.name}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {factionOf(j.factionId)?.name ?? 'Client'} · base ~{getMineralValue(j.cargoType) * j.cargoQty} CR
                        </div>
                        <div className="mt-1 flex gap-1">
                          <button
                            className="flex-1 rounded-sm border border-primary/40 px-1.5 py-0.5 text-[10px] uppercase hover:bg-primary/10"
                            onClick={() => { actions.plotCourse(j.destStarId); setFollowShip(true); }}
                          >
                            Track
                          </button>
                          <button
                            className="flex-1 rounded-sm border border-destructive/40 px-1.5 py-0.5 text-[10px] uppercase text-destructive hover:bg-destructive/10"
                            onClick={() => actions.abandonJob(j.id)}
                          >
                            Abandon
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {selectedAvailableJobs.length > 0 && (
              <div>
                <div className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                  Available here ({selectedAvailableJobs.length})
                </div>
                <div className="space-y-1.5">
                  {selectedAvailableJobs.map(j => {
                    const dest = stars.find(s => s.id === j.destStarId);
                    const accent = accentOf(j.factionId);
                    const taken = player.activeJobIds.includes(j.id);
                    const fits = cargoFree >= j.cargoQty;
                    const afterUsed = cargoUsed + j.cargoQty;
                    return (
                      <div key={j.id} className="rounded-sm border-l-2 bg-muted/10 p-1.5 pl-2" style={{ borderColor: accent }}>
                        <div className="flex items-center justify-between">
                          <span className="uppercase">{j.cargoType} ×{j.cargoQty}</span>
                          <span style={{ color: accent }}>+{j.reward} CR</span>
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {selectedStar?.name} → {dest?.name ?? '???'}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {factionOf(j.factionId)?.name ?? 'Client'}
                        </div>
                        <div className={`text-[10px] ${!fits ? 'text-destructive' : afterUsed / cargoCapacity >= 0.8 ? 'text-amber-400' : 'text-muted-foreground'}`}>
                          {fits
                            ? `Cargo after: ${afterUsed}/${cargoCapacity}`
                            : `⚠ Needs ${j.cargoQty} u · only ${cargoFree} free`}
                        </div>
                        <div className="mt-1 flex gap-1">
                          <button
                            disabled={!dockedHere || taken || !fits}
                            className="flex-1 rounded-sm border border-primary/40 px-1.5 py-0.5 text-[10px] uppercase hover:bg-primary/10 disabled:opacity-40 disabled:hover:bg-transparent"
                            onClick={() => actions.acceptJob(j.id)}
                            title={!dockedHere ? 'Dock here to accept' : !fits ? 'Insufficient cargo space' : ''}
                          >
                            {taken ? 'Accepted' : !dockedHere ? 'Dock to accept' : !fits ? 'No space' : 'Accept'}
                          </button>
                          {dest && (
                            <button
                              className="rounded-sm border border-primary/40 px-1.5 py-0.5 text-[10px] uppercase hover:bg-primary/10"
                              onClick={() => { actions.selectStar(dest.id); }}
                              title="View destination"
                            >
                              Dest
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
