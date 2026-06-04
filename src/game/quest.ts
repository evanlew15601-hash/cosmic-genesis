// Main quest arc — "The Resonant Signal".
//
// Original story scaffold legally distinct from Star Control / Ur-Quan Masters.
// The arc is a multi-stage progression that hooks into systems already in the
// game (exploration objective, branching conversations, planet mining) rather
// than adding new content pipelines:
//
//   Stage 0 — Listen for the Signal:    explore enough stars to triangulate
//             the source (mirrors the existing GameObjective "signal_source").
//   Stage 1 — Gather Echoes:             coax 3 distinct factions into sharing
//             their lore (each faction's `shared_lore` conversation flag counts
//             as one echo).
//   Stage 2 — Recover Precursor Shards:  while mining xenocryst or darkmatter
//             deposits, there is a small chance to recover a Precursor Shard.
//             3 shards are required.
//   Stage 3 — Confront the Source:       once echoes + shards are gathered AND
//             the signal source is found, the player can dock at the source
//             star to finish the arc.
//
// Each stage records its own progress; later UI surfaces the next actionable
// hint so the player always knows what to do next.

export type QuestStageId = 'signal' | 'echoes' | 'shards' | 'confront' | 'done';

export interface QuestState {
  stage: QuestStageId;
  // Stage 1: which faction ids the player has gathered an echo from
  echoFactionIds: string[];
  echoesRequired: number;
  // Stage 2: precursor shards recovered while mining
  shards: number;
  shardsRequired: number;
}

export function createInitialQuestState(): QuestState {
  return {
    stage: 'signal',
    echoFactionIds: [],
    echoesRequired: 3,
    shards: 0,
    shardsRequired: 3,
  };
}

export interface QuestStageInfo {
  id: QuestStageId;
  title: string;
  summary: string;
  hint: string;
}

export const QUEST_STAGES: Record<QuestStageId, QuestStageInfo> = {
  signal: {
    id: 'signal',
    title: 'I. Listen for the Signal',
    summary: 'A repeating tone bleeds through hyperspace. Explore enough star systems to triangulate its source.',
    hint: 'Visit unexplored stars until the signal can be located.',
  },
  echoes: {
    id: 'echoes',
    title: 'II. Gather the Echoes',
    summary: 'The captains of the old factions all hear something. Hail at least three different factions and draw out their lore — they each remember a fragment of the song.',
    hint: 'Dock at faction stations and HAIL CAPTAIN. Ask about their lore.',
  },
  shards: {
    id: 'shards',
    title: 'III. Recover Precursor Shards',
    summary: 'The shards resonate with the signal. They lie buried in the rarest mineral deposits — xenocryst and darkmatter. Recover three.',
    hint: 'Mine xenocryst or darkmatter deposits. Each carries a chance of yielding a shard.',
  },
  confront: {
    id: 'confront',
    title: 'IV. Confront the Source',
    summary: 'You have the echoes and the shards. Travel to the triangulated source star and dock — what waits there has waited a long time.',
    hint: 'Dock at the signal source star to complete the arc.',
  },
  done: {
    id: 'done',
    title: 'V. Resonance Achieved',
    summary: 'The shards sang back, and the source answered. The arc is complete. The galaxy is still here, but it is listening differently now.',
    hint: 'Continue exploring or start a new game.',
  },
};

// Stage advancement helpers — all pure, called from state reducers.

export function recordEcho(q: QuestState, factionId: string): QuestState {
  if (q.echoFactionIds.includes(factionId)) return q;
  const echoFactionIds = [...q.echoFactionIds, factionId];
  return { ...q, echoFactionIds };
}

export function recordShard(q: QuestState, count = 1): QuestState {
  return { ...q, shards: Math.min(q.shardsRequired, q.shards + count) };
}

// Given current quest state + world conditions, compute the stage the arc
// should be on. Stages can advance past the player's current "active" stage
// silently (e.g. they collect a shard before finishing echoes); the displayed
// stage is whichever objective is still unfinished, in order.
export function deriveStage(
  q: QuestState,
  opts: { signalRevealed: boolean; signalConfronted: boolean },
): QuestStageId {
  if (opts.signalConfronted) return 'done';
  if (!opts.signalRevealed) return 'signal';
  if (q.echoFactionIds.length < q.echoesRequired) return 'echoes';
  if (q.shards < q.shardsRequired) return 'shards';
  return 'confront';
}

// Roll for a shard while mining. Only xenocryst / darkmatter qualify, and
// only when the player still needs more. Deterministic via injected rng.
export function rollShard(
  q: QuestState,
  mineralType: string,
  rng: { next: () => number },
): boolean {
  if (q.shards >= q.shardsRequired) return false;
  if (mineralType !== 'xenocryst' && mineralType !== 'darkmatter') return false;
  const chance = mineralType === 'darkmatter' ? 0.35 : 0.18;
  return rng.next() < chance;
}
