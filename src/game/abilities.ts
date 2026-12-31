/**
 * What each pair of characters can do (Balatro's decks): the girl and the boy of a pair share it. Picked with the
 * character on New run, it lasts the whole run.
 *
 *   balance  changes the run's numbers (runBalance.ts: every system reads them there)
 *   start    changes the save a run starts with (economy.ts startAs)
 *
 * A run without a character (an old save, the lab's plain runs) has none.
 */
import { Balance } from './balance';
import { CHARACTER_MAP, isPlayable } from './characters';
import { randomLayer, SUITS } from './deck';
import { FRIENDS } from './friends';
import type { GiftGirl } from './girls';
import { HAND_IDS } from './hands';
import { ABILITY_NAMES } from './names';
import { LOOSE_OBJECTS, objectOdds, OBJECTS } from './objects';
import { pick, Rng, weightedPick } from './rng';
import type { DeckCard, SaveData } from './types';
import { tr } from '../i18n';

/** Its name, by the pair's girl: names.ts ABILITY_NAMES */
export interface Ability {
  /** what the player reads, in token text: the character says it (I, my) */
  text: string;
  balance?: (b: Balance) => Balance;
  start?: (save: SaveData, b: Balance, rng: Rng) => SaveData;
}

/** `n` different good posts of the deck, changed */
function some(deck: DeckCard[], n: number, rng: Rng, change: (c: DeckCard) => DeckCard): DeckCard[] {
  const pool = deck.filter((c) => c.type !== 'ads').map((c) => c.id);
  const ids = new Set(Array.from({ length: Math.min(n, pool.length) }, () => pool.splice(Math.floor(rng() * pool.length), 1)[0]));
  return deck.map((c) => (ids.has(c.id) ? change(c) : c));
}

const LULU_LAYERS = 3;
const AMA_LAYERS = 3;

/** What Nia & Niko's costs: every target, times this (their text says double) */
export const NIA_TARGETS = 2;
/** What each post Kaede & Kenji skip tonight gives every hand after it */
export const KAEDE_SKIP = 2;

/** By the pair's girl */
export const ABILITIES: Record<GiftGirl, Ability> = {
  // ——— fitness ———
  freya: {
    text: tr('I have 5 more [like:Likes] on every target'),
    balance: (b) => ({ ...b, start: { ...b.start, hands: b.start.hands + 1 } }),
  },
  kaede: { text: tr`When I [skip:Skip] a good post, all my hits give +${KAEDE_SKIP} Dopamine more until the target ends`, balance: (b) => ({ ...b, hand: { ...b.hand, perSkipped: KAEDE_SKIP } }) },
  rin: { text: tr('I start with no bad posts in my feed'), balance: (b) => ({ ...b, deck: { ...b.deck, ads: 0 } }) },
  nia: {
    text: tr('On every hit, my Dopamine and Rush are evened out before they multiply, but my targets are double'),
    balance: (b) => ({ ...b, hand: { ...b.hand, even: true }, target: { ...b.target, mult: b.target.mult * NIA_TARGETS } }),
  },
  // ——— pets ———
  hana: {
    text: tr('My Plain hit, Double-Double and Triple start at level 2, and every shop has an Algorithm offer, but I can hold 1 fewer object'),
    balance: (b) => ({ ...b, objects: { ...b.objects, slots: b.objects.slots - 1, packs: { ...b.objects.packs, always: 'hands' } } }),
    // (the three lowest)
    start: (s) => ({ ...s, handLevels: Object.fromEntries(HAND_IDS.slice(0, 3).map((id) => [id, 1])) }),
  },
  yara: {
    text: tr('I start with 2 random objects, and I can hold 1 more object'),
    balance: (b) => ({ ...b, objects: { ...b.objects, slots: b.objects.slots + 1 } }),
    start: (s, b, rng) => ({ ...s, objects: [0, 1].map(() => weightedPick(rng, LOOSE_OBJECTS, LOOSE_OBJECTS.map((o) => objectOdds(o, b))).id) }),
  },
  pip: { text: tr('I [foresee:Foresee] 3 more posts, and I have 1 more [save:Save] on every target'), balance: (b) => ({ ...b, start: { ...b.start, foresee: b.start.foresee + 3, saves: b.start.saves + 1 } }) },
  sol: {
    text: tr('I start with a random Uncommon friend, and I can follow 1 more friend, but I have 3 fewer [skip:Skips] on every target'),
    balance: (b) => ({ ...b, friends: { ...b.friends, slots: b.friends.slots + 1 }, sleep: { ...b.sleep, skips: b.sleep.skips - 3 } }),
    start: (s, _b, rng) => ({ ...s, friends: [pick(rng, FRIENDS.filter((f) => f.rarity === 'uncommon')).id] }),
  },
  // ——— food ———
  mei: {
    text: tr('I start with a random Rare friend, and my first refresh in every shop is free'),
    balance: (b) => ({ ...b, friends: { ...b.friends, freeSets: 1 } }),
    start: (s, _b, rng) => ({ ...s, friends: [pick(rng, FRIENDS.filter((f) => f.rarity === 'rare')).id] }),
  },
  bianca: { text: tr('I start the run with 5 more 👑 clout'), balance: (b) => ({ ...b, clout: { ...b.clout, start: b.clout.start + 5 } }) },
  lulu: {
    text: tr`I start with ${LULU_LAYERS} posts in my feed that have a random rarity, filter or hashtag`,
    start: (s, _b, rng) => ({ ...s, deck: some(s.deck ?? [], LULU_LAYERS, rng, (c) => randomLayer(c, rng)) }),
  },
  ama: {
    text: tr`Every good post in my feed starts with a random category, and ${AMA_LAYERS} of them with a random rarity, filter or hashtag`,
    start: (s, _b, rng) => ({ ...s, deck: some((s.deck ?? []).map((c) => (c.type === 'ads' ? c : { ...c, type: pick(rng, SUITS) })), AMA_LAYERS, rng, (c) => randomLayer(c, rng)) }),
  },
  // ——— travel ———
  marisol: { text: tr('All the good posts in my feed start as [type:travel] or [type:fitness]'), balance: (b) => ({ ...b, deck: { ...b.deck, suits: ['travel', 'fitness'], perSuit: 24 } }) },
  lena: { text: tr('I start with a small feed, of 40 good posts and 4 bad ones'), balance: (b) => ({ ...b, deck: { ...b.deck, perSuit: 10, ads: 4 } }) },
  juno: {
    text: tr('I start with 2 Dark web objects, and every shop has a Dark web offer'),
    balance: (b) => ({ ...b, objects: { ...b.objects, packs: { ...b.objects.packs, always: 'dark' } } }),
    // (one you can use at night: not the ones for a whole pack, nor a jackpot)
    start: (s) => ({ ...s, objects: OBJECTS.filter((o) => o.only === 'dark' && o.gives.kind !== 'pack' && !o.odds).map((o) => o.id).slice(0, 2) }),
  },
  priya: { text: tr('When I beat a boss, I dig up a random Rare friend, or the 👑 clout they sell for if I have no room'), balance: (b) => ({ ...b, friends: { ...b.friends, bossFind: true } }) },
};

/** The ability of a character, and its name (none: not one you can play) */
export function abilityOf(id: string | undefined): (Ability & { name: string }) | undefined {
  if (!isPlayable(id)) return undefined;
  const c = CHARACTER_MAP[id];
  const girl = (c.who === 'girl' ? c.id : c.pair) as GiftGirl;
  return { ...ABILITIES[girl], name: ABILITY_NAMES[girl] };
}
