/**
 * The guided run (docs/guided-run.md): a small practice run that shows everything in How to play in a few actions. Two
 * targets, the round's second and its boss, with a shop between them. Its feed is a normal one (12 posts of each
 * category, 8 bad ones) dealt in the order the lesson needs; the rest is the real engine and
 * the real numbers, except its targets.
 *
 * It's a save of its own: it never touches the player's run, stats or stars. Its steps and messages: src/state/guide.ts.
 */
import { BOSSES } from './bosses';
import { badOf, BadKind, deckOrder, startingDeck } from './deck';
import { newSave } from './economy';
import { pinDeckArt } from './postArt';
import { nightSeed } from './rng';
import type { DeckCard, SaveData, TypeId } from './types';

/** Its Algorithm pack has the Penta's level, and the two orders below fit in one feed. Another seed breaks them: guidedRun.test.ts */
export const GUIDED_SEED = 21;
/** The second target of the round: a shop after it, then the boss */
export const GUIDED_DAY = 2;
export const GUIDED_CLOUT = 5;
/** What the shop suggests: together they make the boss's Penta */
export const GUIDED_FRIEND = 'pets.seen.4';
export const GUIDED_OBJECT = 'make.pets';
/** What to take from its pack: the Penta's level */
export const GUIDED_LEVEL = 'level.penta';

/** Its own targets, low enough for one hit each: a Triple-Double's 225, and the boss's Penta (900) */
export const GUIDED_TARGETS = [100, 120, 500];

type Want = TypeId | BadKind;
/** The first posts of each target, in order */
export const GUIDED_POSTS: Record<number, Want[]> = {
  [GUIDED_DAY]: ['pets', 'travel', 'pets', 'food', 'ex', 'pets', 'pets', 'food', 'travel', 'fitness', 'pets', 'food'],
  [GUIDED_DAY + 1]: ['pets', 'pets', 'travel', 'food', 'fitness', 'travel', 'food', 'pets'],
};

const is = (c: DeckCard, w: Want) => c.type === w || badOf(c) === w;

/** The starting feed, its posts placed so both targets deal GUIDED_POSTS (null: this seed can't) */
export function guidedDeck(seed: number): DeckCard[] | null {
  const pool = startingDeck(seed);
  const n = pool.length;
  // (the shuffle only looks at how many there are, and never starts with an ad: these don't)
  const blank = pool.map((c): DeckCard => ({ ...c, type: 'pets' }));
  const want: (Want | undefined)[] = Array.from({ length: n });
  for (const [day, posts] of Object.entries(GUIDED_POSTS)) {
    const order = deckOrder(blank, nightSeed(seed, Number(day)), 0);
    for (const [slot, w] of posts.entries()) {
      if (want[order[slot]] && want[order[slot]] !== w) return null;
      want[order[slot]] = w;
    }
  }
  const placed = want.map((w) => {
    const at = w ? pool.findIndex((c) => is(c, w)) : -1;
    return at < 0 ? undefined : pool.splice(at, 1)[0];
  });
  return placed.map((c) => c ?? pool.shift()!);
}

/** Its boss, whatever the seed's own is: the lesson is about it (guide.ts) */
export const GUIDED_BOSS = 'loweffort';
const others = BOSSES.filter((b) => b.tier === 'minor' && b.id !== GUIDED_BOSS).map((b) => b.id);

/** The guided run as it starts. No character: Freya on screen, with nobody's ability */
export function guidedSave(): SaveData {
  const s = newSave(GUIDED_SEED);
  return { ...s, day: GUIDED_DAY, clout: GUIDED_CLOUT, targets: GUIDED_TARGETS, blocked: { bosses: others, round: 0 }, firstNightDone: true, deck: pinDeckArt(guidedDeck(GUIDED_SEED)!, GUIDED_SEED) };
}

/** Its shop: one friend, one object and an Algorithm pack, all three within what it has by then */
export function guidedShop(save: SaveData): SaveData {
  const id = (kind: string, slot: number) => `${kind}${save.day}-0-${slot}`;
  return {
    ...save,
    shop: {
      day: save.day,
      friends: [{ id: id('fr', 0), friend: GUIDED_FRIEND, sold: false }],
      objects: [{ id: id('ob', 1), object: GUIDED_OBJECT, sold: false }],
      objectPacks: [{ id: id('op', 0), size: '1of3', kind: 'hands', sold: false }, { id: id('op', 1), size: '1of3', kind: 'friends', sold: false }],
      friendSets: 0,
    },
  };
}
