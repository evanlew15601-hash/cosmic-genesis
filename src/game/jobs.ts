// Faction transport / trade jobs — accept at one station, deliver at another.
// UQM-inspired: factions post needs at their starbases. Manifests occupy
// cargo space until delivered. Auto-completes when docked at destination.

import { SeededRandom } from '../engine/random';
import { Faction, StarSystem } from './galaxy';
import { MineralType, getMineralValue } from './planets';

export type JobStatus = 'available' | 'active' | 'completed' | 'expired';

export interface Job {
  id: string;
  factionId: string;        // issuing faction (also pays out)
  originStarId: string;     // accept here
  destStarId: string;       // deliver here
  cargoType: MineralType;
  cargoQty: number;
  reward: number;           // credits on delivery
  dispositionReward: number;
  postedTick: number;
  expiresTick: number;      // removed from board after this tick
  status: JobStatus;
}

const JOB_DURATION_TICKS = 60 * 60 * 6;  // ~6 minutes of board life
const JOBS_PER_STATION = 3;

/**
 * Generate the available job board for a faction-controlled origin star.
 * Destinations prefer same-faction or neighbouring-faction stars within range.
 */
export function generateJobsForStation(
  origin: StarSystem,
  factions: Faction[],
  stars: StarSystem[],
  rng: SeededRandom,
  tick: number,
): Job[] {
  if (!origin.factionId) return [];
  const faction = factions.find(f => f.id === origin.factionId);
  if (!faction) return [];

  // Candidate destinations: any other star with a faction, within 350 units
  const candidates = stars.filter(s =>
    s.id !== origin.id &&
    s.factionId &&
    Math.hypot(s.x - origin.x, s.y - origin.y) < 350,
  );
  if (candidates.length === 0) return [];

  const jobs: Job[] = [];
  const minerals: MineralType[] = ['iron', 'copper', 'titanium', 'platinum', 'xenocryst', 'darkmatter'];

  for (let i = 0; i < JOBS_PER_STATION; i++) {
    const dest = rng.pick(candidates);
    const cargoType = rng.pick(minerals);
    const cargoQty = rng.int(3, 10);
    const dist = Math.hypot(dest.x - origin.x, dest.y - origin.y);
    const baseValue = getMineralValue(cargoType) * cargoQty;
    // Reward: cargo base value + distance premium + faction generosity (disposition)
    const distPremium = Math.round(dist * 0.4);
    const dispMod = 1 + Math.max(0, faction.disposition) / 200; // 1..1.5
    const reward = Math.round((baseValue * 1.2 + distPremium) * dispMod);
    const dispositionReward = dest.factionId === origin.factionId ? 3 : 1;

    jobs.push({
      id: `job-${origin.id}-${tick}-${i}`,
      factionId: origin.factionId,
      originStarId: origin.id,
      destStarId: dest.id,
      cargoType,
      cargoQty,
      reward,
      dispositionReward,
      postedTick: tick,
      expiresTick: tick + JOB_DURATION_TICKS,
      status: 'available',
    });
  }
  return jobs;
}

/** Total cargo units occupied by accepted job manifests. */
export function getManifestUsed(jobs: Job[]): number {
  return jobs
    .filter(j => j.status === 'active')
    .reduce((s, j) => s + j.cargoQty, 0);
}

/** Active jobs whose destination is the given star. */
export function getJobsToDeliver(jobs: Job[], starId: string): Job[] {
  return jobs.filter(j => j.status === 'active' && j.destStarId === starId);
}
