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
    speaker: 'Kira Voss — pilot, and the only crew you could afford',
    lines: [
      'The yard master signs off on your hull at 0400 local and does not shake your hand. Nobody at Coilspur Station has shaken a hand since the drydock strike, and nobody there believes an exploration charter is a serious line of work.',
      'You have a fusion drive, fifty units of heavy isotope, two hundred credits, a cargo hold that echoes, and a pilot who took the berth because the alternative was another winter breathing recycled dock air.',
      '"Whatever you think you\'re chasing out there," Voss says, strapping in, "the Reach has heard it too. That\'s the part that bothers me."',
    ],
    dismiss: 'TAKE THE HELM',
  }),
  beat({
    id: 'prologue_2',
    kind: 'chord',
    title: 'THE TONE',
    lines: [
      'The drive folds space and the sound arrives with it — one held note under everything, the way a room has a temperature.',
      'Every hyperspace-capable species in the Coilspur Reach hears this. Most learn to hear past it. A minority cannot, and the medical literature has a dull, careful name for them: resonants.',
      'The note phases as you cross the outer marker. Not louder. Closer. As though something enormous and very far away has adjusted its posture to face you.',
    ],
    dismiss: 'IGNORE IT (YOU WILL NOT)',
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
    'Enough systems logged, enough carrier samples stacked, and the tone stops being weather and becomes geometry. It is not ambient. It is not everywhere. It leans.',
    'The solution lands on one star out past the claim lines, in a volume none of the four powers has bothered to formally deny holding — which, in the Reach, is its own kind of statement.',
    'Voss reads the fix twice, then says the thing you were both avoiding: "If we can solve for it in a month with a survey array, the Accord solved for it centuries ago. So why is nobody there?"',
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
      '"You want our fragment, so here it is, and you will not like the shape of it. We do not think the tone is a message. We think it is a held breath. Someone drew it in and never let it out, and every generation of ours has been born inside that pause."',
      '"We sing back because a held breath can be answered. Our first hymn was an attempt at a reply, transposed for lungs that can only manage six seconds. Fourteen hundred years later we still have not finished the phrase."',
      '"If you reach the source, resonant, do not ask it to speak. Ask it to exhale."',
    ],
    codexUnlock: ['faction_resonance', 'silent_chords'],
  }),
  'faction-1': beat({
    id: 'echo_faction-1',
    kind: 'transmission',
    title: 'LINE ITEM',
    speaker: 'Factor Adjunct Merrow, Drift Sovereignty commercial liaison',
    lines: [
      '"Our fragment is a survey record, and I am declassifying it because a competent captain in unclaimed space is cheaper than a fleet. Sovereignty tugs have entered the source volume nine times. Nine departures logged. Four arrivals logged."',
      '"The five that did not come back were not destroyed — we would have wreck telemetry. They were subtracted. Cargo, hull, crew, and drive signature, gone from the record in the same instant, including the copies held here."',
      '"We list the source as a commercial hazard and price insurance accordingly. Understand me clearly: we are not warning you off. We are asking you to find out at your own expense."',
    ],
    codexUnlock: ['faction_sovereignty', 'null_reefs'],
  }),
  'faction-2': beat({
    id: 'echo_faction-2',
    kind: 'transmission',
    title: 'THE ARCHIVE OPENS ONE DRAWER',
    speaker: 'Keeper Ossian of the Pale Accord',
    lines: [
      '"The Forebears did not vanish, captain. That is a comfortable verb and we have spent nine centuries refusing it. They performed an operation on themselves, deliberately, in an order we can partially reconstruct from the geometry of what they left standing."',
      '"They encoded themselves into the resonance of folded space. Not stored — became. The tone under your hull is not their monument. It is their remainder, and it has been sustaining itself without maintenance for longer than your species has had a written language."',
      '"We keep the archive closed because of one detail, which I will now give you, and then I will ask you to leave. The remainder is not a recording. It updates."',
    ],
    codexUnlock: ['faction_accord', 'forebears', 'long_hush'],
  }),
  'faction-3': beat({
    id: 'echo_faction-3',
    kind: 'transmission',
    title: 'FUEL IS A KIND OF OPINION',
    speaker: 'Furnace-Captain Ghast, Cinderveil Dominion',
    lines: [
      '"Everyone gives you philosophy. I will give you thermodynamics. The tone does work. Put a shard near a heat sink and the sink runs cold — not insulated, cold, energy going somewhere with an address."',
      '"So there is a load on the other end of that line. Something is drawing, and has been drawing, since before the Reach had tenants. My people do not find that ominous. We find it employed."',
      '"You will meet the thing at the source and it will look like a guard. Ask yourself instead what it is a valve for."',
    ],
    codexUnlock: ['faction_cinderveil'],
  }),
};

const ECHOES_COMPLETE = beat({
  id: 'echoes_complete',
  kind: 'chord',
  title: 'THREE READINGS, ONE TONE',
  lines: [
    'A held breath. A subtraction. A remainder that updates. Three archives, three species, three incompatible confidences, and every one of them fits the data you have.',
    'What they agree on is smaller and worse than what they dispute: the Forebears are not absent from the Reach. They are distributed through it. You have been flying inside them.',
    'The tone thickens as you close the log. For a half-second it is not one note.',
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
