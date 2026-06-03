// Branching faction conversations — original, legally distinct from UQM dialogue.
// Each faction has a small tree of nodes keyed by id; choices apply effects
// (disposition shift, credits cost, flag set, jump to node, end, or hostile -> combat).
//
// Trees are intentionally compact but flavored to each faction's values. The
// "root" choice is selected based on current disposition so encounters feel
// like a relationship, not a static menu.

export type ConversationEffect = {
  disposition?: number;     // delta applied to the faction
  credits?: number;         // delta applied to player (negative = pay tribute)
  setFlag?: string;         // mark a milestone (e.g. shared_lore)
  goto?: string;            // jump to another node
  end?: boolean;            // close the conversation
  hostile?: boolean;        // close and immediately spawn melee
};

export interface ConversationChoice {
  text: string;
  requiresFlag?: string;    // only show if flag set
  hideIfFlag?: string;      // hide if flag set
  minDisposition?: number;  // only show if faction disposition >= this
  maxDisposition?: number;  // only show if faction disposition <= this
  costCredits?: number;     // gate by ability to pay
  effect: ConversationEffect;
}

export interface ConversationNode {
  id: string;
  speakerLine: string;       // what the alien says
  choices: ConversationChoice[];
}

export interface ConversationTree {
  factionId: string;
  // Root selectors based on disposition; first matching root wins
  roots: { minDisposition?: number; maxDisposition?: number; node: string }[];
  nodes: Record<string, ConversationNode>;
}

export interface ConversationState {
  factionId: string;
  starId: string;
  nodeId: string;
  flags: Set<string>;
}

// -------- Trees --------
// Generic fallback for factions without bespoke trees
const GENERIC_TREE = (factionId: string): ConversationTree => ({
  factionId,
  roots: [
    { minDisposition: 25, node: 'friend' },
    { maxDisposition: -25, node: 'wary' },
    { node: 'neutral' },
  ],
  nodes: {
    friend: {
      id: 'friend',
      speakerLine: 'You walk among us as one of our own. Speak — what brings you here today?',
      choices: [
        { text: 'I seek news of the wider galaxy.', effect: { goto: 'lore' } },
        { text: 'A small gift, to honor our bond. (-50 CR)', costCredits: 50, effect: { credits: -50, disposition: 4, end: true } },
        { text: 'Just paying respects. Until next time.', effect: { end: true } },
      ],
    },
    neutral: {
      id: 'neutral',
      speakerLine: 'You are unknown to us. State your business plainly.',
      choices: [
        { text: 'I come in peace and would learn of your people.', effect: { disposition: 1, goto: 'lore' } },
        { text: 'A token of goodwill. (-100 CR)', costCredits: 100, effect: { credits: -100, disposition: 6, end: true } },
        { text: 'Nothing. I will leave you to your work.', effect: { end: true } },
        { text: 'Stand aside. I take what I want.', effect: { disposition: -15, hostile: true } },
      ],
    },
    wary: {
      id: 'wary',
      speakerLine: 'Your shadow precedes you here. Choose your next words carefully.',
      choices: [
        { text: 'I wish to make amends. (-200 CR tribute)', costCredits: 200, effect: { credits: -200, disposition: 12, end: true } },
        { text: 'I owe you nothing. Threats do not move me.', effect: { disposition: -5, hostile: true } },
        { text: 'I will depart in silence.', effect: { end: true } },
      ],
    },
    lore: {
      id: 'lore',
      speakerLine: 'Long before the present age, a chord was struck across the void. Some say it still echoes. We listen for it, always.',
      choices: [
        { text: 'Have others sought this echo?', effect: { setFlag: 'shared_lore', disposition: 2, goto: 'lore2' } },
        { text: 'Thank you. I will remember this.', effect: { disposition: 1, end: true } },
      ],
    },
    lore2: {
      id: 'lore2',
      speakerLine: 'A few. Most do not return. Those who do are... changed. If you walk that road, walk it with open eyes.',
      choices: [
        { text: 'I understand. Farewell.', effect: { end: true } },
      ],
    },
  },
});

