// Quasispace — the second travel layer.
//
// Original design, legally distinct from Star Control / Ur-Quan Masters. The
// structural idea (a parallel layer entered through periodically-open portals,
// with a resident who trades services) is a genre convention; none of the
// names, characters, geography or writing here derive from that IP.
//
// In the Reach, the carrier tone occasionally thins into a standing hole — an
// "aperture". Apertures sit a short distance off certain stars and cycle on a
// fixed period: open for a window, shut for a longer one. Fly into an open
// aperture and you drop through onto the Quiet Side, where the tone is a floor
// rather than a background hum, distance means nothing, and one resident is
// willing to do business.
//
// Mechanically: entering is free, and exiting drops you at ANY aperture whose
// host star you have already surveyed. That makes the network a genuine
// shortcut across the map, paid for in time rather than isotope — and time is
// the currency the faction war spends (see war.ts).

import { SeededRandom } from '../engine/random';
import { StarSystem } from './galaxy';

export interface Aperture {
  id: string;
  /** Short designation shown on the map, e.g. "AP-3". */
  code: string;
  /** Star the aperture holds station near. */
  nearStarId: string;
  x: number;
  y: number;
  /** Full cycle length in ticks. */
  period: number;
  /** Ticks per cycle the aperture is open. */
  openFor: number;
  /** Phase offset so apertures don't breathe in unison. */
  offset: number;
}

/** How close the ship must be to fall through an open aperture. */
export const APERTURE_ENTRY_RADIUS = 26;

/** Number of apertures seeded per galaxy. */
const APERTURE_COUNT = 7;

export interface ApertureCycle {
  open: boolean;
  /** 0..1 through the current open window (0 when shut). */
  openProgress: number;
  /** Ticks until the state flips. */
  ticksToFlip: number;
}

export function apertureCycle(a: Aperture, tick: number): ApertureCycle {
  const t = ((tick + a.offset) % a.period + a.period) % a.period;
  if (t < a.openFor) {
    return { open: true, openProgress: t / a.openFor, ticksToFlip: a.openFor - t };
  }
  return { open: false, openProgress: 0, ticksToFlip: a.period - t };
}

/**
 * Seed apertures near stars spread across the map. Deterministic for a seed so
 * the network is a stable feature of the galaxy, not a per-session surprise.
 */
export function generateApertures(stars: StarSystem[], seed: number): Aperture[] {
  const rng = new SeededRandom(seed + 4242);
  const apertures: Aperture[] = [];
  const pool = [...stars];
  const MIN_SEPARATION = 200;

  for (let attempts = 0; apertures.length < APERTURE_COUNT && attempts < stars.length * 4; attempts++) {
    const host = rng.pick(pool);
    if (!host) break;
    if (apertures.some(a => a.nearStarId === host.id)) continue;
    if (apertures.some(a => Math.hypot(a.x - host.x, a.y - host.y) < MIN_SEPARATION)) continue;

    const angle = rng.range(0, Math.PI * 2);
    const dist = rng.range(34, 52);
    const x = Math.max(20, Math.min(980, host.x + Math.cos(angle) * dist));
    const y = Math.max(20, Math.min(980, host.y + Math.sin(angle) * dist));

    const period = Math.round(rng.range(1500, 2600));
    apertures.push({
      id: `aperture-${apertures.length}`,
      code: `AP-${apertures.length + 1}`,
      nearStarId: host.id,
      x,
      y,
      period,
      openFor: Math.round(period * rng.range(0.28, 0.4)),
      offset: Math.round(rng.range(0, period)),
    });
  }

  return apertures;
}

export function nearestAperture(
  apertures: Aperture[],
  x: number,
  y: number,
): { aperture: Aperture; dist: number } | null {
  let best: { aperture: Aperture; dist: number } | null = null;
  for (const a of apertures) {
    const d = Math.hypot(a.x - x, a.y - y);
    if (!best || d < best.dist) best = { aperture: a, dist: d };
  }
  return best;
}

/** The aperture the ship can currently fall through, if any. */
export function enterableAperture(
  apertures: Aperture[],
  x: number,
  y: number,
  tick: number,
): Aperture | null {
  const near = nearestAperture(apertures, x, y);
  if (!near || near.dist > APERTURE_ENTRY_RADIUS) return null;
  return apertureCycle(near.aperture, tick).open ? near.aperture : null;
}

/** Apertures you may surface at: the host star has to be on your charts. */
export function knownExits(apertures: Aperture[], stars: StarSystem[]): Aperture[] {
  const explored = new Set(stars.filter(s => s.explored).map(s => s.id));
  return apertures.filter(a => explored.has(a.nearStarId));
}

// ---------------------------------------------------------------------------
// The Tender — the Quiet Side's one resident trader.
// ---------------------------------------------------------------------------

export type TenderServiceId = 'isotope' | 'plating' | 'charts' | 'account';

export interface TenderService {
  id: TenderServiceId;
  name: string;
  /** Line the Tender says when offering it. */
  pitch: string;
  /** Cost in credits. 0 = free. Per-unit services price at use time. */
  cost: number;
  unit?: string;
}

/** Credits per unit of isotope drawn straight off the carrier. */
export const TENDER_FUEL_RATE = 3;
/** Credits per point of hull re-laid. */
export const TENDER_HULL_RATE = 4;
/** Flat fee for a survey packet. */
export const TENDER_CHART_COST = 240;
/** Stars a survey packet fills in. */
export const TENDER_CHART_STARS = 2;

