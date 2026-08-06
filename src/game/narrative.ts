// Narrative beats — the story delivery layer for "The Resonant Signal".
//
// Original writing, legally distinct from Star Control / Ur-Quan Masters.
//
// The point of this file is *portrayal*. Before, story progress arrived as one
// grey line in the ship log. Now every milestone queues a NarrativeBeat which
// the TransmissionOverlay performs: letterboxed, typed out character by
// character, over an animated carrier-tone waveform. Different kinds of beat
// are performed differently:
//
//   'transmission' — someone is talking to you across hyperspace.
//   'memory'       — a Forebear recording bleeding out of a shard. Text arrives
//                    glyph-corrupted and resolves as it is decoded.
//   'chord'        — the Signal itself, unattributed, no speaker, no source.
//   'dispatch'     — cold operational text: your own instruments, your own crew.
//
// Beats are queued by id in GameState.narrativeQueue and consumed one at a
// time, so several milestones firing in the same tick still read in order.

export type BeatKind = 'transmission' | 'memory' | 'chord' | 'dispatch';

export interface NarrativeBeat {
  id: string;
  kind: BeatKind;
  /** Small monospace label above the title, e.g. "INBOUND TRANSMISSION". */
  label: string;
  title: string;
  /** Attribution line under the title. Omitted for unattributed chords. */
  speaker?: string;
  lines: string[];
  /** Closing button text. Defaults per kind. */
  dismiss?: string;
  /** Codex entries revealed by hearing this beat out. */
  codexUnlock?: string[];
}

const LABELS: Record<BeatKind, string> = {
  transmission: 'INBOUND TRANSMISSION',
  memory: 'RESONANCE PLAYBACK',
  chord: 'CARRIER ANOMALY',
  dispatch: 'BRIDGE DISPATCH',
};

function beat(b: Omit<NarrativeBeat, 'label'> & { label?: string }): NarrativeBeat {
  return { ...b, label: b.label ?? LABELS[b.kind] };
}

// ---------------------------------------------------------------------------
// Act 0 — departure
// ---------------------------------------------------------------------------

const PROLOGUE: NarrativeBeat[] = [
  beat({
    id: 'prologue_1',
    kind: 'dispatch',
    title: 'CASTOFF',
    speaker: 'Kira Voss — pilot, and the whole crew',
    lines: [
      'The yard master signs off your hull release at 0400 and goes back to his coffee. Coilspur Station stopped pretending exploration charters were real work sometime around the drydock strike.',
      'Inventory: one fusion drive with a rebuilt injector, fifty units of heavy isotope, two hundred credits, an empty cargo hold, and Kira Voss, who took the berth because the alternative was another winter breathing dock air.',
      '"Half the Reach is already listening to that noise," Voss says, pulling her straps tight. "That\'s the part I don\'t like. Not the noise. The company."',
    ],
    dismiss: 'TAKE THE HELM',
  }),
  beat({
    id: 'prologue_2',
    kind: 'chord',
    title: 'THE TONE',
    lines: [
      'The drive folds space and the sound comes through with it — one low note under everything, steady as a fan running in the next room.',
      'Anyone who flies hyperspace hears it. Most stop noticing by their second season. A few never do. The clinics call them resonants and write them sedatives.',
      'Crossing the outer marker, the note shifts. Not louder. It just sounds like it\'s coming from somewhere now.',
    ],
    dismiss: 'LOG IT',
    codexUnlock: ['the_signal', 'resonants'],
  }),
];

// ---------------------------------------------------------------------------
// Act I — triangulation
// ---------------------------------------------------------------------------

const TRIANGULATED = beat({
  id: 'signal_triangulated',
  kind: 'dispatch',
  title: 'DIRECTIONAL BIAS RESOLVED',
  speaker: 'Navigation array — cumulative survey solution',
  lines: [
    'Enough systems logged that the array can finally do arithmetic with the noise. The carrier isn\'t uniform. It has a direction, and the error bars are tight enough to argue with.',
    'The fix lands on one star past the claim lines, in a volume none of the four powers has bothered to claim. Out here that usually means somebody already tried.',
    'Voss runs the solution twice. "A survey rig did that in a month. The Accord has had centuries and better instruments. So where is everybody?"',
  ],
  codexUnlock: ['arc_signal_source'],
});

// ---------------------------------------------------------------------------
// Act II — echoes. One per faction, each a genuinely different reading of the
// same phenomenon, so three echoes assemble into a contradiction rather than
// a briefing.
// ---------------------------------------------------------------------------

