// Encounter system — inspired by UQM's check_hyperspace_encounter pattern
// Transformed: no race-specific logic, original encounter types, functional design

import { SeededRandom } from '../engine/random';
import { StarSystem, Faction } from './galaxy';
import { ShipPhysics } from './travel';

export type EncounterType = 
  | 'patrol'      // faction patrol — diplomatic or hostile
  | 'derelict'    // abandoned ship/station to salvage
  | 'anomaly'     // space phenomenon — risk/reward
  | 'distress'    // help someone or ignore
  | 'trader'      // buy/sell opportunity
  | 'ambush';     // hostile pirates

export interface EncounterChoice {
  label: string;
  verb: string;     // the player ACTION verb
  risk: number;     // 0-1 chance of negative outcome
  reward: string;   // what you might get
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
}

export interface EncounterOutcome {
  text: string;
  fuelDelta: number;
  hullDelta: number;
  creditsDelta: number;
  dispositionDelta: number; // faction disposition change
  factionId: string | null;
}

// Encounter templates — all original content
const ENCOUNTER_TEMPLATES: Record<EncounterType, {
  titles: string[];
  descriptions: string[];
  choices: EncounterChoice[][];
}> = {
  patrol: {
    titles: ['Patrol Contact', 'Border Intercept', 'Signal Hail'],
    descriptions: [
      'A patrol vessel emerges from the static, weapons dormant but tracking.',
      'Sensors detect an approaching craft broadcasting territorial markers.',
      'A ship matches your vector. Comms channel opens.',
    ],
    choices: [[
      { label: 'Hail peacefully', verb: 'NEGOTIATE', risk: 0.1, reward: 'Safe passage' },
      { label: 'Offer tribute', verb: 'PAY', risk: 0, reward: 'Faction standing' },
      { label: 'Evade', verb: 'FLEE', risk: 0.3, reward: 'Keep resources' },
    ]],
  },
  derelict: {
    titles: ['Drifting Wreck', 'Silent Hulk', 'Ghost Signal'],
    descriptions: [
      'A dead ship tumbles through the void, hull breached, lights flickering.',
      'Automated beacon repeats an ancient distress code. No life signs.',
      'A structure of unknown origin drifts unpowered. Cargo holds may be intact.',
    ],
    choices: [[
      { label: 'Board and salvage', verb: 'SALVAGE', risk: 0.25, reward: 'Credits and parts' },
      { label: 'Scan from distance', verb: 'SCAN', risk: 0.05, reward: 'Information' },
      { label: 'Leave it', verb: 'IGNORE', risk: 0, reward: 'Nothing' },
    ]],
  },
  anomaly: {
    titles: ['Spatial Rift', 'Energy Surge', 'Void Pulse'],
    descriptions: [
      'Space itself warps ahead — sensors overloading with contradictory readings.',
      'A burst of exotic radiation washes over the hull. Instruments spike.',
      'The stars shift. For a moment, your position in the galaxy becomes uncertain.',
    ],
    choices: [[
      { label: 'Investigate closely', verb: 'EXPLORE', risk: 0.4, reward: 'Discovery' },
      { label: 'Collect readings', verb: 'SCAN', risk: 0.15, reward: 'Data' },
      { label: 'Full reverse', verb: 'FLEE', risk: 0.1, reward: 'Safety' },
    ]],
  },
  distress: {
    titles: ['Distress Call', 'Mayday Signal', 'Rescue Beacon'],
    descriptions: [
      'A weak transmission pleads for assistance. Life support failing.',
      'An escape pod tumbles nearby, beacon pulsing. One life sign detected.',
      'A damaged freighter signals distress. Could be genuine — could be bait.',
    ],
    choices: [[
      { label: 'Render aid', verb: 'RESCUE', risk: 0.2, reward: 'Gratitude and intel' },
      { label: 'Approach cautiously', verb: 'INVESTIGATE', risk: 0.3, reward: 'Varies' },
      { label: 'Continue on course', verb: 'IGNORE', risk: 0, reward: 'Nothing' },
    ]],
  },
  trader: {
    titles: ['Trade Beacon', 'Merchant Vessel', 'Supply Cache'],
    descriptions: [
      'A merchant craft signals willingness to trade. Cargo bay loaded.',
      'An automated supply depot orbits nearby, accepting standard credits.',
      'A nomadic trader hails with rare goods. Prices seem fair — for now.',
    ],
    choices: [[
      { label: 'Trade fuel', verb: 'BUY FUEL', risk: 0, reward: '+30 fuel for 50 credits' },
      { label: 'Trade hull plating', verb: 'BUY HULL', risk: 0, reward: '+20 hull for 40 credits' },
      { label: 'Decline', verb: 'LEAVE', risk: 0, reward: 'Nothing' },
    ]],
  },
  ambush: {
    titles: ['Hostile Contact!', 'Raiders!', 'Weapons Lock!'],
    descriptions: [
      'Multiple contacts closing fast — weapons hot. No hail, no warning.',
      'Pirates emerge from sensor shadow, already firing.',
      'A trap. What seemed like debris is a raider ambush.',
    ],
    choices: [[
      { label: 'Fight back', verb: 'FIGHT', risk: 0.5, reward: 'Salvage from their wreck' },
      { label: 'Emergency burn', verb: 'FLEE', risk: 0.35, reward: 'Survival' },
      { label: 'Surrender cargo', verb: 'SURRENDER', risk: 0.1, reward: 'Survival (lose credits)' },
    ]],
  },
};

