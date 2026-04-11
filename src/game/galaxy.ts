// Procedural galaxy generation — adapted from UQM's starmap structure
// Fewer, more meaningful stars. Each star is a destination, not noise.

import { SeededRandom } from '../engine/random';

export type StarClass = 'ember' | 'sol' | 'azure' | 'giant' | 'dwarf' | 'binary' | 'void';

export interface StarSystem {
  id: string;
  name: string;
  x: number; // galaxy coords 0-1000
  y: number;
  starClass: StarClass;
  radius: number;
  luminosity: number;
  planets: number;
  resources: number; // 0-1
  factionId: string | null;
  explored: boolean;
  anomaly: boolean;
  connections: string[]; // connected star IDs for travel lanes
  // UQM-style encounter group: stars have a fixed encounter type they spawn
  encounterGroup: EncounterGroup | null;
}

// Stars belong to encounter groups — like UQM, encounters are tied to LOCATION not random chance
export type EncounterGroup = 'patrol_zone' | 'debris_field' | 'trade_route' | 'danger_zone' | 'anomaly_cluster';

export interface Faction {
  id: string;
  name: string;
  color: string; // hsl values e.g. "140 60% 45%"
  disposition: number; // -100 to 100
  aggression: number; // 0-1
  territory: string[];
  values: string[];
  motto: string;
}

const STAR_NAMES_PREFIX = [
  'Vel', 'Kyr', 'Ash', 'Nor', 'Zar', 'Eth', 'Lyn', 'Cor', 'Dex', 'Myr',
  'Pho', 'Kel', 'Tev', 'Ori', 'Xen', 'Rav', 'Sol', 'Fen', 'Gal', 'Hyx',
  'Ith', 'Jor', 'Lum', 'Nex', 'Qar', 'Ryn', 'Sek', 'Uth', 'Var', 'Wyl',
];
const STAR_NAMES_SUFFIX = [
  'aris', 'on', 'ix', 'ara', 'um', 'eth', 'os', 'ine', 'ax', 'ul',
  'ent', 'ora', 'is', 'an', 'ux', 'ael', 'ith', 'ova', 'ex', 'yn',
];

const FACTION_NAMES = [
  'The Resonance Collective',
  'Drift Sovereignty',
  'The Pale Accord',
  'Cinderveil Dominion',
];

const FACTION_COLORS = [
  '140 60% 45%', // green
  '0 70% 50%',   // red
  '45 70% 55%',  // gold
  '270 40% 55%', // purple
];

const FACTION_VALUES = [
  ['harmony', 'patience', 'recursion'],
  ['expansion', 'dominance', 'clarity'],
  ['balance', 'memory', 'stillness'],
  ['transformation', 'hunger', 'renewal'],
];

const FACTION_MOTTOS = [
  'We are the echo that remembers.',
  'The void yields to those who claim it.',
  'In stillness, truth persists.',
  'Burn away what was; become what must be.',
];

function generateStarName(rng: SeededRandom): string {
  const prefix = rng.pick(STAR_NAMES_PREFIX);
  const suffix = rng.pick(STAR_NAMES_SUFFIX);
  const num = rng.int(1, 999);
  return rng.next() > 0.5 ? `${prefix}${suffix}` : `${prefix}${suffix}-${num}`;
}

function assignStarClass(rng: SeededRandom): StarClass {
  const r = rng.next();
  if (r < 0.3) return 'dwarf';
  if (r < 0.55) return 'sol';
  if (r < 0.72) return 'ember';
  if (r < 0.84) return 'azure';
  if (r < 0.92) return 'giant';
  if (r < 0.97) return 'binary';
  return 'void';
}

export function getStarColor(starClass: StarClass): string {
  switch (starClass) {
    case 'ember': return '#ff6b35';
    case 'sol': return '#ffd93d';
    case 'azure': return '#6ec6ff';
    case 'giant': return '#ff4757';
    case 'dwarf': return '#c4a882';
    case 'binary': return '#a29bfe';
    case 'void': return '#2d3436';
  }
}

export function getStarGlow(starClass: StarClass): string {
  switch (starClass) {
    case 'ember': return 'rgba(255,107,53,0.4)';
    case 'sol': return 'rgba(255,217,61,0.4)';
    case 'azure': return 'rgba(110,198,255,0.5)';
    case 'giant': return 'rgba(255,71,87,0.5)';
    case 'dwarf': return 'rgba(196,168,130,0.2)';
    case 'binary': return 'rgba(162,155,254,0.5)';
    case 'void': return 'rgba(45,52,54,0.1)';
  }
}

function assignEncounterGroup(rng: SeededRandom, starClass: StarClass, hasFaction: boolean): EncounterGroup | null {
  if (rng.next() < 0.3) return null; // 30% of stars are quiet — no encounters in transit
  if (starClass === 'void') return 'anomaly_cluster';
  if (hasFaction) return rng.next() < 0.6 ? 'patrol_zone' : 'trade_route';
  const r = rng.next();
  if (r < 0.3) return 'debris_field';
  if (r < 0.5) return 'danger_zone';
  if (r < 0.7) return 'trade_route';
  return null;
}

