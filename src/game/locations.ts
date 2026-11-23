/**
 * Locations: where you scroll this run (picked on New run, with the difficulty).
 *
 * For now every location is a skin (its own scene for the night intro / outro and the morning), with no
 * rule changes. The run is already wired for mutations, so giving a location rules later is just data:
 *
 *   - `balance(b)`: change any balance number for the whole run (e.g. +1 like per night, sleepiness ×1.2).
 *     Every rule reads the run's balance through `runBalance(save)`, so this reaches the feed, sleep,
 *     battery, shop prices, targets…
 *   - `hooks`: always-on effects, the same shape as an app / friend effect (seen / like dopamine, sleepMult,
 *     batteryMult, typeWeight, extra likes…) and event triggers (`on`, see events.ts).
 *
 * Mutations are listed on the New run screen (and their text can use the usual chips: [type:x] [see] …).
 */
import type { AppHooks } from './apps';
import { Balance, getBalance } from './balance';
import type { SaveData } from './types';

export type LocationId = 'bed' | 'bathroom' | 'bus' | 'couch' | 'office';

export interface Mutation {
  id: string;
  /** Shown on the New run screen, e.g. "+1 [icon:heart] per night, but sleepiness rises 20% faster" */
  description: string;
  /** Change the run's balance (must return a new object, never edit `b`) */
  balance?: (b: Balance) => Balance;
  /** Always-on effects for the whole run, like an app or friend */
  hooks?: AppHooks;
}

export interface LocationDef {
  id: LocationId;
  name: string;
  /** One line on the New run screen */
  blurb: string;
  /** The week screen's start-the-night button ("Go to bed" in the bed) */
  goLabel: string;
  /** End-of-night lines when you fall asleep / the phone dies HERE (going to sleep on purpose = you went home to bed: see WENT_TO_SLEEP_QUIPS) */
  quips: { asleep: string[]; battery: string[] };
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
      battery: ['Your phone died before you did. Charger was 2 m away.', '1%… 0%. Darkness. Just you and your thoughts now. Terrifying.', 'Battery: 0%. Regret: 100%.'],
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
      battery: ['Phone died on the toilet. Now it’s just you and the shampoo bottle’s ingredients.', '0%. No charger in the bathroom. Rookie mistake.', 'Dead phone, numb legs, no way out. Classic.'],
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
      battery: ['Phone died on the night bus. Good luck spotting your stop now.', '0%. Time to stare out of the window like it’s 1995.', 'No battery, no map, no idea where this bus is going.'],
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
      battery: ['Phone died on the couch. The charger is under the dog.', '0%. The cat watched it happen and did nothing.', 'Dead phone. The TV’s still on, though. Small mercies.'],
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
      battery: ['Phone died at the office. You could charge it… or just do some work. No.', '0%. The screensaver keeps bouncing. It never hits the corner.', 'Dead phone, empty office, motion-sensor lights going off. Cozy.'],
    },
    mutations: [],
  },
];

/** Going to sleep on purpose: wherever you were, you went home to bed (the outro shows the bed). */
export const WENT_TO_SLEEP_QUIPS = ['You put the phone down like an adult. Who even are you?', 'Charger in, lights off. Bold move.', 'You chose sleep. The feed will remember this.'];

export const LOCATION_MAP = Object.fromEntries(LOCATIONS.map((l) => [l.id, l])) as Record<LocationId, LocationDef>;
export const DEFAULT_LOCATION: LocationId = 'bed';
export const isLocationId = (x: unknown): x is LocationId => typeof x === 'string' && x in LOCATION_MAP;

/** The run's location (old saves: the bed). */
export const locationOf = (save: Pick<SaveData, 'location'>): LocationDef => LOCATION_MAP[isLocationId(save.location) ? save.location : DEFAULT_LOCATION];

/** Applies a list of mutations to a balance (pure). */
export const mutateBalance = (b: Balance, mutations: Mutation[]): Balance => mutations.reduce((acc, m) => (m.balance ? m.balance(acc) : acc), b);

const cache = new Map<string, Balance>();
/**
 * The balance for this run: difficulty preset + the location's mutations. Use this (not getBalance) for
 * anything that depends on the run, so location rules reach every system.
 */
export function runBalance(save: Pick<SaveData, 'difficulty' | 'location'>): Balance {
  const loc = locationOf(save);
  if (!loc.mutations.length) return getBalance(save.difficulty);
  const key = `${save.difficulty}:${loc.id}`;
  let b = cache.get(key);
  if (!b) cache.set(key, (b = mutateBalance(getBalance(save.difficulty), loc.mutations)));
  return b;
}

/** The location's always-on effects, labelled for breakdowns ("🚌 Bus: …"). */
export const locationHooks = (save: Pick<SaveData, 'location'>): AppHooks[] => {
  const loc = locationOf(save);
  return loc.mutations.filter((m) => m.hooks).map((m) => ({ ...m.hooks, label: m.hooks!.label ?? loc.name }));
};
