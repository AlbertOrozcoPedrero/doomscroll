/**
 * SAMPLE ITEMS: the items the game had before the Balatro rebuild (2026-11-30), kept only for tests, the e2e flows
 * and the sim (the bag, the shop's item offers and the Edit / Hashtag packs have something to show). The game itself
 * ships with no items until the Balatro set is written (claude/BALATRO_COPY.md). Loaded by `loadSampleCards()`
 * (samples.ts). Their amounts lived in balance.items; they're here now (AMOUNTS).
 */
import { Balance } from '../balance';
import { TYPE_MAP } from '../content';
import { TypeId } from '../types';
import { FILTER_IDS, FILTERS, SEAL_IDS, SEALS, SUITS } from '../deck';
import type { ItemDef, ItemRarity } from '../items';

export const AMOUNTS = {
  espressoSleep: 15, energyDrinkSleep: 30,
  likeCouponLikes: 1, likeBundleLikes: 2, likeStormLikes: 3,
  dopamineHitPct: 0.1, doubleDownMax: 50, bigDoubleDownMax: 100,
  friendsUncommon: 1, friendsRare: 2, friendsLegend: 3,
  upgradesUncommon: 1, upgradesRare: 2, upgradesLegend: 3,
  revealCommon: 4, revealUncommon: 8, revealRare: 12, revealLegend: 18,
  /** Rebrand items: offer weight × this each */
  rebrandWeight: 0.5,
};



const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const pack = (id: string, name: string, rarity: ItemRarity, tier: 'basic' | 'trending' | 'viral', what: string): ItemDef => ({
  id, family: 'packs', rarity, badge: 'pack', name,
  description: () => `Opens a random pack right now: ${what}`,
  actions: () => [{ kind: 'pack', packId: `random-${tier}` }],
});
const friends = (id: string, name: string, rarity: ItemRarity, n: (b: Balance) => number, repeats: boolean): ItemDef => ({
  id, family: 'friends', rarity, badge: 'dad', name,
  description: (b) => `${n(b) === 1 ? 'A random friend you don\'t have' : `${n(b)} random friends you don\'t have`} (if you have room)`,
  actions: () => [],
  grant: (b) => ({ kind: 'friends', count: n(b), repeats }),
});
/** Reveal items: more upcoming posts in the strip tonight, on top of your own; 1 less each scroll */
const reveal = (id: string, name: string, rarity: ItemRarity, n: (b: Balance) => number): ItemDef => ({
  id, family: 'reveal', rarity, badge: 'lighthouse', name,
  description: (b) => `[icon:lighthouse] Reveal ${n(b)} more upcoming posts, 1 less each scroll`,
  actions: (b) => [{ kind: 'reveal', amount: n(b) }],
});
/** "Pick up to 3 of 6 posts from your feed: …" (the deck is "your feed" in the UI) */
// players call the deck "your feed"
const pickText = (b: Balance, what: string) => `Pick up to ${b.deck.picks} of ${b.deck.choices} posts from your feed: ${what} for the rest of the run`;
/** Seal items (Balatro's Talisman, Déjà Vu, Trance, Medium): pick 1 of 6 posts from your feed, it gets the seal (a new one replaces the old) */
const sealItem = (seal: (typeof SEAL_IDS)[number]): ItemDef => ({
  id: SEALS[seal].item, family: 'deck', rarity: 'rare', badge: 'hash', name: SEALS[seal].name,
  description: (b) => `Pick ${b.deck.sealPicks} of ${b.deck.choices} posts from your feed: it gets [tag:${seal}] (${SEALS[seal].text(b)})`,
  actions: () => [],
  deck: { kind: 'seal', seal },
});
/** Filter items (Balatro's Enhancement tarots): pick 1 or 2 of 6 posts from your feed, they get the filter (a new one replaces the old) */
const filterItem = (f: (typeof FILTER_IDS)[number]): ItemDef => ({
  id: `filter-${f}`, family: 'deck', rarity: FILTERS[f].itemRarity, badge: 'camera', name: `${FILTERS[f].name} Filter`,
  description: (b) => `Pick ${FILTERS[f].picks === 1 ? '1' : `up to ${FILTERS[f].picks}`} of ${b.deck.choices} posts from your feed: ${FILTERS[f].picks === 1 ? 'it gets' : 'they get'} the ${FILTERS[f].glyph} ${FILTERS[f].name} filter (${FILTERS[f].text(b)})`,
  actions: () => [],
  deck: { kind: 'filter', filter: f },
});
/** Rebrand: the posts you pick from your deck become this category (Balatro's suit tarots) */
const rebrand = (t: TypeId): ItemDef => ({
  id: `rebrand-${t}`, family: 'deck', rarity: 'uncommon', badge: 'type', type: t, name: `Rebrand: ${TYPE_MAP[t].label}`, weight: AMOUNTS.rebrandWeight,
  description: (b) => pickText(b, `they become [type:${t}]`),
  actions: () => [],
  deck: { kind: 'type', type: t },
});
const upgrades = (id: string, name: string, rarity: ItemRarity, n: (b: Balance) => number, repeats: boolean): ItemDef => ({
  id, family: 'upgrades', rarity, badge: 'upgrade', name,
  description: (b) => `${n(b) === 1 ? 'A random account upgrade level' : `${n(b)} random account upgrade levels${repeats ? ' (can repeat)' : ''}`}`,
  actions: () => [],
  grant: (b) => ({ kind: 'upgrades', count: n(b), repeats }),
});

