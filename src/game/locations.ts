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

export type LocationId = 'bed' | 'bathroom' | 'bus';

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
  mutations: Mutation[];
}

export const LOCATIONS: LocationDef[] = [
  { id: 'bed', name: 'Bed', blurb: 'Lying in bed, phone in hand. The classic.', goLabel: 'Go to bed', mutations: [] },
  { id: 'bathroom', name: 'Bathroom', blurb: 'Five more minutes on the toilet. Legs going numb.', goLabel: 'Lock the bathroom door', mutations: [] },
  { id: 'bus', name: 'Bus', blurb: 'Window seat on the night bus. Don’t miss your stop.', goLabel: 'Catch the night bus', mutations: [] },
];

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