const RESONANCE_TREE: ConversationTree = {
  factionId: 'faction-0',
  roots: [
    { minDisposition: 25, node: 'r_friend' },
    { maxDisposition: -25, node: 'r_dissonant' },
    { node: 'r_neutral' },
  ],
  nodes: {
    r_friend: {
      id: 'r_friend',
      speakerLine: 'Your waveform sings with ours, harmonic traveler. The chord welcomes you.',
      choices: [
        { text: 'Teach me of the resonance.', effect: { goto: 'r_lore' } },
        { text: 'I offer a tone of gratitude. (-50 CR)', costCredits: 50, effect: { credits: -50, disposition: 5, end: true } },
        { text: 'I drift onward. Be still.', effect: { end: true } },
      ],
    },
    r_neutral: {
      id: 'r_neutral',
      speakerLine: 'A new frequency arrives. Will you align — or interfere?',
      choices: [
        { text: 'I would learn to hear what you hear.', effect: { disposition: 2, goto: 'r_lore' } },
        { text: 'A harmonic offering. (-80 CR)', costCredits: 80, effect: { credits: -80, disposition: 7, end: true } },
        { text: 'I have no use for your music. Step aside.', effect: { disposition: -10, hostile: true } },
        { text: 'I will pass through quietly.', effect: { end: true } },
      ],
    },
    r_dissonant: {
      id: 'r_dissonant',
      speakerLine: 'You strike against the chord. We feel it as pain. Why have you returned?',
      choices: [
        { text: 'I would restore the harmonic. (-180 CR)', costCredits: 180, effect: { credits: -180, disposition: 14, end: true } },
        { text: 'Your music was always noise to me.', effect: { disposition: -6, hostile: true } },
        { text: 'I will depart and trouble you no more.', effect: { end: true } },
      ],
    },
    r_lore: {
      id: 'r_lore',
      speakerLine: 'The resonance is older than any throne or border. It runs beneath thought. When the great signal returned, we awoke to listen.',
      choices: [
        { text: 'A signal? Where does it come from?', effect: { setFlag: 'shared_lore', disposition: 3, goto: 'r_signal' } },
        { text: 'A poetic answer. Farewell.', effect: { end: true } },
      ],
    },
    r_signal: {
      id: 'r_signal',
      speakerLine: 'From beyond the spiral edge. It calls those who can hear. We suspect — you are already on its frequency.',
      choices: [
        { text: 'I will follow it.', effect: { disposition: 2, end: true } },
      ],
    },
  },
};