/**
 * Check for encounter spawning — adapted from UQM's check_hyperspace_encounter.
 * 
 * UQM pattern: for each faction, check if player is within encounter_radius,
 * then roll against EncounterPercent. We transform this into:
 * - Check nearby faction territories
 * - Roll encounter probability based on faction aggression + territory density
 * - Non-faction encounters in unclaimed space
 */
export function checkForEncounter(
  ship: ShipPhysics,
  stars: StarSystem[],
  factions: Faction[],
  rng: SeededRandom,
  tickCount: number,
): Encounter | null {
  // Only check every ~60 ticks (once per second at 60Hz) to avoid spam
  if (tickCount % 60 !== 0) return null;
  
  // Base encounter chance per second of travel
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < 5) return null; // must be moving

  // Find nearest star and its faction
  let nearestStar: StarSystem | null = null;
  let nearestDist = Infinity;
  for (const star of stars) {
    const d = Math.hypot(star.x - ship.x, star.y - ship.y);
    if (d < nearestDist) {
      nearestDist = d;
      nearestStar = star;
    }
  }

  const faction = nearestStar?.factionId 
    ? factions.find(f => f.id === nearestStar!.factionId) ?? null 
    : null;

  // Encounter probability — adapted from UQM's per-race EncounterPercent
  let encounterChance = 0.02; // base 2% per check in open space
  
  if (faction) {
    // In faction territory: higher chance, modified by aggression
    // UQM uses encounter_radius and per-race percentages
    encounterChance = 0.03 + faction.aggression * 0.05;
  }

  if (nearestStar?.anomaly && nearestDist < 30) {
    encounterChance += 0.04; // anomaly stars are more active
  }

  if (rng.next() > encounterChance) return null;

  // Determine encounter type — weighted by context
  const type = pickEncounterType(rng, faction, nearestDist);
  const template = ENCOUNTER_TEMPLATES[type];
  
  return {
    id: `enc-${tickCount}-${Math.floor(rng.next() * 9999)}`,
    type,
    title: rng.pick(template.titles),
    description: rng.pick(template.descriptions),
    factionId: faction?.id ?? null,
    choices: template.choices[0], // use first choice set
    x: ship.x,
    y: ship.y,
    resolved: false,
  };
}

function pickEncounterType(rng: SeededRandom, faction: Faction | null, distToStar: number): EncounterType {
  const roll = rng.next();
  
  if (faction) {
    // In faction space — more patrols and traders
    if (roll < 0.35) return 'patrol';
    if (roll < 0.50) return 'trader';
    if (roll < 0.65) return faction.aggression > 0.6 ? 'ambush' : 'distress';
    if (roll < 0.80) return 'derelict';
    return 'anomaly';
  }
  
  // Deep space — more anomalies and derelicts
  if (roll < 0.20) return 'derelict';
  if (roll < 0.40) return 'anomaly';
  if (roll < 0.55) return 'ambush';
  if (roll < 0.70) return 'distress';
  if (roll < 0.85) return 'trader';
  return 'patrol';
}

/**
 * Resolve a player's choice — determine outcome
 */
