// Faction dialogue — UQM-style lore snippets when docking at faction stars
// Each faction has personality-driven lines based on disposition

import { Faction } from './galaxy';
import { SeededRandom } from '../engine/random';

interface DialogueLine {
  speaker: string;
  text: string;
}

const DIALOGUE_POOL: Record<string, { friendly: string[]; neutral: string[]; hostile: string[] }> = {
  'The Resonance Collective': {
    friendly: [
      'Welcome, harmonic traveler. Your resonance aligns with ours.',
      'The Collective remembers your kindness. Dock freely.',
      'We sense echoes of understanding in your signal. You are welcome here.',
    ],
    neutral: [
      'Your frequency is... unfamiliar. State your intentions.',
      'The Collective observes. We neither welcome nor reject.',
      'An outsider. Curious. You may dock, but tread carefully.',
    ],
    hostile: [
      'Your dissonance offends us. Dock quickly and leave.',
      'We remember your actions. The echo does not forgive easily.',
      'You disturb the harmonic. Services are limited.',
    ],
  },
  'Drift Sovereignty': {
    friendly: [
      'A proven captain. The Sovereignty acknowledges strength.',
      'You have earned passage through our void. Trade is open.',
      'The Drift favors the bold. You qualify.',
    ],
    neutral: [
      'Unknown vessel. The Sovereignty watches all who enter.',
      'State your business. We don\'t waste fuel on pleasantries.',
      'You are in Sovereignty space. Act accordingly.',
    ],
    hostile: [
      'You dare return? Credits talk louder than apologies.',
      'The Sovereignty has a long memory and short patience.',
      'Dock if you must. But our guns remain trained.',
    ],
  },
  'The Pale Accord': {
    friendly: [
      'Stillness greets you, friend. The Accord honors your presence.',
      'In balance, we find peace. Your account is in good standing.',
      'The memory of your deeds is recorded favorably.',
    ],
    neutral: [
      'The Accord neither hurries nor delays. What do you seek?',
      'Balance requires patience. We will assess your request.',
      'You are unknown to the Accord. That is neither good nor bad.',
    ],
    hostile: [
      'Imbalance follows you. Rectify it or depart.',
      'The Accord remembers disruption. Tread with care.',
      'Your presence strains the stillness. Be brief.',
    ],
  },
  'Cinderveil Dominion': {
    friendly: [
      'The flame recognizes its own. Burn bright, ally.',
      'You have proven your worth in transformation. Welcome.',
      'The Dominion\'s forges are open to you.',
    ],
    neutral: [
      'Another traveler seeking warmth. The Cinderveil permits docking.',
      'Raw material arrives. We shall see what you become.',
      'The fire does not judge — it only transforms.',
    ],
    hostile: [
      'Ash and ruin follow those who cross the Cinderveil.',
      'You smell of betrayal. The flames remember.',
      'Dock if you wish to burn. Services come at premium cost.',
    ],
  },
};

export function getFactionDialogue(faction: Faction, seed: number): DialogueLine | null {
  const pool = DIALOGUE_POOL[faction.name];
  if (!pool) return null;

  const rng = new SeededRandom(seed);
  const mood = faction.disposition > 20 ? 'friendly' : faction.disposition < -20 ? 'hostile' : 'neutral';
  const lines = pool[mood];
  const text = lines[rng.int(0, lines.length - 1)];

  return {
    speaker: faction.name.toUpperCase(),
    text,
  };
}