export const SAMPLE_ITEMS: ItemDef[] = [
  // ---- common ----
  { id: 'espresso', family: 'sleep', rarity: 'common', badge: 'zzz', name: 'Espresso Shot', description: (b) => `−${AMOUNTS.espressoSleep}% sleepiness right now`, actions: (b) => [{ kind: 'sleep', amount: -AMOUNTS.espressoSleep }] },
  { id: 'likecoupon', family: 'charges', rarity: 'common', badge: 'heart', name: 'Like Coupon', description: (b) => `+${AMOUNTS.likeCouponLikes} [icon:heart] tonight`, actions: (b) => [{ kind: 'charges', charge: 'likes', amount: AMOUNTS.likeCouponLikes }] },
  pack('mysterypack', 'Mystery Pack', 'common', 'basic', 'pick 1 of 3'),
  reveal('peek', 'Peek', 'common', (b) => AMOUNTS.revealCommon),
  { id: 'dopaminehit', family: 'dopamine', rarity: 'common', badge: 'brain', name: 'Dopamine Hit', description: (b) => `+${Math.round(AMOUNTS.dopamineHitPct * 100)}% of tonight's target in 🧠`, actions: (b) => [{ kind: 'dopamineTarget', pct: AMOUNTS.dopamineHitPct }] },
  // ---- uncommon ----
  { id: 'energydrink', family: 'sleep', rarity: 'uncommon', badge: 'zzz', name: 'Energy Drink', description: (b) => `−${AMOUNTS.energyDrinkSleep}% sleepiness right now`, actions: (b) => [{ kind: 'sleep', amount: -AMOUNTS.energyDrinkSleep }] },
  { id: 'likebundle', family: 'charges', rarity: 'uncommon', badge: 'heart', name: 'Like Bundle', description: (b) => `+${AMOUNTS.likeBundleLikes} [icon:heart] tonight`, actions: (b) => [{ kind: 'charges', charge: 'likes', amount: AMOUNTS.likeBundleLikes }] },
  pack('trendingpack', 'Trending Pack', 'uncommon', 'trending', 'pick 1 of 5'),
  reveal('sneakpreview', 'Sneak Preview', 'uncommon', (b) => AMOUNTS.revealUncommon),
  { id: 'doubledown', family: 'dopamine', rarity: 'uncommon', badge: 'brain', name: 'Double Down', description: (b) => `Doubles the 🧠 you've earned tonight (max [+${AMOUNTS.doubleDownMax}])`, actions: (b) => [{ kind: 'doubleEarned', max: AMOUNTS.doubleDownMax }] },
  friends('friendrequest', 'Friend Request', 'uncommon', (b) => AMOUNTS.friendsUncommon, false),
  upgrades('upgradetoken', 'Upgrade Token', 'uncommon', (b) => AMOUNTS.upgradesUncommon, false),
  ...SUITS.map(rebrand),
  ...SEAL_IDS.map(sealItem),
  ...FILTER_IDS.map(filterItem),
  // ---- rare ----
  { id: 'likestorm', family: 'charges', rarity: 'rare', badge: 'heart', name: 'Like Storm', description: (b) => `+${AMOUNTS.likeStormLikes} [icon:heart] tonight`, actions: (b) => [{ kind: 'charges', charge: 'likes', amount: AMOUNTS.likeStormLikes }] },
  { id: 'glowup', family: 'deck', rarity: 'rare', badge: 'sparkle', name: 'Glow Up', description: (b) => pickText(b, `they go [post:rare] (+${b.editions.rarePoints} Points on [see] and [like])`), actions: () => [], deck: { kind: 'rarity', rarity: 'rare' } },
  pack('viralpack', 'Viral Pack', 'rare', 'viral', 'pick 2 of 5'),
  reveal('spoileralert', 'Spoiler Alert', 'rare', (b) => AMOUNTS.revealRare),
  { id: 'bigdoubledown', family: 'dopamine', rarity: 'rare', badge: 'brain', name: 'Big Double Down', description: (b) => `Doubles the 🧠 you've earned tonight (max [+${AMOUNTS.bigDoubleDownMax}])`, actions: (b) => [{ kind: 'doubleEarned', max: AMOUNTS.bigDoubleDownMax }] },
  friends('tworequests', 'Two Requests', 'rare', (b) => AMOUNTS.friendsRare, false),
  upgrades('upgrade2', 'Upgrade ×2', 'rare', (b) => AMOUNTS.upgradesRare, false),
  // ---- legend ----
  { id: 'hypeit', family: 'deck', rarity: 'rare', badge: 'bolt', name: 'Hype It', description: (b) => pickText(b, `they go [post:trending] (+${b.editions.trendingMult} Mult on [see] and [like])`), actions: () => [], deck: { kind: 'rarity', rarity: 'trending' } },
  { id: 'goviral', family: 'deck', rarity: 'legend', badge: 'flame', name: 'Go Viral', description: (b) => pickText(b, `they go [post:viral] ([mult:${b.editions.viralXMult}] after everything else)`), actions: () => [], deck: { kind: 'rarity', rarity: 'viral' } },
  { id: 'allin', family: 'dopamine', rarity: 'legend', badge: 'brain', name: 'All In', description: () => `Doubles the 🧠 you've earned tonight (no max)`, actions: () => [{ kind: 'doubleEarned', max: 1_000_000 }] },
  friends('groupinvite', 'Group Invite', 'legend', (b) => AMOUNTS.friendsLegend, true),
  reveal('crystalball', 'Crystal Ball', 'legend', (b) => AMOUNTS.revealLegend),
  upgrades('upgrade3', 'Upgrade ×3', 'legend', (b) => AMOUNTS.upgradesLegend, true),
];
