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
      speakerLine: 'Your registry is in good standing here. What do you need?',
      choices: [
        { text: 'Anything worth knowing lately?', effect: { goto: 'lore' } },
        { text: 'Something for the dock fund. (-50 CR)', costCredits: 50, effect: { credits: -50, disposition: 4, end: true } },
        { text: 'Nothing. Just checking in.', effect: { end: true } },
      ],
    },
    neutral: {
      id: 'neutral',
      speakerLine: 'We have no file on you. State your business and keep it short.',
      choices: [
        { text: 'Independent survey charter. I ask questions for a living.', effect: { disposition: 1, goto: 'lore' } },
        { text: 'Docking courtesy. (-100 CR)', costCredits: 100, effect: { credits: -100, disposition: 6, end: true } },
        { text: 'Nothing. I will get out of your way.', effect: { end: true } },
        { text: 'Move your ships or I go through them.', effect: { disposition: -15, hostile: true } },
      ],
    },
    wary: {
      id: 'wary',
      speakerLine: 'We have a file on you now, and it is not short. Talk fast.',
      choices: [
        { text: 'Let me settle what I owe. (-200 CR)', costCredits: 200, effect: { credits: -200, disposition: 12, end: true } },
        { text: 'I owe you nothing and you know it.', effect: { disposition: -5, hostile: true } },
        { text: 'I will undock and save us both the trouble.', effect: { end: true } },
      ],
    },
    lore: {
      id: 'lore',
      speakerLine: 'One thing. The carrier tone has a bias in it — a direction. Half the crews out here have noticed and nobody wants to be the first to file on it.',
      choices: [
        { text: 'Has anyone gone looking?', effect: { setFlag: 'shared_lore', disposition: 2, goto: 'lore2' } },
        { text: 'Useful. Thanks.', effect: { disposition: 1, end: true } },
      ],
    },
    lore2: {
      id: 'lore2',
      speakerLine: 'A few. Some came back. The ones who did stopped taking contracts in that direction and would not say why.',
      choices: [
        { text: 'Understood. Clear my berth.', effect: { end: true } },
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
      speakerLine: 'Choralist Vane, on the dock line. Your hull came in on pitch again, captain. That is not luck twice.',
      choices: [
        { text: 'Tell me what the enclave hears.', effect: { goto: 'r_lore' } },
        { text: 'A donation to the school. (-50 CR)', costCredits: 50, effect: { credits: -50, disposition: 5, end: true } },
        { text: 'Just passing. Keep singing.', effect: { end: true } },
      ],
    },
    r_neutral: {
      id: 'r_neutral',
      speakerLine: 'You came in loud and off-key, which we forgive in strangers exactly once. What do you want?',
      choices: [
        { text: 'I want to know what you hear in the tone.', effect: { disposition: 2, goto: 'r_lore' } },
        { text: 'Pay the enclave for the trouble. (-80 CR)', costCredits: 80, effect: { credits: -80, disposition: 7, end: true } },
        { text: 'I did not come here for hymns. Clear the lane.', effect: { disposition: -10, hostile: true } },
        { text: 'I will keep my engines down and go.', effect: { end: true } },
      ],
    },
    r_dissonant: {
      id: 'r_dissonant',
      speakerLine: 'You have cost us people. The school still answers hails, but nobody here is glad about it.',
      choices: [
        { text: 'Let me pay what I broke. (-180 CR)', costCredits: 180, effect: { credits: -180, disposition: 14, end: true } },
        { text: 'You sing at a noise. Do not lecture me.', effect: { disposition: -6, hostile: true } },
        { text: 'I will go. You have said enough.', effect: { end: true } },
      ],
    },
    r_lore: {
      id: 'r_lore',
      speakerLine: 'We do not think the tone is a message. We think somebody drew a breath and never let it out, and we have been born inside the pause. So we sing back, because a breath can be answered.',
      choices: [
        { text: 'Answered by whom? Where is it coming from?', effect: { setFlag: 'shared_lore', disposition: 3, goto: 'r_signal' } },
        { text: 'That is a metaphor, not a bearing. Goodbye.', effect: { end: true } },
      ],
    },
    r_signal: {
      id: 'r_signal',
      speakerLine: 'Out past the claim lines, and you already know that, because it phases when you cross a marker. You are a resonant. The tone has been keeping your file too.',
      choices: [
        { text: 'Then I will go and find out.', effect: { disposition: 2, end: true } },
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
      speakerLine: 'Factor Adjunct Merrow. Your claims record is clean and your invoices clear inside a week, captain, which puts you above most of our own tugs.',
      choices: [
        { text: 'What is the Sovereignty watching right now?', effect: { goto: 's_lore' } },
        { text: 'Something for the dockmaster. (-60 CR)', costCredits: 60, effect: { credits: -60, disposition: 3, end: true } },
        { text: 'Casting off. Send work my way.', effect: { end: true } },
      ],
    },
    s_neutral: {
      id: 's_neutral',
      speakerLine: 'New keel, no history, no collateral. I will hear one sentence before I decide whether you are cargo or a client.',
      choices: [
        { text: 'Survey charter. I buy, I sell, I ask questions.', effect: { disposition: 1, goto: 's_lore' } },
        { text: 'Buy the transit permit outright. (-120 CR)', costCredits: 120, effect: { credits: -120, disposition: 8, end: true } },
        { text: 'I am transiting either way.', effect: { end: true } },
        { text: 'Then find out which. Bring guns.', effect: { disposition: -12, hostile: true } },
      ],
    },
    s_enemy: {
      id: 's_enemy',
      speakerLine: 'There is a standing bounty on your hull and three crews have already drawn against it. Docking here was either nerve or arithmetic.',
      choices: [
        { text: 'Buy the bounty out. (-260 CR)', costCredits: 260, effect: { credits: -260, disposition: 16, end: true } },
        { text: 'Then collect it yourself.', effect: { disposition: -4, hostile: true } },
        { text: 'I will undock before the fourth crew arrives.', effect: { end: true } },
      ],
    },
    s_lore: {
      id: 's_lore',
      speakerLine: 'Nine of our tugs have entered the volume the tone points at. Nine departures logged, four returns. The other five were not wrecked — they left no telemetry and no salvage.',
      choices: [
        { text: 'Nothing at all? That is not how wrecks work.', effect: { setFlag: 'shared_lore', disposition: 2, goto: 's_signal' } },
        { text: 'Bad bookkeeping. Goodbye.', effect: { disposition: -1, end: true } },
      ],
    },
    s_signal: {
      id: 's_signal',
      speakerLine: 'Correct. So we list it as a hazard, price the premiums high, and wait for someone else to spend their own money finding out. That is the offer, plainly.',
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
      speakerLine: 'Keeper Ossian. Sit if you like. Nothing on this station is in a hurry, including me.',
      choices: [
        { text: 'Open a drawer of the archive for me.', effect: { goto: 'a_lore' } },
        { text: 'A contribution to the archive. (-40 CR)', costCredits: 40, effect: { credits: -40, disposition: 3, end: true } },
        { text: 'I will let you get back to it.', effect: { end: true } },
      ],
    },
    a_neutral: {
      id: 'a_neutral',
      speakerLine: 'We log every arrival and read the logs later, sometimes centuries later. Tell me what to write down about you.',
      choices: [
        { text: 'Put down curiosity and a survey charter.', effect: { disposition: 2, goto: 'a_lore' } },
        { text: 'Settle an old freight dispute. (-90 CR)', costCredits: 90, effect: { credits: -90, disposition: 7, end: true } },
        { text: 'Nothing worth the ink.', effect: { end: true } },
        { text: 'Write down that I do not like being catalogued.', effect: { disposition: -10, hostile: true } },
      ],
    },
    a_imbalanced: {
      id: 'a_imbalanced',
      speakerLine: 'Your entry in our ledger has debits in it. We are not vengeful people, but we are thorough ones. Do you intend to correct it?',
      choices: [
        { text: 'I will pay it down. (-220 CR)', costCredits: 220, effect: { credits: -220, disposition: 15, end: true } },
        { text: 'Your ledger is wrong.', effect: { disposition: -4, hostile: true } },
        { text: 'Leave it open. I will be back.', effect: { end: true } },
      ],
    },
    a_lore: {
      id: 'a_lore',
      speakerLine: 'The Forebears did not vanish. They moved themselves into the resonance of folded space on purpose — not copies of themselves, themselves. The note under your hull is what is left of them.',
      choices: [
        { text: 'Left of them, or made by them?', effect: { setFlag: 'shared_lore', disposition: 3, goto: 'a_signal' } },
        { text: 'That is a lot of certainty for nine centuries of guessing.', effect: { disposition: 1, end: true } },
      ],
    },
    a_signal: {
      id: 'a_signal',
      speakerLine: 'Left. And here is the detail we keep the archive shut over, after which you will let me get back to work: it is not a recording. It changes.',
      choices: [
        { text: 'Then somebody is still in there. Thank you.', effect: { end: true } },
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
      speakerLine: 'Furnace-Captain Ghast. You have unloaded good ore here three times running. Say what you need and it is probably yours.',
      choices: [
        { text: 'What do your instruments say about the tone?', effect: { goto: 'c_lore' } },
        { text: 'Buy the sinter crew a shift off. (-70 CR)', costCredits: 70, effect: { credits: -70, disposition: 4, end: true } },
        { text: 'Nothing today. Keep it hot.', effect: { end: true } },
      ],
    },
    c_neutral: {
      id: 'c_neutral',
      speakerLine: 'Unfamiliar hull, and we are short on feedstock this quarter. Convince me you are worth more docked than melted.',
      choices: [
        { text: 'I bring you ore you would have to dig for.', effect: { disposition: 2, goto: 'c_lore' } },
        { text: 'Pay the berth premium. (-110 CR)', costCredits: 110, effect: { credits: -110, disposition: 8, end: true } },
        { text: 'I am not interested in the pitch.', effect: { disposition: -3, end: true } },
        { text: 'Try melting it and see what happens.', effect: { disposition: -10, hostile: true } },
      ],
    },
    c_enemy: {
      id: 'c_enemy',
      speakerLine: 'You cost us a refinery hulk and eleven crew. Settle the invoice or we settle it out of your hull.',
      choices: [
        { text: 'Pay the damages. (-240 CR)', costCredits: 240, effect: { credits: -240, disposition: 15, end: true } },
        { text: 'Come and take it out of my hull, then.', effect: { disposition: -4, hostile: true } },
        { text: 'I will bring the credits next time.', effect: { end: true } },
      ],
    },
    c_lore: {
      id: 'c_lore',
      speakerLine: 'Forget philosophy, take thermodynamics. Set a Forebear shard beside a heat sink and the sink loses temperature. Not insulated. Drained. That energy goes somewhere with an address.',
      choices: [
        { text: 'So something is drawing on the other end.', effect: { setFlag: 'shared_lore', disposition: 3, goto: 'c_signal' } },
        { text: 'Interesting. Not my problem.', effect: { end: true } },
      ],
    },
    c_signal: {
      id: 'c_signal',
      speakerLine: 'Has been drawing since before anybody leased space out here. When you reach the source you will find something that looks like a sentry. Ask what it is a valve for instead.',
      choices: [
        { text: 'I will keep that in mind.', effect: { end: true } },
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
