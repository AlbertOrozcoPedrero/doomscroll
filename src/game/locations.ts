/**
 * Locations: where you scroll this run (picked on New run, with the difficulty).
 *
 * For now every location is a skin (its own scene for the night intro / outro and the morning), with no
 * rule changes. The run is already wired for mutations, so giving a location rules later is just data:
 *
 *   - `balance(b)`: change any balance number for the whole run (e.g. +1 like per night, sleepiness ×1.2).
 *     Every rule reads the run's balance through `runBalance(save)`, so this reaches the feed, sleep,
 *     shop prices, targets…
 *   - `hooks`: always-on effects, the same shape as a boss's (seen / like dopamine, sleepMult,
 *     extra likes…) and event triggers (`on`, see events.ts).
 *
 * Mutations are listed on the New run screen (and their text can use the usual chips: [type:x] [see] …).
 */
import { abilityOf } from './abilities';
import type { Hooks } from './hooks';
import { Balance, getBalance } from './balance';
import type { SaveData } from './types';

export type LocationId = 'bed' | 'bathroom' | 'bus' | 'couch' | 'office';

export interface Mutation {
  id: string;
  /** Shown on the New run screen, e.g. "+1 [icon:heart] per night, but sleepiness rises 20% faster" */
  description: string;
  /** Change the run's balance (must return a new object, never edit `b`) */
  balance?: (b: Balance) => Balance;
  /** Always-on effects for the whole run */
  hooks?: Hooks;
}

export interface LocationDef {
  id: LocationId;
  name: string;
  /** One line on the New run screen */
  blurb: string;
  /** The week screen's start-the-night button ("Go to bed" in the bed) */
  goLabel: string;
  /** End-of-night lines when you fall asleep HERE */
  quips: { asleep: string[] };
  mutations: Mutation[];
}

export const LOCATIONS: LocationDef[] = [
  {
    id: 'bed',
    name: 'Bed',
    blurb: 'Lying in bed, phone in hand. The classic.',
    goLabel: 'Go to bed',
    quips: {
      asleep: ['You drifted off mid-scroll. The phone landed on your face. Worth it.', 'Out like a light. The algorithm will miss you.', 'Sleep won. For now.'],
    },
    mutations: [],
  },
  {
    id: 'bathroom',
    name: 'Bathroom',
    blurb: 'Five more minutes on the toilet. Legs going numb.',
    goLabel: 'Lock the bathroom door',
    quips: {
      asleep: ['You fell asleep on the toilet. Your legs may never come back.', 'Someone knocked. Twice. You were asleep on the toilet.', 'You woke up with the toilet seat printed on your thighs.'],
    },
    mutations: [],
  },
  {
    id: 'bus',
    name: 'Bus',
    blurb: 'Window seat on the night bus. Don’t miss your stop.',
    goLabel: 'Catch the night bus',
    quips: {
      asleep: ['You fell asleep on the bus. We hope your phone doesn’t get stolen.', 'Missed your stop. And the next five.', 'You woke up at the depot. The driver is not amused.'],
    },
    mutations: [],
  },
  {
    id: 'couch',
    name: 'Couch',
    blurb: 'Under a blanket with the dog and the cat. A nature show plays to nobody on the TV.',
    goLabel: 'Claim the couch',
    quips: {
      asleep: ['You fell asleep on the couch. The dog took the blanket. The cat took your spot.', 'Out cold on the sofa. The TV is still asking if you’re watching.', 'You woke up with a cat on your chest and a dog on your feet. Can’t move. Won’t move.'],
    },
    mutations: [],
  },
  {
    id: 'office',
    name: 'Office',
    blurb: 'Working late (scrolling). Everyone else went home hours ago.',
    goLabel: 'Stay late at the office',
    quips: {
      asleep: ['You fell asleep at your desk. The cleaner put a blanket on you.', 'Asleep on the keyboard: 4,000 pages of “jjjjjjj” in the report.', 'Face down on the desk. Security has you on camera. Twice.'],
    },
    mutations: [],
  },
];

/** Going to sleep on purpose: wherever you were, you went home to bed (the outro shows the bed). */

export const LOCATION_MAP = Object.fromEntries(LOCATIONS.map((l) => [l.id, l])) as Record<LocationId, LocationDef>;
export const DEFAULT_LOCATION: LocationId = 'bed';
export const isLocationId = (x: unknown): x is LocationId => typeof x === 'string' && x in LOCATION_MAP;

/** The run's location (old saves: the bed). */
export const locationOf = (save: Pick<SaveData, 'location'>): LocationDef => LOCATION_MAP[isLocationId(save.location) ? save.location : DEFAULT_LOCATION];

/** Applies a list of mutations to a balance (pure). */
export const mutateBalance = (b: Balance, mutations: Mutation[]): Balance => mutations.reduce((acc, m) => (m.balance ? m.balance(acc) : acc), b);

const cache = new Map<string, Balance>();
/**
 * The balance for this run: difficulty preset + the location's mutations + what your character can do (abilities.ts). Use this (not getBalance) for
 * anything that depends on the run, so location rules reach every system.
 */
export function runBalance(save: Pick<SaveData, 'difficulty' | 'location' | 'character' | 'extraSlots'>): Balance {
  const loc = locationOf(save);
  const ability = abilityOf(save.character)?.balance;
  const more = save.extraSlots ?? 0;
  if (!loc.mutations.length && !ability && !more) return getBalance(save.difficulty);
  const key = `${save.difficulty}:${loc.id}:${ability ? save.character : ''}:${more}`;
  let b = cache.get(key);
  if (!b) {
    b = mutateBalance(getBalance(save.difficulty), loc.mutations);
    if (ability) b = ability(b);
    // (friend slots bought with skips: slot.friend)
    if (more) b = { ...b, friends: { ...b.friends, slots: b.friends.slots + more }, sleep: { ...b.sleep, skips: b.sleep.skips - more * b.objects.slotSkips } };
    cache.set(key, b);
  }
  return b;
}

/** The location's always-on effects, labelled for breakdowns ("🚌 Bus: …"). */
export const locationHooks = (save: Pick<SaveData, 'location'>): Hooks[] => {
  const loc = locationOf(save);
  return loc.mutations.filter((m) => m.hooks).map((m) => ({ ...m.hooks, label: m.hooks!.label ?? loc.name }));
};
