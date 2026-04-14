// Encounter system — adapted from UQM's territory-based encounter spawning
// Key UQM pattern: encounters are tied to LOCATIONS (encounter groups near stars),
// not random rolls. You see threats on approach, not out of nowhere.

import { SeededRandom } from '../engine/random';
import { StarSystem, Faction, EncounterGroup } from './galaxy';
import { ShipPhysics } from './travel';

export type EncounterType =
  | 'patrol'
  | 'derelict'
  | 'anomaly'
  | 'distress'
  | 'trader'
  | 'ambush';

export interface EncounterChoice {
  label: string;
  verb: string;
  risk: number;    // 0-1
  reward: string;
}

export interface Encounter {
  id: string;
  type: EncounterType;
  title: string;
  description: string;
  factionId: string | null;
  choices: EncounterChoice[];
  x: number;
  y: number;
  resolved: boolean;
  // The star that triggered this encounter
  sourceStarId: string | null;
}

export interface EncounterOutcome {
  text: string;
  fuelDelta: number;
  hullDelta: number;
  creditsDelta: number;
  dispositionDelta: number;
  factionId: string | null;
}

// Encounter templates
const TEMPLATES: Record<EncounterType, {
  titles: string[];
  descriptions: string[];
  choices: EncounterChoice[];
}> = {
  patrol: {
    titles: ['Patrol Contact', 'Border Intercept'],
    descriptions: [
      'A patrol vessel emerges from the static, weapons dormant but tracking your approach.',
      'Sensors detect a craft broadcasting territorial markers. Comms channel opens.',
    ],
    choices: [
      { label: 'Hail peacefully', verb: 'NEGOTIATE', risk: 0.1, reward: 'Safe passage' },
      { label: 'Offer tribute (30 CR)', verb: 'PAY', risk: 0, reward: 'Faction standing' },
      { label: 'Evade at full burn', verb: 'FLEE', risk: 0.3, reward: 'Keep resources' },
    ],
  },
  derelict: {
    titles: ['Drifting Wreck', 'Ghost Signal'],
    descriptions: [
      'A dead ship tumbles through the void, hull breached, emergency lights flickering.',
      'An automated beacon repeats an ancient distress code. No life signs aboard.',
    ],
    choices: [
      { label: 'Board and salvage', verb: 'SALVAGE', risk: 0.25, reward: 'Credits and parts' },
      { label: 'Scan from distance', verb: 'SCAN', risk: 0.05, reward: 'Data' },
      { label: 'Leave it', verb: 'IGNORE', risk: 0, reward: 'Nothing' },
    ],
  },
  anomaly: {
    titles: ['Spatial Rift', 'Void Pulse'],
    descriptions: [
      'Space itself warps ahead — sensors overloading with contradictory readings.',
      'A burst of exotic radiation washes over the hull. Navigation instruments spike.',
    ],
    choices: [
      { label: 'Investigate closely', verb: 'EXPLORE', risk: 0.4, reward: 'Discovery' },
      { label: 'Collect readings', verb: 'SCAN', risk: 0.15, reward: 'Data' },
      { label: 'Full reverse', verb: 'FLEE', risk: 0.1, reward: 'Safety' },
    ],
  },
  distress: {
    titles: ['Distress Call', 'Rescue Beacon'],
    descriptions: [
      'A weak transmission pleads for assistance. Life support is failing.',
      'An escape pod tumbles nearby, beacon pulsing. One life sign detected.',
    ],
    choices: [
      { label: 'Render aid', verb: 'RESCUE', risk: 0.2, reward: 'Gratitude and intel' },
      { label: 'Approach cautiously', verb: 'INVESTIGATE', risk: 0.3, reward: 'Varies' },
      { label: 'Continue on course', verb: 'IGNORE', risk: 0, reward: 'Nothing' },
    ],
  },
  trader: {
    titles: ['Trade Beacon', 'Merchant Vessel'],
    descriptions: [
      'A merchant craft signals willingness to trade. Cargo bay appears well-stocked.',
      'An automated supply depot orbits nearby, accepting standard credits.',
    ],
    choices: [
      { label: 'Buy fuel (+30 for 50 CR)', verb: 'BUY FUEL', risk: 0, reward: 'Fuel' },
      { label: 'Buy hull repair (+20 for 40 CR)', verb: 'BUY HULL', risk: 0, reward: 'Hull' },
      { label: 'Decline and move on', verb: 'LEAVE', risk: 0, reward: 'Nothing' },
    ],
  },
  ambush: {
    titles: ['Hostile Contact!', 'Weapons Lock!'],
    descriptions: [
      'Multiple contacts closing fast — weapons hot. No hail, no warning.',
      'A trap. What seemed empty space is a raider ambush zone.',
    ],
    choices: [
      { label: 'Fight back', verb: 'FIGHT', risk: 0.5, reward: 'Salvage' },
      { label: 'Emergency burn', verb: 'FLEE', risk: 0.35, reward: 'Survival' },
      { label: 'Surrender cargo', verb: 'SURRENDER', risk: 0.1, reward: 'Survival (lose credits)' },
    ],
  },
};

