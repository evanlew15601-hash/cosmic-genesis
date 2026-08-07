// Codex — the setting bible for the game.
//
// Everything below is original writing legally distinct from Star Control /
// Ur-Quan Masters. Names, factions, phenomena, and the Precursor analog
// ("The Forebears") do not derive from that IP.
//
// Entries are unlocked by play — first sighting of a faction, first shard
// recovered, signal triangulated, boss encountered, arc completed. The codex
// serves as the "why" behind the quest so the arc reads as part of a living
// universe instead of an abstract fetch quest.

export type CodexCategory = 'universe' | 'factions' | 'forebears' | 'phenomena' | 'arc';

export interface CodexEntry {
  id: string;
  category: CodexCategory;
  title: string;
  subtitle?: string;
  body: string[];
  // Entries unlocked at game start regardless of play.
  initial?: boolean;
}

export const CODEX_ENTRIES: CodexEntry[] = [
  // ---------- UNIVERSE ----------
  {
    id: 'coilspur_reach',
    category: 'universe',
    title: 'The Coilspur Reach',
    subtitle: 'Setting',
    initial: true,
    body: [
      'You fly the Coilspur Reach — a slow, sparsely-lit spur of an older galactic arm. The stars here are further apart than the maps of ancestral Earth would suggest is comfortable. Between them: hyperspace tides, silent chords, and the constant background hush that gives the region its name.',
      'The Reach is not empty. It was inhabited long before the current tenants arrived. What is left of the previous owners is scattered across the arm in the form of ruined orbital rings, buried shard-deposits, and the low tone that bleeds through hyperspace and will not stop.',
      'Four factions live here now, and none of them agree on what the Reach is for.',
    ],
  },
  {
    id: 'hyperspace_travel',
    category: 'universe',
    title: 'Hyperspace & Fuel',
    subtitle: 'How ships move',
    initial: true,
    body: [
      'Fusion drives push a ship through folded space by burning heavy isotopes — the substance every station in the Reach calls, generically, "fuel". One unit will move you roughly ten units of galactic scale.',
      'Range is finite. When the tanks run dry, a ship coasts on inertia until it hits something, is picked up by a passing trader, or joins the debris on the star maps of some later captain.',
      'The distress beacon is legal in every port. Not every port answers.',
    ],
  },
  {
    id: 'the_signal',
    category: 'universe',
    title: 'The Signal',
    subtitle: 'Background hum',
    initial: true,
    body: [
      'Every hyperspace-capable species in the Reach hears it. A single held tone, faintly modulated, threading through the folded-space carrier. It has been there for as long as the oldest surviving records mention.',
      'Most captains learn to ignore it, the way spacers learn to ignore the sound of their own life support. A minority cannot. Something in the tone — the way it phases when they cross certain regions — feels addressed to them personally.',
      'You are one of them.',
    ],
  },

  {
    id: 'resonants',
    category: 'universe',
    title: 'Resonants',
    subtitle: 'Those who cannot hear past it',
    initial: true,
    body: [
      'A small fraction of hyperspace-capable minds never habituate to the carrier tone. Ports call them resonants; insurers call them a rating class. The clinical literature is thin and mostly concerned with sleep.',
      'What resonants report is consistent across four species, which is the detail nobody likes: the tone does not merely persist for them, it responds. It phases on approach to certain volumes. It thins when they are afraid. Two independent archives record resonants correctly naming the bearing of the source centuries before anyone had the survey data to check.',
      'The Accord keeps a register of them. The Sovereignty keeps a shorter one, of the ones who turned out to be useful.',
    ],
  },

  // ---------- FACTIONS ----------
  {
    id: 'faction_resonance',
    category: 'factions',
    title: 'The Resonance Collective',
    subtitle: 'Harmony · Patience · Recursion',
    initial: true,
    body: [
      'A loose confederation of choralist enclaves that treat the background hum as a text to be answered rather than ignored. Their ships sing on approach — literally, transmitted through hull vibration in a register their pilots can feel.',
      'Diplomacy with the Collective is a matter of pitch. Approach in a register they can harmonize with and they will hear you out; approach dissonantly and they will still hear you out, but from behind a closed docking clamp.',
      'They believe the Signal is a question. They have not agreed on what it is asking.',
    ],
  },
  {
    id: 'faction_sovereignty',
    category: 'factions',
    title: 'Drift Sovereignty',
    subtitle: 'Expansion · Dominance · Clarity',
    initial: true,
    body: [
      'The Sovereignty is what happens when a shipping consortium wins three tariff wars in a row and forgets it was ever a shipping consortium. Their fleets are the largest in the Reach and their contracts the most enforceable.',
      'They think the Signal is a resource. They also think the Reach is a resource, the ruins are a resource, and — polite fiction aside — you are a resource. Prove yourself commercially useful and they will treat you accordingly.',
      'They dislike being surprised. Announce yourself before entering their space.',
    ],
  },
  {
    id: 'faction_accord',
    category: 'factions',
    title: 'The Pale Accord',
    subtitle: 'Balance · Memory · Stillness',
    initial: true,
    body: [
      'The Accord is old. Older than the current shape of the Sovereignty, older than the Collective\'s founding hymn, older than the working assumption that hyperspace is safe. They keep the Reach\'s most complete archive of the Forebears and share it with almost no one.',
      'Their stations are quiet in a specific, cultivated way — the acoustics designed so that even the ventilation reads as intentional. Nothing in an Accord port happens without a reason someone can name.',
      'They believe the Signal is a warning. They will not say against what.',
    ],
  },
  {
    id: 'faction_cinderveil',
    category: 'factions',
    title: 'Cinderveil Dominion',
    subtitle: 'Transformation · Hunger · Renewal',
    initial: true,
    body: [
      'The Cinderveil hold the stellar nurseries and mine the youngest, hottest deposits in the Reach. Their culture treats destruction as a species of authorship: nothing here was, until something else was burned to make room for it.',
      'Their captains fly refitted refinery hulks with visibly-radiating heat sinks. They will trade with you readily. They will also, without warning, decide that today is the day your cargo becomes their raw material.',
      'They think the Signal is a furnace, and they would like to find out what it burns.',
    ],
  },

  // ---------- FOREBEARS ----------
  {
    id: 'forebears',
    category: 'forebears',
    title: 'The Forebears',
    subtitle: 'The previous tenants',
    initial: true,
    body: [
      'The Coilspur Reach was, some tens of thousands of years ago, held by a single civilization whom the surviving Accord archives call the Forebears. They left no images of themselves. They left buildings.',
      'What can be inferred from the ruins is limited but consistent: they were unified enough to standardize orbital geometry across dozens of systems, patient enough to build structures whose function only becomes visible on centennial timescales, and, at some point, gone.',
      'Nobody has found an exodus route, and nobody has found remains either.',
    ],
  },
  {
    id: 'precursor_shards',
    category: 'forebears',
    title: 'Precursor Shards',
    subtitle: 'Recovered fragments',
    body: [
      'Shards surface, occasionally, in the deepest strata of xenocryst and darkmatter deposits. Physically they are unremarkable — a palm-sized wafer of something that is not exactly crystal and not exactly metal.',
      'Behaviorally they are less unremarkable. Held near a hyperspace drive, a shard hums in sympathy with the background Signal. Held near another shard, the hum sharpens. Held near a third, the pitch resolves into something you can almost name.',
      'The Accord will pay for one. They will pay considerably more not to know where you found it.',
    ],
  },
  {
    id: 'long_hush',
    category: 'forebears',
    title: 'The Long Hush',
    subtitle: 'What happened to them',
    body: [
      'The Accord\'s best reconstruction — pieced from ruin geometry, shard resonance patterns, and one damaged monument on a Cinderveil-held rim world — is this: the Forebears attempted to encode themselves into the resonance of hyperspace itself. To become the carrier tone rather than beings who rode it.',
      'Most scholars think it worked, which is the uncomfortable part. Something is on the far end of that tone, and it has been there a very long time.',
    ],
  },

  // ---------- PHENOMENA ----------
  {
    id: 'null_reefs',
    category: 'phenomena',
    title: 'Null Reefs',
    subtitle: 'Regions of dead hyperspace',
    initial: true,
    body: [
      'Volumes of space where the hyperspace carrier will not hold — drives fail, coasting ships stall, and the Signal drops to inaudibility. Reefs cluster around old Forebear installations, as though something there is absorbing the tone.',
      'Debris fields and derelicts accumulate at reef edges the way flotsam gathers at a shoreline. Cautious captains salvage there. Impatient captains join the inventory.',
    ],
  },
  {
    id: 'silent_chords',
    category: 'phenomena',
    title: 'Silent Chords',
    subtitle: 'Standing hyperspace harmonics',
    initial: true,
    body: [
      'Occasional stable interference patterns in the hyperspace carrier — you fly through one and, for a few seconds, the Signal thickens from a single held note into something with structure. The Collective build shrines around the persistent ones.',
      'The chord passes. The memory of it, most captains report, does not.',
    ],
  },
  {
    id: 'quasispace',
    category: 'phenomena',
    title: 'Apertures & the Quiet Side',
    subtitle: 'The second layer',
    initial: true,
    body: [
      'At roughly a dozen points in the Reach the hyperspace carrier fails to close properly. These apertures hold station near particular stars and cycle on a fixed period — open for a window, shut for longer — and any hull that crosses one while it is open drops through onto what spacers call the Quiet Side.',
      'Down there the tone is beneath the deck instead of behind the ears, distance stops behaving, and drives burn nothing at all. Surface again at any aperture whose host system you have already charted. Freight houses use the network constantly and price it as a trade secret.',
      'The Accord\'s position is that apertures are service hatches left in a structure nobody has finished identifying. The Sovereignty\'s position is that this is not a shipping concern.',
    ],
  },
  {
    id: 'the_tender',
    category: 'phenomena',
    title: 'The Tender',
    subtitle: 'Quiet Side resident',
    body: [
      'One person keeps a shop on the Quiet Side. No registry, no faction, no stated species, and a press for re-laying hull plating that predates every yard in the Reach. They condense heavy isotope directly out of the carrier floor and sell it cheaper than any port, which the Sovereignty has repeatedly and unsuccessfully tried to make illegal.',
      'They describe the Quiet Side as a maintenance gap — access left in the structure of folded space so that whoever built it could reach the works. They do not claim to know who left it open, and they are noticeably uninterested in guessing.',
      'They also mention, without pressing the point, that traffic through the apertures thins every season.',
    ],
  },
  {
    id: 'reach_war',
    category: 'universe',
    title: 'The Border Turns',
    subtitle: 'Why the map keeps changing',
    initial: true,
    body: [
      'The four powers of the Reach are not at war in any sense a court would recognise, and they have not stopped moving on each other for two centuries. A claim buoy goes up on an unheld system. A tariff office changes hands overnight. Occasionally a push gets held and both sides file it as a scheduled exercise.',
      'For a charter captain this is weather, not politics: the flag over a port determines your docking fees, who buys your cargo, and whether your manifest is legal on arrival. Systems you charted under one colour will not necessarily be that colour when you come back.',
      'Nobody in the Reach expects this to resolve. They expect it to continue, at the current rate, until something changes the subject.',
    ],
  },


  {
    id: 'keepers_instruction',
    category: 'forebears',
    title: 'The Keeper\'s Instruction',
    subtitle: 'Four words, three missing',
    body: [
      'Shard playback establishes that the Forebears, before transcribing themselves into the carrier, anticipated a specific failure: that whatever they became would no longer be able to consent to anything, including its own continuation.',
      'Their answer was to build a keeper and give it a single instruction — a lock deliberately designed so that the thing they became could not pick it from the inside.',
      'The instruction survives in shard two as four words. Three are lost to substrate decay. The one that decodes cleanly is "CARRY".',
    ],
  },

  // ---------- MAIN ARC ----------
  {
    id: 'arc_signal_source',
    category: 'arc',
    title: 'The Source',
    subtitle: 'Triangulated location',
    body: [
      'Survey enough of the Reach and the Signal\'s directional bias resolves. The tone is not diffuse — it comes from one star, deep enough into unclaimed space that no faction has bothered to formally deny holding it.',
      'The star itself is ordinary. What sits in orbit around it is not.',
    ],
  },
  {
    id: 'arc_warden',
    category: 'arc',
    title: 'The Warden',
    subtitle: 'The gate at the source',
    body: [
      'The construct in orbit around the source star does not identify itself, does not respond to hails, and does not permit approach by any vessel not carrying resonant material. This is why the shards matter.',
      'It has been described, by the two Accord captains who lived to describe it, as "patient, and armed, and not currently interested in explaining itself." It is generally assumed to be a caretaker — set to guard whatever is at the source until the Reach was, by some metric, ready.',
      'The metric is unclear. So is who set it.',
    ],
  },
  {
    id: 'arc_epilogue',
    category: 'arc',
    title: 'The Answer',
    subtitle: 'After the Warden',
    body: [
      'What held the source orbit was a listening array the size of a moon, built to receive and never once used for that purpose, because nothing ever called. The keeper in front of it was a lock its makers installed against themselves, and its instruction was four words long: CARRY IT OR LEAVE.',
      'The Forebears did not move into the carrier to rule anything or to ascend. They did it to wait somewhere they could not be overlooked, and once they were the tone they had no way of agreeing to stop. Someone from outside had to do it for them. The shards were the key, and three of them in one hold was the only proof of intent the keeper would accept.',
      'It has been released. The Reach is quieter than it has ever been in recorded history, which is, on balance, unsettling. The factions will spend a generation arguing about what it meant. You do not have to be there for that argument. There are still stars on the map you have not visited.',
    ],
  },
];

export const CODEX_CATEGORY_INFO: Record<CodexCategory, { label: string; order: number }> = {
  universe:  { label: 'THE REACH',     order: 0 },
  factions:  { label: 'FACTIONS',      order: 1 },
  forebears: { label: 'FOREBEARS',     order: 2 },
  phenomena: { label: 'PHENOMENA',     order: 3 },
  arc:       { label: 'THE SIGNAL',    order: 4 },
};

export function getInitialUnlockedCodexIds(): string[] {
  return CODEX_ENTRIES.filter(e => e.initial).map(e => e.id);
}

// Faction-id → codex entry ids. faction ids are 'faction-0'..'faction-3' in
// the order defined by galaxy.ts FACTION_NAMES.
export function codexIdForFactionId(factionId: string): string | null {
  switch (factionId) {
    case 'faction-0': return 'faction_resonance';
    case 'faction-1': return 'faction_sovereignty';
    case 'faction-2': return 'faction_accord';
    case 'faction-3': return 'faction_cinderveil';
    default: return null;
  }
}
