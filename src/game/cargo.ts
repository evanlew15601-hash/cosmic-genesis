// Cargo hold + faction-demand-based trade pricing.
// Mined minerals stack into a finite cargo hold; players sell at faction stations
// for prices that vary by faction demand and current disposition.

import { MineralType, getMineralValue } from './planets';
import { Faction } from './galaxy';

export interface CargoItem {
  type: MineralType;
  quantity: number;
}

export const BASE_CARGO_CAPACITY = 20;

export function getCargoUsed(cargo: CargoItem[]): number {
  return cargo.reduce((s, c) => s + c.quantity, 0);
}

/** Cargo + locked job-manifest units. Used everywhere capacity is enforced. */
export function getTotalCargoUsed(cargo: CargoItem[], manifestUnits: number): number {
  return getCargoUsed(cargo) + manifestUnits;
}

export function addToCargo(
  cargo: CargoItem[],
  type: MineralType,
  qty: number,
  capacity: number,
): { cargo: CargoItem[]; added: number } {
  const space = Math.max(0, capacity - getCargoUsed(cargo));
  const added = Math.min(qty, space);
  if (added <= 0) return { cargo, added: 0 };
  const existing = cargo.find(c => c.type === type);
  const next = existing
    ? cargo.map(c => (c.type === type ? { ...c, quantity: c.quantity + added } : c))
    : [...cargo, { type, quantity: added }];
  return { cargo: next, added };
}

export function removeFromCargo(cargo: CargoItem[], type: MineralType, qty: number): CargoItem[] {
  return cargo
    .map(c => (c.type === type ? { ...c, quantity: c.quantity - qty } : c))
    .filter(c => c.quantity > 0);
}

// Deterministic FNV-1a hash → 0..1
function hash01(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

/**
 * Faction-specific demand multiplier for a mineral, deterministic per faction.
 * Range ~0.5..1.8. Stable across the session without storing on the faction.
 */
export function getFactionDemand(factionId: string, mineral: MineralType): number {
  return 0.5 + hash01(`${factionId}:${mineral}`) * 1.3;
}

export function getDemandLabel(mult: number): { label: string; color: string } {
  if (mult >= 1.45) return { label: 'HIGH DEMAND', color: 'hsl(140 70% 55%)' };
  if (mult >= 1.05) return { label: 'NORMAL', color: 'hsl(45 60% 60%)' };
  if (mult >= 0.75) return { label: 'LOW', color: 'hsl(25 50% 55%)' };
  return { label: 'GLUTTED', color: 'hsl(0 60% 55%)' };
}

/**
 * Sell price per unit at a station. Independent / unaffiliated stations
 * pay a flat 0.7x of base value (no demand market). Faction stations pay
 * base * demand * disposition modifier.
 */
export function getSellPrice(mineral: MineralType, faction: Faction | null): number {
  const base = getMineralValue(mineral);
  if (!faction) return Math.max(1, Math.round(base * 0.7));
  const demand = getFactionDemand(faction.id, mineral);
  const dispMod = 1 + (faction.disposition / 100) * 0.15; // -100..100 → 0.85..1.15
  return Math.max(1, Math.round(base * demand * dispMod));
}