// Maps encounter group (from star data) to weighted encounter types
const GROUP_TYPES: Record<EncounterGroup, { type: EncounterType; weight: number }[]> = {
  patrol_zone:     [{ type: 'patrol', weight: 0.6 }, { type: 'trader', weight: 0.3 }, { type: 'distress', weight: 0.1 }],
  debris_field:    [{ type: 'derelict', weight: 0.6 }, { type: 'ambush', weight: 0.2 }, { type: 'distress', weight: 0.2 }],
  trade_route:     [{ type: 'trader', weight: 0.5 }, { type: 'patrol', weight: 0.2 }, { type: 'ambush', weight: 0.15 }, { type: 'derelict', weight: 0.15 }],
  danger_zone:     [{ type: 'ambush', weight: 0.5 }, { type: 'derelict', weight: 0.3 }, { type: 'anomaly', weight: 0.2 }],
  anomaly_cluster: [{ type: 'anomaly', weight: 0.7 }, { type: 'derelict', weight: 0.2 }, { type: 'distress', weight: 0.1 }],
};

/**
 * Check for encounter — UQM pattern: encounters happen when approaching stars
 * with encounter groups, NOT randomly in open space.
 *
 * Key differences from old system:
 * - Only triggers near stars that HAVE an encounter group
 * - Cooldown: won't trigger twice at the same star
 * - The star's encounter group determines what you'll face
 * - Must be moving (no encounters while stationary)
 */
export function checkForEncounter(
  ship: ShipPhysics,
  stars: StarSystem[],
  factions: Faction[],
  rng: SeededRandom,
  tickCount: number,
  lastEncounterTick: number,
): Encounter | null {
  // Cooldown: no encounters within 5 seconds (300 ticks) of the last one
  if (tickCount - lastEncounterTick < 300) return null;

  // Only check every 2 seconds
  if (tickCount % 120 !== 0) return null;

  // Must be moving
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < 10) return null;

  // Find the nearest star with an encounter group within trigger range
  const ENCOUNTER_RADIUS = 40; // encounters trigger when approaching a star, not AT it
  const DOCK_SAFE_RADIUS = 15; // too close = docking zone, no encounters

  let triggerStar: StarSystem | null = null;
  let triggerDist = Infinity;

  for (const star of stars) {
    if (!star.encounterGroup) continue;
    const d = Math.hypot(star.x - ship.x, star.y - ship.y);
    if (d > DOCK_SAFE_RADIUS && d < ENCOUNTER_RADIUS && d < triggerDist) {
      triggerDist = d;
      triggerStar = star;
    }
  }

  if (!triggerStar) return null;

  // Encounter probability based on proximity (closer = more likely)
  const proximityFactor = 1 - (triggerDist / ENCOUNTER_RADIUS);
  const encounterChance = 0.15 * proximityFactor; // max 15% per check when very close

  if (rng.next() > encounterChance) return null;

  // Pick encounter type from the star's group
  const group = GROUP_TYPES[triggerStar.encounterGroup!];
  const type = pickWeighted(group, rng);
  const template = TEMPLATES[type];

  const faction = triggerStar.factionId
    ? factions.find(f => f.id === triggerStar!.factionId) ?? null
    : null;

  return {
    id: `enc-${tickCount}`,
    type,
    title: rng.pick(template.titles),
    description: rng.pick(template.descriptions),
    factionId: faction?.id ?? null,
    choices: template.choices,
    x: ship.x,
    y: ship.y,
    resolved: false,
    sourceStarId: triggerStar.id,
  };
}

function pickWeighted(items: { type: EncounterType; weight: number }[], rng: SeededRandom): EncounterType {
  let roll = rng.next();
  for (const item of items) {
    roll -= item.weight;
    if (roll <= 0) return item.type;
  }
  return items[items.length - 1].type;
}

/**
 * Resolve a player's choice
 */