const SOVEREIGNTY_TREE: ConversationTree = {
  factionId: 'faction-1',
  roots: [
    { minDisposition: 25, node: 's_friend' },
    { maxDisposition: -25, node: 's_enemy' },
    { node: 's_neutral' },
  ],
  nodes: {
    s_friend: {
      id: 's_friend',
      speakerLine: 'The Drift smiles on you, captain. Few survive enough seasons to earn that.',
      choices: [
        { text: 'Tell me what the Sovereignty watches for.', effect: { goto: 's_lore' } },
        { text: 'A bottle for the dockmaster. (-60 CR)', costCredits: 60, effect: { credits: -60, disposition: 3, end: true } },
        { text: 'Cast off. Until next time.', effect: { end: true } },
      ],
    },
    s_neutral: {
      id: 's_neutral',
      speakerLine: 'New keel. Old void. Speak plainly — the Sovereignty wastes no breath on flowers.',
      choices: [
        { text: 'I came to trade and to listen.', effect: { disposition: 1, goto: 's_lore' } },
        { text: 'Bribe for safe passage. (-120 CR)', costCredits: 120, effect: { credits: -120, disposition: 8, end: true } },
        { text: 'I will pass. Do not test me.', effect: { end: true } },
        { text: 'Try me, then. I am no merchant.', effect: { disposition: -12, hostile: true } },
      ],
    },
    s_enemy: {
      id: 's_enemy',
      speakerLine: 'Bold of you to dock. The bounty on your hull has fed three crews already.',
      choices: [
        { text: 'Buy my hull back. (-260 CR)', costCredits: 260, effect: { credits: -260, disposition: 16, end: true } },
        { text: 'Then come collect. I will not run.', effect: { disposition: -4, hostile: true } },
        { text: 'I withdraw. For now.', effect: { end: true } },
      ],
    },
    s_lore: {
      id: 's_lore',
      speakerLine: 'A pulse — out beyond the dead arc. It has set the old captains uneasy. Ships that chase it do not come back the same.',
      choices: [
        { text: 'Has the Sovereignty sent ships?', effect: { setFlag: 'shared_lore', disposition: 2, goto: 's_signal' } },
        { text: 'Mere superstition. Goodbye.', effect: { disposition: -1, end: true } },
      ],
    },
    s_signal: {
      id: 's_signal',
      speakerLine: 'Two. Neither returned. If you sail toward it, sail armed. The void rewards iron, not faith.',
      choices: [
        { text: 'Noted. Cast off.', effect: { end: true } },
      ],
    },
  },
};

const ACCORD_TREE: ConversationTree = {
  factionId: 'faction-2',
  roots: [
    { minDisposition: 25, node: 'a_friend' },
    { maxDisposition: -25, node: 'a_imbalanced' },
    { node: 'a_neutral' },
  ],
  nodes: {
    a_friend: {
      id: 'a_friend',
      speakerLine: 'Stillness greets you, friend. Sit. Speak slowly. We have time.',
      choices: [
        { text: 'Share the memory the Accord keeps.', effect: { goto: 'a_lore' } },
        { text: 'A small offering for the archive. (-40 CR)', costCredits: 40, effect: { credits: -40, disposition: 3, end: true } },
        { text: 'I leave you to your patience.', effect: { end: true } },
      ],
    },
    a_neutral: {
      id: 'a_neutral',
      speakerLine: 'The Accord neither hurries nor delays. What do you bring — burden or balance?',
      choices: [
        { text: 'I bring only curiosity.', effect: { disposition: 2, goto: 'a_lore' } },
        { text: 'Restitution for an old debt. (-90 CR)', costCredits: 90, effect: { credits: -90, disposition: 7, end: true } },
        { text: 'Nothing of consequence.', effect: { end: true } },
        { text: 'Your stillness offends me.', effect: { disposition: -10, hostile: true } },
      ],
    },
    a_imbalanced: {
      id: 'a_imbalanced',
      speakerLine: 'The scale tips against you. We do not seek vengeance — only correction. Will you offer it?',
      choices: [
        { text: 'I will restore the balance. (-220 CR)', costCredits: 220, effect: { credits: -220, disposition: 15, end: true } },
        { text: 'There is nothing to correct.', effect: { disposition: -4, hostile: true } },
        { text: 'I will leave the scales to settle on their own.', effect: { end: true } },
      ],
    },
    a_lore: {
      id: 'a_lore',
      speakerLine: 'In the archive there is a recording — older than our youngest star. A single tone, repeating. We do not know who made it. We only listen.',
      choices: [
        { text: 'Does the tone change?', effect: { setFlag: 'shared_lore', disposition: 3, goto: 'a_signal' } },
        { text: 'A worthy practice. Farewell.', effect: { disposition: 1, end: true } },
      ],
    },
    a_signal: {
      id: 'a_signal',
      speakerLine: 'It has begun to. Lately. Slowly. Whatever was sleeping is preparing to wake.',
      choices: [
        { text: 'I will go and listen for it too.', effect: { end: true } },
      ],
    },
  },
};