const ECHOES: Record<string, NarrativeBeat> = {
  'faction-0': beat({
    id: 'echo_faction-0',
    kind: 'transmission',
    title: 'THE ANSWERING SCHOOL',
    speaker: 'Choralist Vane of the Resonance Collective',
    lines: [
      '"You want our fragment. Fine. You won\'t like it. We don\'t read the tone as a message. We read it as somebody holding their breath — drawn in a very long time ago and never let out."',
      '"So we sing back, because breath can be answered. The first hymn was a reply written for lungs that manage six seconds at a stretch. Fourteen centuries later we are still inside the first phrase."',
      '"If you get to the source, don\'t ask it to speak. Ask it to breathe out."',
    ],
    codexUnlock: ['faction_resonance', 'silent_chords'],
  }),
  'faction-1': beat({
    id: 'echo_faction-1',
    kind: 'transmission',
    title: 'LINE ITEM',
    speaker: 'Factor Adjunct Merrow, Drift Sovereignty commercial liaison',
    lines: [
      '"Our fragment is a survey log, and I\'m releasing it because one funded captain is cheaper than a squadron. Sovereignty tugs have gone into that volume nine times. Nine departures on the books. Four returns."',
      '"The other five weren\'t wrecked. Wrecks leave telemetry and salvage claims. These left nothing — hull, crew, drive signature, and the duplicate records we keep in three separate vaults."',
      '"We list the source as a hazard and price the premiums to match. I\'m not warning you off. I\'m asking you to go look on your own budget."',
    ],
    codexUnlock: ['faction_sovereignty', 'null_reefs'],
  }),
  'faction-2': beat({
    id: 'echo_faction-2',
    kind: 'transmission',
    title: 'THE ARCHIVE OPENS ONE DRAWER',
    speaker: 'Keeper Ossian of the Pale Accord',
    lines: [
      '"The Forebears didn\'t vanish, captain. Vanish is a word for things nobody was watching. We were watching. They did something to themselves on purpose, in stages, and we can reconstruct most of the order from what they left running."',
      '"They put themselves into the resonance of folded space. Not copies. Themselves. The note under your hull isn\'t their monument, it\'s what\'s left of them, and it has held its tuning for nine centuries with nobody maintaining it."',
      '"We keep the archive shut over one detail. I\'ll give you that detail, and then you\'ll go. What\'s left of them isn\'t a recording. It changes."',
    ],
    codexUnlock: ['faction_accord', 'forebears', 'long_hush'],
  }),
  'faction-3': beat({
    id: 'echo_faction-3',
    kind: 'transmission',
    title: 'FUEL IS A KIND OF OPINION',
    speaker: 'Furnace-Captain Ghast, Cinderveil Dominion',
    lines: [
      '"Everyone else hands you philosophy. Take some engineering instead. The tone does work. Park a shard next to a heat sink and the sink loses temperature. Not insulated. Drained. That energy goes somewhere, and somewhere has an address."',
      '"So there\'s a load on the far end of the line, and it has been pulling since before anybody leased space in the Reach. My crews don\'t find that frightening. They find it hiring."',
      '"You\'ll meet something at the source that looks like a sentry. Ask what it\'s a valve for instead."',
    ],
    codexUnlock: ['faction_cinderveil'],
  }),
};

const ECHOES_COMPLETE = beat({
  id: 'echoes_complete',
  kind: 'chord',
  title: 'THREE ARCHIVES, ONE NOTE',
  lines: [
    'A held breath. Five ships gone out of the ledger. Something left over that keeps changing. Three species, three archives, three answers that can\'t all be right, and nothing in your data that rules any of them out.',
    'The part they agree on is the part worth worrying about. None of them think the Forebears left the Reach. They think the Forebears are spread through it. You\'ve been flying inside them since Coilspur.',
    'You close the log. For about half a second the tone sounds like more than one note, and then it doesn\'t.',
  ],
  codexUnlock: ['long_hush'],
});

// ---------------------------------------------------------------------------
// Act III — shard memories. Delivered as 'memory' beats: the overlay decodes
// them out of glyph noise, so recovering a shard *feels* like recovering a
// recording rather than incrementing a counter.
// ---------------------------------------------------------------------------