export function resolveEncounter(
  encounter: Encounter,
  choiceIndex: number,
  rng: SeededRandom,
  playerCredits: number,
): EncounterOutcome {
  const choice = encounter.choices[choiceIndex];
  const succeeded = rng.next() > choice.risk;

  switch (choice.verb) {
    case 'NEGOTIATE':
      return succeeded
        ? { text: 'They accept your hail. Passage granted.', fuelDelta: 0, hullDelta: 0, creditsDelta: 0, dispositionDelta: 5, factionId: encounter.factionId }
        : { text: 'Miscommunication. They open fire briefly before disengaging.', fuelDelta: 0, hullDelta: -8, creditsDelta: 0, dispositionDelta: -3, factionId: encounter.factionId };
    
    case 'PAY':
      return { text: 'Tribute accepted. They mark your signature as friendly.', fuelDelta: 0, hullDelta: 0, creditsDelta: -30, dispositionDelta: 10, factionId: encounter.factionId };
    
    case 'FLEE':
      return succeeded
        ? { text: 'You burn hard and break contact. They don\'t pursue.', fuelDelta: -5, hullDelta: 0, creditsDelta: 0, dispositionDelta: -2, factionId: encounter.factionId }
        : { text: 'They clip your hull as you escape. Damage sustained.', fuelDelta: -5, hullDelta: -15, creditsDelta: 0, dispositionDelta: -5, factionId: encounter.factionId };
    
    case 'SALVAGE':
      return succeeded
        ? { text: 'Salvage successful! Recovered useful materials.', fuelDelta: 10, hullDelta: 0, creditsDelta: 60, dispositionDelta: 0, factionId: null }
        : { text: 'Booby-trapped! Explosion damages your hull.', fuelDelta: 0, hullDelta: -20, creditsDelta: 15, dispositionDelta: 0, factionId: null };
    
    case 'SCAN':
      return succeeded
        ? { text: 'Scan reveals valuable data and coordinates.', fuelDelta: 0, hullDelta: 0, creditsDelta: 25, dispositionDelta: 0, factionId: null }
        : { text: 'Scan inconclusive. Interference distorted the readings.', fuelDelta: 0, hullDelta: 0, creditsDelta: 5, dispositionDelta: 0, factionId: null };
    
    case 'EXPLORE':
      return succeeded
        ? { text: 'Incredible! The anomaly reveals something extraordinary.', fuelDelta: 15, hullDelta: 5, creditsDelta: 80, dispositionDelta: 0, factionId: null }
        : { text: 'The anomaly lashes out. Systems damaged, but you survive.', fuelDelta: -10, hullDelta: -25, creditsDelta: 0, dispositionDelta: 0, factionId: null };
    
    case 'RESCUE':
      return succeeded
        ? { text: 'Survivors recovered! They share intel and fuel in gratitude.', fuelDelta: 15, hullDelta: 0, creditsDelta: 40, dispositionDelta: 8, factionId: encounter.factionId }
        : { text: 'It was a trap. They board and steal supplies before fleeing.', fuelDelta: -10, hullDelta: -10, creditsDelta: -30, dispositionDelta: 0, factionId: null };
    
    case 'INVESTIGATE':
      return succeeded
        ? { text: 'Careful approach pays off. Situation assessed, assistance rendered.', fuelDelta: 5, hullDelta: 0, creditsDelta: 30, dispositionDelta: 5, factionId: encounter.factionId }
        : { text: 'Too cautious — by the time you act, the situation has deteriorated.', fuelDelta: 0, hullDelta: -5, creditsDelta: 0, dispositionDelta: -2, factionId: encounter.factionId };
    
    case 'FIGHT':
      return succeeded
        ? { text: 'Victory! You scavenge their wreckage.', fuelDelta: 5, hullDelta: -10, creditsDelta: 70, dispositionDelta: -10, factionId: encounter.factionId }
        : { text: 'They overwhelm you. Heavy damage before you disengage.', fuelDelta: -5, hullDelta: -30, creditsDelta: 0, dispositionDelta: -15, factionId: encounter.factionId };
    
    case 'SURRENDER':
      return { text: 'They take your cargo and leave. You survive.', fuelDelta: 0, hullDelta: 0, creditsDelta: -Math.min(50, playerCredits), dispositionDelta: 0, factionId: null };
    
    case 'BUY FUEL':
      return playerCredits >= 50
        ? { text: 'Fuel tanks topped up. Fair trade.', fuelDelta: 30, hullDelta: 0, creditsDelta: -50, dispositionDelta: 0, factionId: null }
        : { text: 'Insufficient credits. They decline.', fuelDelta: 0, hullDelta: 0, creditsDelta: 0, dispositionDelta: 0, factionId: null };
    
    case 'BUY HULL':
      return playerCredits >= 40
        ? { text: 'Hull patches applied. Ship integrity restored.', fuelDelta: 0, hullDelta: 20, creditsDelta: -40, dispositionDelta: 0, factionId: null }
        : { text: 'Insufficient credits. They decline.', fuelDelta: 0, hullDelta: 0, creditsDelta: 0, dispositionDelta: 0, factionId: null };
    
    case 'IGNORE':
    case 'LEAVE':
    default:
      return { text: 'You continue on your way.', fuelDelta: 0, hullDelta: 0, creditsDelta: 0, dispositionDelta: 0, factionId: null };
  }
}