/**
 * Generate galaxy — 50 stars (UQM had ~500 but each was a real destination).
 * We use fewer, spaced further apart, so each star matters.
 */
export function generateGalaxy(seed: number, starCount = 50): { stars: StarSystem[]; factions: Faction[] } {
  const rng = new SeededRandom(seed);
  const stars: StarSystem[] = [];
  const usedNames = new Set<string>();

  // Poisson-disk-like placement: reject stars too close to existing ones
  const MIN_DIST = 60; // minimum distance between stars

  for (let attempts = 0; stars.length < starCount && attempts < starCount * 10; attempts++) {
    // Spiral arms for structure
    const arm = rng.int(0, 3);
    const armAngle = (arm * Math.PI) / 2;
    const dist = rng.range(60, 460);
    const angle = armAngle + (dist / 460) * Math.PI * 1.5 + rng.gaussian(0, 0.3);
    const spread = rng.gaussian(0, 25 + dist * 0.06);

    const x = 500 + Math.cos(angle) * dist + Math.cos(angle + Math.PI / 2) * spread;
    const y = 500 + Math.sin(angle) * dist + Math.sin(angle + Math.PI / 2) * spread;

    const cx = Math.max(30, Math.min(970, x));
    const cy = Math.max(30, Math.min(970, y));

    // Reject if too close to any existing star
    const tooClose = stars.some(s => Math.hypot(s.x - cx, s.y - cy) < MIN_DIST);
    if (tooClose) continue;

    let name: string;
    do { name = generateStarName(rng); } while (usedNames.has(name));
    usedNames.add(name);

    const starClass = assignStarClass(rng);
    const baseRadius = starClass === 'giant' ? 4 : starClass === 'dwarf' ? 1.5 : 2.5;

    stars.push({
      id: `star-${stars.length}`,
      name,
      x: cx,
      y: cy,
      starClass,
      radius: baseRadius + rng.range(-0.5, 0.5),
      luminosity: rng.range(0.3, 1),
      planets: rng.int(0, 8),
      resources: rng.next(),
      factionId: null,
      explored: false,
      anomaly: rng.next() < 0.1,
      connections: [],
      encounterGroup: null, // assigned after factions
    });
  }

  // Build connection graph — connect to 2-3 nearest within range
  for (const star of stars) {
    const distances = stars
      .filter(s => s.id !== star.id)
      .map(s => ({ id: s.id, dist: Math.hypot(s.x - star.x, s.y - star.y) }))
      .sort((a, b) => a.dist - b.dist);

    const connectionCount = rng.int(2, 3);
    for (let j = 0; j < Math.min(connectionCount, distances.length); j++) {
      if (distances[j].dist < 180) {
        if (!star.connections.includes(distances[j].id)) {
          star.connections.push(distances[j].id);
        }
        const target = stars.find(s => s.id === distances[j].id)!;
        if (!target.connections.includes(star.id)) {
          target.connections.push(star.id);
        }
      }
    }
  }

  // Generate factions (4 instead of 6 — less noise)
  const factions: Faction[] = FACTION_NAMES.map((name, i) => ({
    id: `faction-${i}`,
    name,
    color: FACTION_COLORS[i],
    disposition: rng.int(-30, 30),
    aggression: rng.range(0.2, 0.8),
    territory: [],
    values: FACTION_VALUES[i],
    motto: FACTION_MOTTOS[i],
  }));

  // Seed faction territories — smaller, more distinct regions
  for (const faction of factions) {
    const available = stars.filter(s => !s.factionId);
    if (available.length === 0) continue;
    const coreStar = rng.pick(available);
    coreStar.factionId = faction.id;
    faction.territory.push(coreStar.id);

    const expansionSize = rng.int(4, 10);
    let frontier = [coreStar];
    for (let e = 0; e < expansionSize && frontier.length > 0; e++) {
      const current = rng.pick(frontier);
      for (const connId of current.connections) {
        const conn = stars.find(s => s.id === connId)!;
        if (!conn.factionId) {
          conn.factionId = faction.id;
          faction.territory.push(conn.id);
          frontier.push(conn);
        }
      }
      frontier = frontier.filter(f => f.connections.some(c => !stars.find(s => s.id === c)!.factionId));
    }
  }

  // Assign encounter groups AFTER factions are placed
  for (const star of stars) {
    star.encounterGroup = assignEncounterGroup(rng, star.starClass, !!star.factionId);
  }

  // Mark player start area as explored
  const centerStars = stars
    .map(s => ({ s, dist: Math.hypot(s.x - 500, s.y - 500) }))
    .sort((a, b) => a.dist - b.dist);
  for (let i = 0; i < Math.min(3, centerStars.length); i++) {
    centerStars[i].s.explored = true;
  }

  return { stars, factions };
}