const SHARD_MEMORIES: NarrativeBeat[] = [
  beat({
    id: 'memory_1',
    kind: 'memory',
    title: 'FIRST PLAYBACK — THE VOTE',
    speaker: 'Shard 1 of 3 · fidelity 31%',
    lines: [
      'Something like a hall, though the recording has no walls in it. A count is being taken. Not of hands — of consents, each one arriving whole and unhurried, the way a decision might feel to a species that had already outlived its own urgency.',
      'The proposal, as far as it resolves: our substrate is failing and we decline to be repaired. Move us into the carrier. Not our records. Us.',
      'The count is not unanimous. The recording preserves the dissent with the same care it preserves the tally, which tells you something about them. It does not preserve what happened to the dissenters, which tells you something else.',
    ],
    codexUnlock: ['precursor_shards', 'forebears'],
  }),
  beat({
    id: 'memory_2',
    kind: 'memory',
    title: 'SECOND PLAYBACK — THE INSTRUMENT',
    speaker: 'Shard 2 of 3 · fidelity 58%',
    lines: [
      'Construction, seen from inside the thing being constructed. Orbital rings across dozens of systems, tuned against one another to a tolerance that assumes nobody will ever need to service them.',
      'A voice — the recording insists on calling it a hand — explains the safeguard to someone who is frightened. Once we are the tone, we cannot consent to anything. So we will build a keeper, and we will give it one instruction, and the instruction will be a lock we cannot pick from the inside.',
      'The instruction is here in the shard. It is four words long. Three of them are missing.',
    ],
    codexUnlock: ['arc_warden', 'keepers_instruction'],
  }),
  beat({
    id: 'memory_3',
    kind: 'memory',
    title: 'THIRD PLAYBACK — THE LAST ROOM',
    speaker: 'Shard 3 of 3 · fidelity 94%',
    lines: [
      'The clearest of the three, and the worst. A small population — the ones who stayed behind to close the door — waiting out the transition in a chamber that is audibly emptying of them.',
      'They are not afraid. They are bored, and then they are lonely, and then they are neither, and the recording keeps running for what the shard insists was nine hundred more years.',
      'At the end, one of them speaks in a register your ear reads as apology. "It worked. That is the difficulty. We are still here, and we cannot stop being here, and we can no longer remember why we wanted to be."',
      'Then, unmistakably, addressed outward — to the shard, to the carrier, to whoever eventually holds three of these at once: "If you are counting, you are the first one to reach three. Please come and finish it."',
    ],
    codexUnlock: ['long_hush', 'arc_signal_source'],
  }),
];

const SHARDS_COMPLETE = beat({
  id: 'shards_complete',
  kind: 'chord',
  title: 'THE CHORD RESOLVES',
  lines: [
    'Three shards in one hold. They orbit each other in the crate, slowly, and the tone in your teeth stops being a note and becomes an interval — the specific unbearable one that a room resolves for you whether or not you asked.',
    'It is not a beacon. It is not a warning. It has the shape, you finally admit, of a request.',
    'The bearing is unchanged. The distance is not.',
  ],
});

const CONFRONT_READY = beat({
  id: 'confront_ready',
  kind: 'dispatch',
  title: 'CLEARED TO APPROACH',
  speaker: 'Kira Voss, off the record',
  lines: [
    '"Echoes, shards, bearing. That is everything three civilizations know and one dead one left lying around, and it all points at the same star."',
    '"For the log: I think the thing in that orbit is not guarding the source from us. I think it is guarding us from being what the source needs."',
    '"Off the log: I have wanted to know what the tone was since I was nine. Set the course."',
  ],
});

const WARDEN_APPROACH = beat({
  id: 'warden_approach',
  kind: 'transmission',
  title: 'THE KEEPER SPEAKS ONCE',
  speaker: 'Unidentified construct — source orbit',
  lines: [
    'It does not hail. It answers, which is worse, because you had not asked anything yet.',
    'The transmission is four words wide and arrives in every language aboard your ship simultaneously, including two nobody on the bridge can read.',
    '"CARRY IT OR LEAVE."',
    'Then it powers its weapons, patiently, the way a lock turns.',
  ],
  dismiss: 'CARRY IT',
  codexUnlock: ['arc_warden'],
});

// ---------------------------------------------------------------------------
// Interludes — beats that fire off the *world*, not the quest ladder. The arc
// has four milestones; a voyage has hundreds of small events. These hook the
// events the sim already tracks (first alien contact, halfway to a fix, a null
// reef under the hull, running dry) so the story keeps speaking between
// milestones instead of going silent for an hour of mining.
// ---------------------------------------------------------------------------