export const TENDER_SERVICES: TenderService[] = [
  {
    id: 'isotope',
    name: 'Draw isotope off the floor',
    pitch: 'The carrier is thick down here. I can condense heavy isotope out of it faster than a refinery and I do not have overheads. Bring a tank.',
    cost: TENDER_FUEL_RATE,
    unit: 'CR / unit',
  },
  {
    id: 'plating',
    name: 'Re-lay hull plating',
    pitch: 'Your plating is stressed. I keep a press. It is not cosmetic work and it will not match your paint.',
    cost: TENDER_HULL_RATE,
    unit: 'CR / point',
  },
  {
    id: 'charts',
    name: 'Buy a survey packet',
    pitch: 'Other captains come through and leave their scans behind, sometimes on purpose. I sell what accumulates. Two systems, filled in, no warranty on the politics.',
    cost: TENDER_CHART_COST,
    unit: 'CR',
  },
  {
    id: 'account',
    name: 'Ask what this place is',
    pitch: 'Everyone asks eventually. Sit down. It costs nothing and you will not enjoy it.',
    cost: 0,
  },
];

// ---------------------------------------------------------------------------
// Quest routing — tell the player what each surface point is FOR.
//
// The Quiet Side is a shortcut, but a shortcut is useless if you don't know
// which end of it advances the arc. These helpers tag each known exit with the
// objective it serves, so surfacing is a decision rather than a guess.
// ---------------------------------------------------------------------------

export type ExitPurpose = 'source' | 'echo' | 'dig' | 'frontier' | 'none';

export interface ExitGuidance {
  apertureId: string;
  purpose: ExitPurpose;
  /** Short badge for the row, e.g. "SOURCE BEARING". */
  badge: string | null;
  /** One line of plain instruction. */
  note: string | null;
  /** Higher sorts first. */
  priority: number;
}

const PURPOSE_BADGE: Record<Exclude<ExitPurpose, 'none'>, string> = {
  source: 'SOURCE BEARING',
  echo: 'ECHO UNTAKEN',
  dig: 'DEPOSITS',
  frontier: 'FRONTIER',
};

export interface ExitGuidanceInput {
  stage: string;
  echoFactionIds: string[];
  /** Signal source star, when the bearing has been triangulated. */
  sourceStarId: string | null;
  stars: StarSystem[];
  factions: { id: string; name: string }[];
}

/** Uncharted systems reachable in a short hop from the aperture's host star. */
const FRONTIER_RADIUS = 220;

export function exitGuidance(aperture: Aperture, input: ExitGuidanceInput): ExitGuidance {
  const { stars, factions, echoFactionIds, sourceStarId, stage } = input;
  const host = stars.find(s => s.id === aperture.nearStarId) ?? null;
  const base = { apertureId: aperture.id, purpose: 'none' as ExitPurpose, badge: null, note: null, priority: 0 };
  if (!host) return base;

  // 1. The source itself — always the top read once the bearing is public.
  if (sourceStarId) {
    const target = stars.find(s => s.id === sourceStarId);
    if (target) {
      const d = Math.round(Math.hypot(target.x - aperture.x, target.y - aperture.y));
      if (host.id === target.id) {
        return { ...base, purpose: 'source', badge: PURPOSE_BADGE.source,
          note: `The source is this system. Surface and dock at ${target.name}.`, priority: 100 };
      }
      if (d < 320) {
        return { ...base, purpose: 'source', badge: PURPOSE_BADGE.source,
          note: `${d} units off the source bearing — closest run to ${target.name}.`,
          priority: stage === 'confront' ? 90 : 60 };
      }
    }
  }

  // 2. A power you haven't got an echo out of yet.
  if (host.factionId && !echoFactionIds.includes(host.factionId)) {
    const f = factions.find(x => x.id === host.factionId);
    return { ...base, purpose: 'echo', badge: PURPOSE_BADGE.echo,
      note: `Dock and hail ${f?.name ?? 'the local power'} — their echo is still unrecorded.`,
      priority: stage === 'echoes' ? 80 : 40 };
  }

  // 3. Somewhere worth digging for shards.
  if (host.resources >= 0.55) {
    return { ...base, purpose: 'dig', badge: PURPOSE_BADGE.dig,
      note: `Heavy readings in ${host.name} — scan the planets for xenocryst or darkmatter.`,
      priority: stage === 'shards' ? 75 : 30 };
  }

  // 4. Nothing arc-critical here, but there is unlogged sky nearby.
  const uncharted = stars.filter(
    s => !s.explored && Math.hypot(s.x - aperture.x, s.y - aperture.y) < FRONTIER_RADIUS,
  ).length;
  if (uncharted > 0) {
    return { ...base, purpose: 'frontier', badge: PURPOSE_BADGE.frontier,
      note: `${uncharted} uncharted system${uncharted === 1 ? '' : 's'} within a short burn.`,
      priority: stage === 'signal' ? 70 : 20 };
  }

  return { ...base, note: 'Charted, quiet, nothing outstanding.' };
}

/** Guidance for every known exit, best-first. */
export function rankedExits(
  exits: Aperture[],
  input: ExitGuidanceInput,
): { aperture: Aperture; guidance: ExitGuidance }[] {
  return exits
    .map(a => ({ aperture: a, guidance: exitGuidance(a, input) }))
    .sort((x, y) => y.guidance.priority - x.guidance.priority);
}