const CINDERVEIL_TREE: ConversationTree = {
  factionId: 'faction-3',
  roots: [
    { minDisposition: 25, node: 'c_friend' },
    { maxDisposition: -25, node: 'c_enemy' },
    { node: 'c_neutral' },
  ],
  nodes: {
    c_friend: {
      id: 'c_friend',
      speakerLine: 'The flame knows your shape, sibling. What would you forge today?',
      choices: [
        { text: 'Speak of the deep furnace.', effect: { goto: 'c_lore' } },
        { text: 'Coal for the forge. (-70 CR)', costCredits: 70, effect: { credits: -70, disposition: 4, end: true } },
        { text: 'Burn bright. Farewell.', effect: { end: true } },
      ],
    },
    c_neutral: {
      id: 'c_neutral',
      speakerLine: 'New ore at the gate. Will you melt, or shatter, when the fire takes you?',
      choices: [
        { text: 'I would understand your transformation.', effect: { disposition: 2, goto: 'c_lore' } },
        { text: 'Tribute to the flame. (-110 CR)', costCredits: 110, effect: { credits: -110, disposition: 8, end: true } },
        { text: 'I have no time for your sermons.', effect: { disposition: -3, end: true } },
        { text: 'Your fire is dim. Test me.', effect: { disposition: -10, hostile: true } },
      ],
    },
    c_enemy: {
      id: 'c_enemy',
      speakerLine: 'The ash remembers you. Return what you took, or feed the furnace yourself.',
      choices: [
        { text: 'A heavy tribute. (-240 CR)', costCredits: 240, effect: { credits: -240, disposition: 15, end: true } },
        { text: 'I will not be melted by you.', effect: { disposition: -4, hostile: true } },
        { text: 'I withdraw. The flame waits.', effect: { end: true } },
      ],
    },
    c_lore: {
      id: 'c_lore',
      speakerLine: 'Beneath every star is a deeper fire. One of those fires has begun to sing. We feel it through the metal.',
      choices: [
        { text: 'Where is it singing from?', effect: { setFlag: 'shared_lore', disposition: 3, goto: 'c_signal' } },
        { text: 'A pretty image. Goodbye.', effect: { end: true } },
      ],
    },
    c_signal: {
      id: 'c_signal',
      speakerLine: 'From the rim, where the spiral cools. Go and listen — but remember: fire that wakes does not lie back down.',
      choices: [
        { text: 'I will remember.', effect: { end: true } },
      ],
    },
  },
};

const TREES: Record<string, ConversationTree> = {
  'faction-0': RESONANCE_TREE,
  'faction-1': SOVEREIGNTY_TREE,
  'faction-2': ACCORD_TREE,
  'faction-3': CINDERVEIL_TREE,
};

export function getConversationTree(factionId: string): ConversationTree {
  return TREES[factionId] ?? GENERIC_TREE(factionId);
}

export function pickRootNode(tree: ConversationTree, disposition: number): string {
  for (const r of tree.roots) {
    if (r.minDisposition !== undefined && disposition < r.minDisposition) continue;
    if (r.maxDisposition !== undefined && disposition > r.maxDisposition) continue;
    return r.node;
  }
  return tree.roots[tree.roots.length - 1].node;
}

export function startConversationState(factionId: string, starId: string, disposition: number): ConversationState {
  const tree = getConversationTree(factionId);
  return {
    factionId,
    starId,
    nodeId: pickRootNode(tree, disposition),
    flags: new Set(),
  };
}

export function isChoiceVisible(c: ConversationChoice, state: ConversationState, disposition: number, credits: number): boolean {
  if (c.requiresFlag && !state.flags.has(c.requiresFlag)) return false;
  if (c.hideIfFlag && state.flags.has(c.hideIfFlag)) return false;
  if (c.minDisposition !== undefined && disposition < c.minDisposition) return false;
  if (c.maxDisposition !== undefined && disposition > c.maxDisposition) return false;
  if (c.costCredits !== undefined && credits < c.costCredits) return false;
  return true;
}
