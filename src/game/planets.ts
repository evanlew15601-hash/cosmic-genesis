// Planet scanning & mining system — UQM-style planet lander mineral gathering
// Each star has procedurally generated planets with mineral deposits.
// Players scan planets to reveal deposits, then mine for credits.

import { SeededRandom } from '../engine/random';
import { StarClass } from './galaxy';

export type MineralType = 'iron' | 'copper' | 'titanium' | 'platinum' | 'xenocryst' | 'darkmatter';

export interface MineralDeposit {
  type: MineralType;
  quantity: number;   // units available
  mined: number;      // units already extracted
  danger: number;     // 0-1, chance of hull damage per mining op
}

export interface Planet {
  id: string;
  name: string;
  type: PlanetType;
  orbitRadius: number; // relative 0-1
  size: number;        // 0.3-2
  deposits: MineralDeposit[];
  scanned: boolean;
  color: string;
}

export type PlanetType = 'rocky' | 'gas' | 'ice' | 'molten' | 'barren' | 'terran';

const MINERAL_VALUES: Record<MineralType, number> = {
  iron: 5,
  copper: 8,
  titanium: 15,
  platinum: 25,
  xenocryst: 50,
  darkmatter: 80,
};

const MINERAL_COLORS: Record<MineralType, string> = {
  iron: '15 60% 50%',
  copper: '25 70% 55%',
  titanium: '200 40% 65%',
  platinum: '45 10% 75%',
  xenocryst: '280 60% 60%',
  darkmatter: '260 80% 30%',
};

const PLANET_COLORS: Record<PlanetType, string> = {
  rocky: '#8B7355',
  gas: '#C4A882',
  ice: '#A8D8EA',
  molten: '#FF6B35',
  barren: '#6B6B6B',
  terran: '#4A9B6E',
};

const PLANET_TYPE_NAMES: Record<PlanetType, string> = {
  rocky: 'Rocky',
  gas: 'Gas Giant',
  ice: 'Ice World',
  molten: 'Molten',
  barren: 'Barren',
  terran: 'Terran',
};

export function getMineralValue(type: MineralType): number {
  return MINERAL_VALUES[type];
}

export function getMineralColor(type: MineralType): string {
  return MINERAL_COLORS[type];
}

export function getPlanetColor(type: PlanetType): string {
  return PLANET_COLORS[type];
}

export function getPlanetTypeName(type: PlanetType): string {
  return PLANET_TYPE_NAMES[type];
}

function pickPlanetType(rng: SeededRandom, starClass: StarClass): PlanetType {
  const r = rng.next();
  switch (starClass) {
    case 'ember':
    case 'giant':
      return r < 0.5 ? 'molten' : r < 0.8 ? 'rocky' : 'barren';
    case 'azure':
      return r < 0.3 ? 'ice' : r < 0.6 ? 'terran' : r < 0.85 ? 'rocky' : 'gas';
    case 'sol':
      return r < 0.25 ? 'terran' : r < 0.5 ? 'rocky' : r < 0.7 ? 'gas' : r < 0.85 ? 'ice' : 'barren';
    case 'dwarf':
      return r < 0.4 ? 'barren' : r < 0.7 ? 'rocky' : r < 0.9 ? 'ice' : 'molten';
    case 'binary':
      return r < 0.3 ? 'gas' : r < 0.6 ? 'molten' : r < 0.85 ? 'rocky' : 'barren';
    case 'void':
      return r < 0.5 ? 'barren' : r < 0.8 ? 'ice' : 'rocky';
  }
}

function generateDeposits(rng: SeededRandom, planetType: PlanetType, resources: number): MineralDeposit[] {
  const deposits: MineralDeposit[] = [];
  const count = rng.int(0, 3);

  // Planet type influences what minerals appear
  const mineralPool: { type: MineralType; weight: number }[] = [];
  switch (planetType) {
    case 'rocky':
      mineralPool.push({ type: 'iron', weight: 0.4 }, { type: 'copper', weight: 0.3 }, { type: 'titanium', weight: 0.2 }, { type: 'platinum', weight: 0.1 });
      break;
    case 'molten':
      mineralPool.push({ type: 'iron', weight: 0.3 }, { type: 'titanium', weight: 0.3 }, { type: 'platinum', weight: 0.2 }, { type: 'xenocryst', weight: 0.2 });
      break;
    case 'ice':
      mineralPool.push({ type: 'copper', weight: 0.3 }, { type: 'platinum', weight: 0.3 }, { type: 'darkmatter', weight: 0.2 }, { type: 'iron', weight: 0.2 });
      break;
    case 'terran':
      mineralPool.push({ type: 'iron', weight: 0.3 }, { type: 'copper', weight: 0.3 }, { type: 'titanium', weight: 0.2 }, { type: 'xenocryst', weight: 0.2 });
      break;
    case 'barren':
      mineralPool.push({ type: 'iron', weight: 0.5 }, { type: 'copper', weight: 0.3 }, { type: 'darkmatter', weight: 0.2 });
      break;
    case 'gas':
      mineralPool.push({ type: 'xenocryst', weight: 0.4 }, { type: 'darkmatter', weight: 0.4 }, { type: 'platinum', weight: 0.2 });
      break;
  }

  for (let i = 0; i < count; i++) {
    let roll = rng.next();
    let selectedType: MineralType = 'iron';
    for (const m of mineralPool) {
      roll -= m.weight;
      if (roll <= 0) { selectedType = m.type; break; }
    }

    // Avoid duplicate mineral types
    if (deposits.some(d => d.type === selectedType)) continue;

    const baseQty = Math.ceil(rng.range(2, 8) * (0.5 + resources));
    const danger = planetType === 'molten' ? rng.range(0.2, 0.5)
      : planetType === 'gas' ? rng.range(0.3, 0.6)
      : rng.range(0, 0.2);

    deposits.push({
      type: selectedType,
      quantity: baseQty,
      mined: 0,
      danger,
    });
  }

  return deposits;
}

const PLANET_NAME_SUFFIXES = ['α', 'β', 'γ', 'δ', 'ε', 'ζ', 'η', 'θ'];

/**
 * Generate planets for a star system — called once per star, deterministic via seed.
 * UQM pattern: each star has 0-8 planets, each with mineral deposits.
 */
export function generatePlanets(starId: string, starName: string, starClass: StarClass, planetCount: number, resources: number, seed: number): Planet[] {
  const rng = new SeededRandom(seed);
  const planets: Planet[] = [];

  for (let i = 0; i < planetCount; i++) {
    const type = pickPlanetType(rng, starClass);
    planets.push({
      id: `${starId}-p${i}`,
      name: `${starName} ${PLANET_NAME_SUFFIXES[i] || (i + 1).toString()}`,
      type,
      orbitRadius: (i + 1) / (planetCount + 1),
      size: type === 'gas' ? rng.range(1.2, 2) : rng.range(0.4, 1.1),
      deposits: generateDeposits(rng, type, resources),
      scanned: false,
      color: PLANET_COLORS[type],
    });
  }

  return planets;
}
