// Crew & Ship Modules — UQM-style crew management and upgradeable ship systems
// Crew affects ship performance. Modules are bought at docks for credits.

export interface CrewMember {
  role: CrewRole;
  name: string;
  skill: number; // 0-1
}

export type CrewRole = 'pilot' | 'engineer' | 'gunner' | 'medic' | 'scientist';

export interface ShipModule {
  id: string;
  name: string;
  type: ModuleType;
  tier: number; // 1-3
  installed: boolean;
  effect: ModuleEffect;
  cost: number;
}

export type ModuleType = 'engine' | 'hull' | 'scanner' | 'fuel_tank' | 'mining_rig' | 'cargo_hold';

export interface ModuleEffect {
  thrustBonus?: number;    // multiplier
  hullBonus?: number;      // flat bonus to maxHull
  fuelBonus?: number;      // flat bonus to maxFuel
  scanRange?: number;      // bonus scan range
  miningYield?: number;    // multiplier for mining output
  cargoBonus?: number;     // flat bonus to cargo capacity
}

const CREW_NAMES: Record<CrewRole, string[]> = {
  pilot: ['Kira Voss', 'Jax Terell', 'Nova Shen'],
  engineer: ['Dex Moray', 'Ilya Renn', 'Sable Ortiz'],
  gunner: ['Rez Calloway', 'Fenn Drak', 'Ash Korben'],
  medic: ['Lin Havar', 'Dr. Mira Pell', 'Zeph Aina'],
  scientist: ['Prof. Yael Koss', 'Ori Tannis', 'Sera Quill'],
};

const CREW_HIRE_COST: Record<CrewRole, number> = {
  pilot: 80,
  engineer: 100,
  gunner: 90,
  medic: 120,
  scientist: 110,
};

const ROLE_DESCRIPTIONS: Record<CrewRole, string> = {
  pilot: 'Improves thrust and maneuverability',
  engineer: 'Reduces fuel consumption',
  gunner: 'Better combat outcomes',
  medic: 'Passive hull regeneration when docked',
  scientist: 'Improved scan results and mining yield',
};

// Module catalog — available at docks
const MODULE_CATALOG: Omit<ShipModule, 'installed'>[] = [
  { id: 'eng-1', name: 'Mk.II Thruster', type: 'engine', tier: 1, effect: { thrustBonus: 0.2 }, cost: 150 },
  { id: 'eng-2', name: 'Mk.III Thruster', type: 'engine', tier: 2, effect: { thrustBonus: 0.5 }, cost: 400 },
  { id: 'hull-1', name: 'Armor Plating', type: 'hull', tier: 1, effect: { hullBonus: 25 }, cost: 120 },
  { id: 'hull-2', name: 'Composite Armor', type: 'hull', tier: 2, effect: { hullBonus: 50 }, cost: 350 },
  { id: 'fuel-1', name: 'Aux Fuel Pod', type: 'fuel_tank', tier: 1, effect: { fuelBonus: 25 }, cost: 100 },
  { id: 'fuel-2', name: 'Extended Tanks', type: 'fuel_tank', tier: 2, effect: { fuelBonus: 60 }, cost: 300 },
  { id: 'scan-1', name: 'Deep Scanner', type: 'scanner', tier: 1, effect: { scanRange: 1 }, cost: 200 },
  { id: 'mine-1', name: 'Mining Laser', type: 'mining_rig', tier: 1, effect: { miningYield: 1.5 }, cost: 180 },
  { id: 'mine-2', name: 'Heavy Extractor', type: 'mining_rig', tier: 2, effect: { miningYield: 2.0 }, cost: 450 },
  { id: 'cargo-1', name: 'Cargo Bay', type: 'cargo_hold', tier: 1, effect: { cargoBonus: 20 }, cost: 140 },
  { id: 'cargo-2', name: 'Expanded Hold', type: 'cargo_hold', tier: 2, effect: { cargoBonus: 50 }, cost: 380 },
];

export function getModuleCatalog(): ShipModule[] {
  return MODULE_CATALOG.map(m => ({ ...m, installed: false }));
}

export function getCrewHireCost(role: CrewRole): number {
  return CREW_HIRE_COST[role];
}

export function getCrewRoleDescription(role: CrewRole): string {
  return ROLE_DESCRIPTIONS[role];
}

export function getAvailableCrewName(role: CrewRole, existingCrew: CrewMember[]): string | null {
  const taken = new Set(existingCrew.map(c => c.name));
  const available = CREW_NAMES[role].filter(n => !taken.has(n));
  return available.length > 0 ? available[0] : null;
}

export function getCrewBonus(crew: CrewMember[], role: CrewRole): number {
  const member = crew.find(c => c.role === role);
  return member ? member.skill : 0;
}

export function getModuleEffect(modules: ShipModule[]): ModuleEffect {
  const combined: ModuleEffect = {};
  for (const m of modules) {
    if (!m.installed) continue;
    if (m.effect.thrustBonus) combined.thrustBonus = (combined.thrustBonus ?? 0) + m.effect.thrustBonus;
    if (m.effect.hullBonus) combined.hullBonus = (combined.hullBonus ?? 0) + m.effect.hullBonus;
    if (m.effect.fuelBonus) combined.fuelBonus = (combined.fuelBonus ?? 0) + m.effect.fuelBonus;
    if (m.effect.scanRange) combined.scanRange = (combined.scanRange ?? 0) + m.effect.scanRange;
    if (m.effect.miningYield) combined.miningYield = Math.max(combined.miningYield ?? 1, m.effect.miningYield);
    if (m.effect.cargoBonus) combined.cargoBonus = (combined.cargoBonus ?? 0) + m.effect.cargoBonus;
  }
  return combined;
}

export const ALL_CREW_ROLES: CrewRole[] = ['pilot', 'engineer', 'gunner', 'medic', 'scientist'];
