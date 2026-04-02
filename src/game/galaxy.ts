// Procedural galaxy generation - fully original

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
}

export interface Faction {
  id: string;
  name: string;
  color: string; // hsl string
  disposition: number; // -100 to 100 toward player
  aggression: number; // 0-1
  territory: string[]; // star system IDs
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
  'Tessera Compact',
  'The Wound Eternal',
];

const FACTION_COLORS = [
  '140 60% 45%', // green
  '0 70% 50%',   // red
  '45 70% 55%',  // gold
  '270 40% 55%', // purple
  '187 80% 48%', // cyan
  '320 60% 50%', // magenta
];

const FACTION_VALUES = [
  ['harmony', 'patience', 'recursion'],
  ['expansion', 'dominance', 'clarity'],
  ['balance', 'memory', 'stillness'],
  ['transformation', 'hunger', 'renewal'],
  ['precision', 'cooperation', 'symmetry'],
  ['entropy', 'transcendence', 'isolation'],
];

const FACTION_MOTTOS = [
  'We are the echo that remembers.',
  'The void yields to those who claim it.',
  'In stillness, truth persists.',
  'Burn away what was; become what must be.',
  'Each part reflects the whole.',
  'What frays shall not be mended.',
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

export function generateGalaxy(seed: number, starCount = 200): { stars: StarSystem[]; factions: Faction[] } {
  const rng = new SeededRandom(seed);
  const stars: StarSystem[] = [];
  const usedNames = new Set<string>();

  // Generate stars in spiral arm pattern
  for (let i = 0; i < starCount; i++) {
    // Spiral arms
    const arm = rng.int(0, 3);
    const armAngle = (arm * Math.PI) / 2;
    const dist = rng.range(50, 480);
    const angle = armAngle + (dist / 480) * Math.PI * 1.5 + rng.gaussian(0, 0.3);
    const spread = rng.gaussian(0, 30 + dist * 0.08);

    const x = 500 + Math.cos(angle) * dist + Math.cos(angle + Math.PI / 2) * spread;
    const y = 500 + Math.sin(angle) * dist + Math.sin(angle + Math.PI / 2) * spread;

    let name: string;
    do { name = generateStarName(rng); } while (usedNames.has(name));
    usedNames.add(name);

    const starClass = assignStarClass(rng);
    const baseRadius = starClass === 'giant' ? 4 : starClass === 'dwarf' ? 1.5 : 2.5;

    stars.push({
      id: `star-${i}`,
      name,
      x: Math.max(20, Math.min(980, x)),
      y: Math.max(20, Math.min(980, y)),
      starClass,
      radius: baseRadius + rng.range(-0.5, 0.5),
      luminosity: rng.range(0.3, 1),
      planets: rng.int(0, 8),
      resources: rng.next(),
      factionId: null,
      explored: false,
      anomaly: rng.next() < 0.08,
      connections: [],
    });
  }

  // Build connection graph (nearest neighbors)
  for (const star of stars) {
    const distances = stars
      .filter(s => s.id !== star.id)
      .map(s => ({ id: s.id, dist: Math.hypot(s.x - star.x, s.y - star.y) }))
      .sort((a, b) => a.dist - b.dist);

    const connectionCount = rng.int(2, 4);
    for (let j = 0; j < Math.min(connectionCount, distances.length); j++) {
      if (distances[j].dist < 120) {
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

  // Generate factions and assign territories
  const factions: Faction[] = FACTION_NAMES.map((name, i) => ({
    id: `faction-${i}`,
    name,
    color: FACTION_COLORS[i],
    disposition: rng.int(-50, 50),
    aggression: rng.range(0.1, 0.9),
    territory: [],
    values: FACTION_VALUES[i],
    motto: FACTION_MOTTOS[i],
  }));

  // Seed faction territories from random cores and expand
  for (const faction of factions) {
    const coreStar = rng.pick(stars.filter(s => !s.factionId));
    if (!coreStar) continue;
    coreStar.factionId = faction.id;
    faction.territory.push(coreStar.id);

    // Expand territory
    const expansionSize = rng.int(8, 25);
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

  // Mark player start area as explored
  const centerStars = stars
    .map(s => ({ s, dist: Math.hypot(s.x - 500, s.y - 500) }))
    .sort((a, b) => a.dist - b.dist);
  for (let i = 0; i < Math.min(5, centerStars.length); i++) {
    centerStars[i].s.explored = true;
  }

  return { stars, factions };
}