export function resolveEncounter(
  encounter: Encounter,
  choiceIndex: number,
  rng: SeededRandom,
  playerCredits: number,
  gunnerBonus: number = 0,
): EncounterOutcome {
  const choice = encounter.choices[choiceIndex];
  // Gunner crew reduces effective risk in combat
  const effectiveRisk = choice.risk * (1 - gunnerBonus * 0.3);
  const succeeded = rng.next() > effectiveRisk;

  switch (choice.verb) {
    case 'NEGOTIATE':
      return succeeded
        ? { text: 'They accept your hail. Passage granted.', fuelDelta: 0, hullDelta: 0, creditsDelta: 0, dispositionDelta: 5, factionId: encounter.factionId }
        : { text: 'Miscommunication. A brief exchange of fire before disengaging.', fuelDelta: 0, hullDelta: -8, creditsDelta: 0, dispositionDelta: -3, factionId: encounter.factionId };

    case 'PAY':
      return playerCredits >= 30
        ? { text: 'Tribute accepted. They mark your signature as friendly.', fuelDelta: 0, hullDelta: 0, creditsDelta: -30, dispositionDelta: 10, factionId: encounter.factionId }
        : { text: 'You lack the credits. They let you pass — this time.', fuelDelta: 0, hullDelta: 0, creditsDelta: 0, dispositionDelta: -2, factionId: encounter.factionId };

    case 'FLEE':
      return succeeded
        ? { text: 'Full burn — you break contact cleanly.', fuelDelta: -5, hullDelta: 0, creditsDelta: 0, dispositionDelta: -2, factionId: encounter.factionId }
        : { text: 'They clip your hull as you escape.', fuelDelta: -5, hullDelta: -15, creditsDelta: 0, dispositionDelta: -5, factionId: encounter.factionId };

    case 'SALVAGE':
      return succeeded
        ? { text: 'Salvage successful. Recovered useful materials.', fuelDelta: 10, hullDelta: 0, creditsDelta: 60, dispositionDelta: 0, factionId: null }
        : { text: 'Booby-trapped. Explosion damages hull.', fuelDelta: 0, hullDelta: -20, creditsDelta: 15, dispositionDelta: 0, factionId: null };

    case 'SCAN':
      return succeeded
        ? { text: 'Scan reveals valuable data.', fuelDelta: 0, hullDelta: 0, creditsDelta: 25, dispositionDelta: 0, factionId: null }
        : { text: 'Scan inconclusive. Interference.', fuelDelta: 0, hullDelta: 0, creditsDelta: 5, dispositionDelta: 0, factionId: null };

    case 'EXPLORE':
      return succeeded
        ? { text: 'The anomaly reveals something extraordinary.', fuelDelta: 15, hullDelta: 5, creditsDelta: 80, dispositionDelta: 0, factionId: null }
        : { text: 'The anomaly lashes out. Systems damaged.', fuelDelta: -10, hullDelta: -25, creditsDelta: 0, dispositionDelta: 0, factionId: null };

    case 'RESCUE':
      return succeeded
        ? { text: 'Survivors recovered. They share fuel and intel.', fuelDelta: 15, hullDelta: 0, creditsDelta: 40, dispositionDelta: 8, factionId: encounter.factionId }
        : { text: 'A trap. Boarders steal supplies before fleeing.', fuelDelta: -10, hullDelta: -10, creditsDelta: -30, dispositionDelta: 0, factionId: null };

    case 'INVESTIGATE':
      return succeeded
        ? { text: 'Careful approach pays off. Situation resolved.', fuelDelta: 5, hullDelta: 0, creditsDelta: 30, dispositionDelta: 5, factionId: encounter.factionId }
        : { text: 'Too cautious — the situation deteriorates.', fuelDelta: 0, hullDelta: -5, creditsDelta: 0, dispositionDelta: -2, factionId: encounter.factionId };

    case 'FIGHT':
      return succeeded
        ? { text: 'Victory. You scavenge their wreckage.', fuelDelta: 5, hullDelta: -10, creditsDelta: 70, dispositionDelta: -10, factionId: encounter.factionId }
        : { text: 'Overwhelmed. Heavy damage before disengaging.', fuelDelta: -5, hullDelta: -30, creditsDelta: 0, dispositionDelta: -15, factionId: encounter.factionId };

    case 'SURRENDER':
      return { text: 'They take your cargo and leave.', fuelDelta: 0, hullDelta: 0, creditsDelta: -Math.min(50, playerCredits), dispositionDelta: 0, factionId: null };

    case 'BUY FUEL':
      return playerCredits >= 50
        ? { text: 'Fuel tanks topped up. Fair trade.', fuelDelta: 30, hullDelta: 0, creditsDelta: -50, dispositionDelta: 0, factionId: null }
        : { text: 'Insufficient credits.', fuelDelta: 0, hullDelta: 0, creditsDelta: 0, dispositionDelta: 0, factionId: null };

    case 'BUY HULL':
      return playerCredits >= 40
        ? { text: 'Hull patches applied. Integrity restored.', fuelDelta: 0, hullDelta: 20, creditsDelta: -40, dispositionDelta: 0, factionId: null }
        : { text: 'Insufficient credits.', fuelDelta: 0, hullDelta: 0, creditsDelta: 0, dispositionDelta: 0, factionId: null };

    case 'IGNORE':
    case 'LEAVE':
    default:
      return { text: 'You continue on your way.', fuelDelta: 0, hullDelta: 0, creditsDelta: 0, dispositionDelta: 0, factionId: null };
  }
}
