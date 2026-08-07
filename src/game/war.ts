// The Reach timeline — a galaxy that moves without you.
//
// Original design. The genre convention of a strategic clock running behind an
// exploration game is not IP; none of the factions, events or writing here
// derive from Star Control / Ur-Quan Masters.
//
// Every WAR_TURN_TICKS the Reach takes a turn. One faction pushes on a border:
// it annexes an unclaimed system, takes one off a weaker rival, or gets held at
// a standoff. Territory ownership is the same field the star map already
// colours, so the consequences are visible without any new UI.
//
// Once the signal source is triangulated, the powers start pushing toward it
// too. That pressure is flavour and log, not a fail state — the point is that
// the player is one actor among four, not the only thing happening.

import { SeededRandom } from '../engine/random';
import { Faction, StarSystem } from './galaxy';

export type WarEventKind = 'annex' | 'seizure' | 'standoff' | 'source_push';

export interface WarEvent {
  tick: number;
  kind: WarEventKind;
  /** One-line dispatch, already written for the log. */
  text: string;
  factionId: string;
  starId?: string;
}

export interface WarState {
  turns: number;
  nextTurnTick: number;
  /** Newest first, capped. */
  events: WarEvent[];
  /** 0..100 — how hard the powers are leaning on the source volume. */
  sourcePressure: number;
}

/** ~60 seconds of play at 60fps. */
export const WAR_TURN_TICKS = 3600;

const MAX_EVENTS = 12;

export function createWarState(): WarState {
  return { turns: 0, nextTurnTick: WAR_TURN_TICKS, events: [], sourcePressure: 0 };
}

function factionName(factions: Faction[], id: string): string {
  return factions.find(f => f.id === id)?.name ?? 'Unknown power';
}

/** Weighted pick: aggressive factions act more often. */
function pickActor(factions: Faction[], rng: SeededRandom): Faction | null {
  const total = factions.reduce((s, f) => s + 0.2 + f.aggression, 0);
  if (total <= 0) return null;
  let r = rng.next() * total;
  for (const f of factions) {
    r -= 0.2 + f.aggression;
    if (r <= 0) return f;
  }
  return factions[factions.length - 1] ?? null;
}

export interface WarTurnResult {
  stars: StarSystem[];
  factions: Faction[];
  war: WarState;
  /** Log lines to append. */
  logLines: string[];
}

/**
 * Resolve one turn of the Reach timeline. Pure apart from the rng it is handed.
 */
export function resolveWarTurn(
  war: WarState,
  stars: StarSystem[],
  factions: Faction[],
  rng: SeededRandom,
  tick: number,
  opts: { sourceRevealed: boolean; sourceStarId: string },
): WarTurnResult {
  const actor = pickActor(factions, rng);
  const logLines: string[] = [];
  let nextStars = stars;
  let nextFactions = factions;
  const events = [...war.events];
  let sourcePressure = war.sourcePressure;

  if (actor) {
    // Border candidates: systems adjacent to the actor's territory that it does
    // not already hold. Explored-or-not doesn't matter — the Reach moves whether
    // or not anyone is watching.
    const held = new Set(actor.territory);
    const candidateIds = new Set<string>();
    for (const star of stars) {
      if (!held.has(star.id)) continue;
      for (const connId of star.connections) {
        const conn = stars.find(s => s.id === connId);
        if (conn && conn.factionId !== actor.id) candidateIds.add(connId);
      }
    }

    const candidates = [...candidateIds].map(id => stars.find(s => s.id === id)!).filter(Boolean);
    const target = candidates.length > 0 ? rng.pick(candidates) : null;

    if (target) {
      const defenderId = target.factionId;
      const defender = defenderId ? factions.find(f => f.id === defenderId) ?? null : null;

      if (!defender) {
        // Unclaimed annexation — always succeeds.
        nextStars = stars.map(s => (s.id === target.id ? { ...s, factionId: actor.id } : s));
        nextFactions = factions.map(f =>
          f.id === actor.id ? { ...f, territory: [...f.territory, target.id] } : f,
        );
        const text = `${actor.name} posts a claim buoy at ${target.name}.`;
        events.unshift({ tick, kind: 'annex', text, factionId: actor.id, starId: target.id });
        logLines.push(`◈ REACH DISPATCH: ${text}`);
      } else {
        // Contested. Attacker's aggression against the defender's holdings —
        // big territories defend better, so the map doesn't collapse to one colour.
        const attackWeight = 0.35 + actor.aggression * 0.5;
        const defendWeight = 0.35 + Math.min(0.5, defender.territory.length * 0.045) + defender.aggression * 0.2;
        const success = rng.next() * (attackWeight + defendWeight) < attackWeight;

        if (success) {
          nextStars = stars.map(s => (s.id === target.id ? { ...s, factionId: actor.id } : s));
          nextFactions = factions.map(f => {
            if (f.id === actor.id) return { ...f, territory: [...f.territory, target.id] };
            if (f.id === defender.id) {
              return {
                ...f,
                territory: f.territory.filter(t => t !== target.id),
                aggression: Math.min(1, f.aggression + 0.08),
              };
            }
            return f;
          });
          const text = `${actor.name} takes ${target.name} from ${defender.name}. The port is under new tariffs by morning.`;
          events.unshift({ tick, kind: 'seizure', text, factionId: actor.id, starId: target.id });
          logLines.push(`⚔ REACH DISPATCH: ${text}`);
        } else {
          nextFactions = factions.map(f =>
            f.id === actor.id ? { ...f, aggression: Math.max(0.1, f.aggression - 0.04) } : f,
          );
          const text = `${defender.name} holds ${target.name} against a ${actor.name} push. Both sides file it as an exercise.`;
          events.unshift({ tick, kind: 'standoff', text, factionId: actor.id, starId: target.id });
          logLines.push(`◈ REACH DISPATCH: ${text}`);
        }
      }
    }
  }

  // The race for the source. Starts only once the bearing is public knowledge.
  if (opts.sourceRevealed) {
    sourcePressure = Math.min(100, sourcePressure + rng.int(6, 14));
    if (sourcePressure > 25 && rng.next() < 0.55) {
      const racer = pickActor(factions, rng);
      const sourceStar = stars.find(s => s.id === opts.sourceStarId);
      if (racer && sourceStar) {
        const line =
          sourcePressure > 70
            ? `${racer.name} has a squadron holding station two jumps off ${sourceStar.name}. They are not surveying.`
            : sourcePressure > 45
              ? `${racer.name} files a salvage lien over the volume around ${sourceStar.name}. Nobody countersigns it.`
              : `${racer.name} moves survey tenders toward ${sourceStar.name}. Their traffic is up sixfold this week.`;
        events.unshift({ tick, kind: 'source_push', text: line, factionId: racer.id, starId: sourceStar.id });
        logLines.push(`▲ SOURCE WATCH: ${line}`);
      }
    }
  }

  return {
    stars: nextStars,
    factions: nextFactions,
    logLines,
    war: {
      turns: war.turns + 1,
      nextTurnTick: tick + WAR_TURN_TICKS,
      events: events.slice(0, MAX_EVENTS),
      sourcePressure,
    },
  };
}

export function pressureLabel(p: number): string {
  if (p <= 0) return 'QUIET';
  if (p < 25) return 'STIRRING';
  if (p < 50) return 'CONTESTED';
  if (p < 75) return 'CONVERGING';
  return 'CRITICAL';
}