const INTERLUDES: Record<string, NarrativeBeat> = {
  first_contact: beat({
    id: 'interlude_first_contact',
    kind: 'dispatch',
    title: 'FIRST OCCUPIED ORBIT',
    speaker: 'Kira Voss — approach watch',
    lines: [
      'Traffic control, of a sort. Beacons that were not placed by anyone you can invoice, running a handshake protocol older than your charter.',
      '"They logged us before we logged them," Voss says. "Which means they were already listening. Everyone out here is already listening — that is the whole economy of the Reach."',
      'Hail them. Ask about the tone. Nobody in four species has ever once said they cannot hear it.',
    ],
    codexUnlock: ['coilspur_reach', 'hyperspace_travel'],
  }),
  halfway: beat({
    id: 'interlude_halfway',
    kind: 'chord',
    title: 'THE NOTE LEANS',
    lines: [
      'Half the survey volume logged, and the array starts refusing to call the carrier ambient. There is a bias in it — small, consistent, in a direction.',
      'You notice something worse than the bias: you stopped hearing the tone three days ago, the way you stop hearing your own drive. It did not stop. You accommodated.',
      'Voss, without being asked, turns the bridge audio down two decibels. Neither of you mentions it again.',
    ],
    codexUnlock: ['resonants', 'the_signal'],
  }),
  reef: beat({
    id: 'interlude_reef',
    kind: 'chord',
    title: 'A HOLE IN THE CARRIER',
    lines: [
      'The tone thins out here, and thinning is not something a tone is supposed to do. Instruments report the volume as quiet. Your teeth report it as missing.',
      'Sovereignty charts mark these as null reefs and price hull loss into the freight rate. Accord charts mark them and say nothing. Resonance Collective charts do not mark them at all, which their choralists insist is not an omission.',
      'Whatever the carrier is, something here has been taking bites out of it. The debris in the volume is older than the reef.',
    ],
    codexUnlock: ['null_reefs', 'silent_chords'],
  }),
  adrift: beat({
    id: 'interlude_adrift',
    kind: 'dispatch',
    title: 'DEAD DRIVE',
    speaker: 'Kira Voss — reserve isotope at zero',
    lines: [
      '"Well," Voss says, in the tone of someone filing a grievance with physics, "now we find out how patient you are."',
      'With the drive cold, the tone is the loudest thing aboard. No fold field to mask it, no thrust noise to hide inside. It fills the hull the way water fills a boot.',
      'Nine hundred years, the third shard said. They were bored, then lonely, then neither. You have been drifting for eleven minutes and you already understand the order.',
      'The distress beacon is on the console. [B]. Someone in the Reach will answer, and they will want paying.',
    ],
    codexUnlock: ['long_hush'],
  }),
};

// ---------------------------------------------------------------------------

const ALL: NarrativeBeat[] = [
  ...PROLOGUE,
  TRIANGULATED,
  ...Object.values(ECHOES),
  ECHOES_COMPLETE,
  ...SHARD_MEMORIES,
  SHARDS_COMPLETE,
  CONFRONT_READY,
  WARDEN_APPROACH,
  ...Object.values(INTERLUDES),
];


export const NARRATIVE_BEATS: Record<string, NarrativeBeat> = Object.fromEntries(
  ALL.map(b => [b.id, b]),
);

export function getBeat(id: string): NarrativeBeat | null {
  return NARRATIVE_BEATS[id] ?? null;
}

/** Beat ids queued when a new voyage starts. */
export function openingBeatIds(): string[] {
  return PROLOGUE.map(b => b.id);
}

/** The transmission for a faction sharing its lore, if any. */
export function echoBeatId(factionId: string): string | null {
  return ECHOES[factionId]?.id ?? null;
}

/** The playback for the nth recovered shard (1-indexed). */
export function shardBeatId(shardNumber: number): string | null {
  return SHARD_MEMORIES[shardNumber - 1]?.id ?? null;
}

export const BEAT_IDS = {
  triangulated: TRIANGULATED.id,
  echoesComplete: ECHOES_COMPLETE.id,
  shardsComplete: SHARDS_COMPLETE.id,
  confrontReady: CONFRONT_READY.id,
  wardenApproach: WARDEN_APPROACH.id,
  firstContact: INTERLUDES.first_contact.id,
  halfway: INTERLUDES.halfway.id,
  reef: INTERLUDES.reef.id,
  adrift: INTERLUDES.adrift.id,
} as const;


/** Glyph pool used by the overlay to garble undecoded memory text. */
export const NOISE_GLYPHS = '▖▘▝▗▚▞░▒▓·:∷⟊⟟⌁∴≡⋮⋯';
