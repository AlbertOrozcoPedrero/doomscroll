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
  /** what the player reads, in token text */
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

/** What some abilities cost: every night's target times this (tweak it here: the text and the rule both follow) */
export const TARGETS = { freya: 1.35, rin: 1.4, nia: 2.5, hana: 1.1, marisol: 1.45, lena: 1.2 };
/** What each post Kaede & Kenji skip tonight gives every hand after it */
export const KAEDE_SKIP = 2;
type Costly = keyof typeof TARGETS;
const target = (b: Balance, who: Costly) => ({ ...b.target, mult: b.target.mult * TARGETS[who] });
const higher = (who: Costly) => tr`but targets are ${Math.round((TARGETS[who] - 1) * 100)}% higher`;

/** By the pair's girl */
export const ABILITIES: Record<GiftGirl, Ability> = {
  // ——— fitness ———
  freya: {
    text: tr`+5 likes on every target, ${higher('freya')}`,
    balance: (b) => ({ ...b, start: { ...b.start, hands: b.start.hands + 1 }, target: target(b, 'freya') }),
  },
  kaede: { text: tr`Every post you skip gives your hits +${KAEDE_SKIP} Dopamine until the next target`, balance: (b) => ({ ...b, hand: { ...b.hand, perSkipped: KAEDE_SKIP } }) },
  rin: { text: tr`Your feed starts with no bad posts, ${higher('rin')}`, balance: (b) => ({ ...b, deck: { ...b.deck, ads: 0 }, target: target(b, 'rin') }) },
  nia: {
    text: tr`Dopamine and Rush are evened out before they multiply, but targets are ×${TARGETS.nia}`,
    balance: (b) => ({ ...b, hand: { ...b.hand, even: true }, target: target(b, 'nia') }),
  },
  // ——— pets ———
  hana: {
    text: tr`Plain hit, Double-Double and Triple start at level 2, every shop has an Algorithm pack, 1 object slot fewer, ${higher('hana')}`,
    balance: (b) => ({ ...b, objects: { ...b.objects, slots: b.objects.slots - 1, packs: { ...b.objects.packs, always: 'hands' } }, target: target(b, 'hana') }),
    // (the three lowest)
    start: (s) => ({ ...s, handLevels: Object.fromEntries(HAND_IDS.slice(0, 3).map((id) => [id, 1])) }),
  },
  yara: {
    text: tr('Start with 2 random objects, and 1 more object slot'),
    balance: (b) => ({ ...b, objects: { ...b.objects, slots: b.objects.slots + 1 } }),
    start: (s, b, rng) => ({ ...s, objects: [0, 1].map(() => weightedPick(rng, LOOSE_OBJECTS, LOOSE_OBJECTS.map((o) => objectOdds(o, b))).id) }),
  },
  pip: { text: tr('Foresee 3 more posts, and 1 more save on every target'), balance: (b) => ({ ...b, start: { ...b.start, foresee: b.start.foresee + 3, saves: b.start.saves + 1 } }) },
  sol: {
    text: tr('Start with a random Uncommon friend, and 1 more friend slot, but 3 skips fewer on every target'),
    balance: (b) => ({ ...b, friends: { ...b.friends, slots: b.friends.slots + 1 }, sleep: { ...b.sleep, skips: b.sleep.skips - 3 } }),
    start: (s, _b, rng) => ({ ...s, friends: [pick(rng, FRIENDS.filter((f) => f.rarity === 'uncommon')).id] }),
  },
  // ——— food ———
  mei: {
    text: tr('Start with a random Rare friend, and the first refresh in every shop is free'),
    balance: (b) => ({ ...b, friends: { ...b.friends, freeSets: 1 } }),
    start: (s, _b, rng) => ({ ...s, friends: [pick(rng, FRIENDS.filter((f) => f.rarity === 'rare')).id] }),
  },
  bianca: { text: tr('Start with 5 more 👑 clout'), balance: (b) => ({ ...b, clout: { ...b.clout, start: b.clout.start + 5 } }) },
  lulu: {
    text: tr`${LULU_LAYERS} posts in your feed start with a random rarity, filter or hashtag`,
    start: (s, _b, rng) => ({ ...s, deck: some(s.deck ?? [], LULU_LAYERS, rng, (c) => randomLayer(c, rng)) }),
  },
  ama: {
    text: tr`Every post starts with a random category, and ${AMA_LAYERS} with a random rarity, filter or hashtag`,
    start: (s, _b, rng) => ({ ...s, deck: some((s.deck ?? []).map((c) => (c.type === 'ads' ? c : { ...c, type: pick(rng, SUITS) })), AMA_LAYERS, rng, (c) => randomLayer(c, rng)) }),
  },
  // ——— travel ———
  marisol: { text: tr`Your feed only has [type:travel] and [type:fitness] posts, ${higher('marisol')}`, balance: (b) => ({ ...b, deck: { ...b.deck, suits: ['travel', 'fitness'], perSuit: 24 }, target: target(b, 'marisol') }) },
  lena: { text: tr`A small feed: 40 good posts and 4 bad ones, ${higher('lena')}`, balance: (b) => ({ ...b, deck: { ...b.deck, perSuit: 10, ads: 4 }, target: target(b, 'lena') }) },
  juno: {
    text: tr('A Dark web pack in every shop, and you start with 2 Dark web objects'),
    balance: (b) => ({ ...b, objects: { ...b.objects, packs: { ...b.objects.packs, always: 'dark' } } }),
    // (one you can use at night: not the ones for a whole pack, nor a jackpot)
    start: (s) => ({ ...s, objects: OBJECTS.filter((o) => o.only === 'dark' && o.gives.kind !== 'pack' && !o.odds).map((o) => o.id).slice(0, 2) }),
  },
  priya: { text: tr('Beating a boss digs up a free Rare friend'), balance: (b) => ({ ...b, friends: { ...b.friends, bossFind: true } }) },
};

/** The ability of a character, and its name (none: not one you can play) */
export function abilityOf(id: string | undefined): (Ability & { name: string }) | undefined {
  if (!isPlayable(id)) return undefined;
  const c = CHARACTER_MAP[id];
  const girl = (c.who === 'girl' ? c.id : c.pair) as GiftGirl;
  return { ...ABILITIES[girl], name: ABILITY_NAMES[girl] };
}
