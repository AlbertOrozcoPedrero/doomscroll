/**
 * Items: one-use consumables. You get them from item offers, Item packs, skip rewards and gifts,
 * keep as many as you like (`items.slots`), and use them during a night from the bag button.
 * Each one is a list of event actions (events.ts), except the friend / upgrade grants (the night store
 * applies those to your save). Odds and prices go by rarity (balance → items.rarityWeights, shop.itemPrice):
 *
 *   common    Power Bank, Espresso Shot, Like Coupon, Mystery Pack, Dopamine Hit
 *   uncommon  Fast Charger, Energy Drink, Like Bundle, Trending Pack, Double Down,
 *             Friend Request, Upgrade Token, Rebrand: [Suit] (one per deck suit)
 *   rare      Like Storm, Glow Up, Hype It, On Repeat, Sponsored Content, Bedtime Story, Plot Twist, Viral Pack, Big Double Down,
 *             Two Requests, Upgrade ×2
 *   legend    Go Viral, All In, Group Invite, Upgrade ×3
 *
 * Share Pass, Share Spree and Bookmark are removed (Share and Save are off).
 *
 * Filter items (uncommon; Crossover and Sparkle rare): "[Name] Filter", pick 1 or 2 of 6 posts, they get the filter.
 *
 * Deck items (tarot style, family 'deck'): using one shows balance.deck.choices random posts of your deck
 * (never ads); you pick up to balance.deck.picks and they change for the rest of the run: Glow Up → rare,
 * Go Viral → viral, Rebrand: [Suit] → that category. (Tune In items are retired: no more random feed.)
 *
 * Every item shows the same bag icon on a square tile: the rarity on the border + a letter (top left)
 * and a badge for what it does (bottom right).
 */
import { Balance, BASE } from './balance';
import { runBalance } from './locations';
import { TYPE_MAP } from './content';
import type { Action } from './events';
import { NightBuff, Rarity, SaveData, TypeId } from './types';
import { DeckChange, FILTER_IDS, FILTERS, SEAL_IDS, SEALS, SUITS } from './deck';

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'legend';
export type ItemFamily = 'battery' | 'sleep' | 'charges' | 'dopamine' | 'packs' | 'friends' | 'upgrades' | 'post' | 'feed' | 'reveal' | 'deck';
export const ITEM_FAMILIES: { id: ItemFamily; label: string }[] = [
  { id: 'battery', label: 'Battery' },
  { id: 'sleep', label: 'Sleepiness' },
  { id: 'charges', label: 'Charges (tonight)' },
  { id: 'dopamine', label: 'Dopamine' },
  { id: 'packs', label: 'Free packs' },
  { id: 'friends', label: 'Friends' },
  { id: 'upgrades', label: 'Upgrades' },
  { id: 'deck', label: 'Your feed' },
  { id: 'post', label: 'This post' },
  { id: 'feed', label: 'Feed tweaks' },
  { id: 'reveal', label: 'Reveal' },
];
/** What the corner badge on an item tile shows: a line icon, the brain, your dad (friends) or the green upgrade arrow */
export type ItemBadge = 'battery' | 'zzz' | 'heart' | 'share' | 'bookmark' | 'pack' | 'brain' | 'dad' | 'upgrade' | 'sparkle' | 'flame' | 'bolt' | 'hash' | 'camera' | 'type' | 'lighthouse';

export interface ItemInfo {
  key: string;
  icon: string;
  name: string;
  /** Token text: [type:x] [+N] … */
  description: string;
  rarity: ItemRarity;
  family: ItemFamily;
  badge: ItemBadge;
  /** the category (Rebrand items): shown on the badge */
  type?: TypeId;
  /** Deck items: what they do to the posts you pick */
  deck?: DeckChange;
}

/** Friend / upgrade grants: random friends (Friend Requests odds) or account upgrade levels, added to your save */
export interface ItemGrant {
  kind: 'friends' | 'upgrades';
  count: number;
  /** upgrades: the same one can come up more than once (a level each time); friends never repeat (you have each once) */
  repeats: boolean;
}

interface ItemDef {
  id: string;
  family: ItemFamily;
  rarity: ItemRarity;
  badge: ItemBadge;
  name: string;
  description: (b: Balance) => string;
  actions: (b: Balance) => Action[];
  grant?: (b: Balance) => ItemGrant;
  type?: TypeId;
  /** offer weight × this (Rebrand items use balance → items.rebrandWeight) */
  weight?: number;
  /** Deck items: what they do to the posts you pick from your deck */
  deck?: DeckChange;
}

/** The good categories that matter now: the deck's suits (pets, fitness, food, travel) */
export const GOOD_TYPES: TypeId[] = [...SUITS];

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
  id: `filter-${f}`, family: 'deck', rarity: f === 'crossover' || f === 'sparkle' ? 'rare' : 'uncommon', badge: 'camera', name: `${FILTERS[f].name} Filter`,
  description: (b) => `Pick ${FILTERS[f].picks === 1 ? '1' : `up to ${FILTERS[f].picks}`} of ${b.deck.choices} posts from your feed: ${FILTERS[f].picks === 1 ? 'it gets' : 'they get'} the ${FILTERS[f].glyph} ${FILTERS[f].name} filter (${FILTERS[f].text(b)})`,
  actions: () => [],
  deck: { kind: 'filter', filter: f },
});
/** Rebrand: the posts you pick from your deck become this category (Balatro's suit tarots) */
const rebrand = (t: TypeId): ItemDef => ({
  id: `rebrand-${t}`, family: 'deck', rarity: 'uncommon', badge: 'type', type: t, name: `Rebrand: ${TYPE_MAP[t].label}`,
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

// Amounts live in balance.ts → items.
const DEFS: ItemDef[] = [
  // ---- common ----
  { id: 'powerbank', family: 'battery', rarity: 'common', badge: 'battery', name: 'Power Bank', description: (b) => `+${b.items.powerBankBatteryPct}% battery right now`, actions: (b) => [{ kind: 'battery', pct: b.items.powerBankBatteryPct }] },
  { id: 'espresso', family: 'sleep', rarity: 'common', badge: 'zzz', name: 'Espresso Shot', description: (b) => `−${b.items.espressoSleep}% sleepiness right now`, actions: (b) => [{ kind: 'sleep', amount: -b.items.espressoSleep }] },
  { id: 'likecoupon', family: 'charges', rarity: 'common', badge: 'heart', name: 'Like Coupon', description: (b) => `+${b.items.likeCouponLikes} [icon:heart] tonight`, actions: (b) => [{ kind: 'charges', charge: 'likes', amount: b.items.likeCouponLikes }] },
  pack('mysterypack', 'Mystery Pack', 'common', 'basic', 'pick 1 of 3'),
  reveal('peek', 'Peek', 'common', (b) => b.items.revealCommon),
  { id: 'dopaminehit', family: 'dopamine', rarity: 'common', badge: 'brain', name: 'Dopamine Hit', description: (b) => `+${Math.round(b.items.dopamineHitPct * 100)}% of tonight's target in 🧠`, actions: (b) => [{ kind: 'dopamineTarget', pct: b.items.dopamineHitPct }] },
  // ---- uncommon ----
  { id: 'charger', family: 'battery', rarity: 'uncommon', badge: 'battery', name: 'Fast Charger', description: (b) => `+${b.items.fastChargerBatteryPct}% battery right now`, actions: (b) => [{ kind: 'battery', pct: b.items.fastChargerBatteryPct }] },
  { id: 'energydrink', family: 'sleep', rarity: 'uncommon', badge: 'zzz', name: 'Energy Drink', description: (b) => `−${b.items.energyDrinkSleep}% sleepiness right now`, actions: (b) => [{ kind: 'sleep', amount: -b.items.energyDrinkSleep }] },
  { id: 'likebundle', family: 'charges', rarity: 'uncommon', badge: 'heart', name: 'Like Bundle', description: (b) => `+${b.items.likeBundleLikes} [icon:heart] tonight`, actions: (b) => [{ kind: 'charges', charge: 'likes', amount: b.items.likeBundleLikes }] },
  pack('trendingpack', 'Trending Pack', 'uncommon', 'trending', 'pick 1 of 5'),
  reveal('sneakpreview', 'Sneak Preview', 'uncommon', (b) => b.items.revealUncommon),
  { id: 'doubledown', family: 'dopamine', rarity: 'uncommon', badge: 'brain', name: 'Double Down', description: (b) => `Doubles the 🧠 you've earned tonight (max [+${b.items.doubleDownMax}])`, actions: (b) => [{ kind: 'doubleEarned', max: b.items.doubleDownMax }] },
  friends('friendrequest', 'Friend Request', 'uncommon', (b) => b.items.friendsUncommon, false),
  upgrades('upgradetoken', 'Upgrade Token', 'uncommon', (b) => b.items.upgradesUncommon, false),
  ...SUITS.map(rebrand),
  ...SEAL_IDS.map(sealItem),
  ...FILTER_IDS.map(filterItem),
  // ---- rare ----
  { id: 'likestorm', family: 'charges', rarity: 'rare', badge: 'heart', name: 'Like Storm', description: (b) => `+${b.items.likeStormLikes} [icon:heart] tonight`, actions: (b) => [{ kind: 'charges', charge: 'likes', amount: b.items.likeStormLikes }] },
  { id: 'glowup', family: 'deck', rarity: 'rare', badge: 'sparkle', name: 'Glow Up', description: (b) => pickText(b, `they go [post:rare] (+${b.editions.rarePoints} Points on [see] and [like])`), actions: () => [], deck: { kind: 'rarity', rarity: 'rare' } },
  pack('viralpack', 'Viral Pack', 'rare', 'viral', 'pick 2 of 5'),
  reveal('spoileralert', 'Spoiler Alert', 'rare', (b) => b.items.revealRare),
  { id: 'bigdoubledown', family: 'dopamine', rarity: 'rare', badge: 'brain', name: 'Big Double Down', description: (b) => `Doubles the 🧠 you've earned tonight (max [+${b.items.bigDoubleDownMax}])`, actions: (b) => [{ kind: 'doubleEarned', max: b.items.bigDoubleDownMax }] },
  friends('tworequests', 'Two Requests', 'rare', (b) => b.items.friendsRare, false),
  upgrades('upgrade2', 'Upgrade ×2', 'rare', (b) => b.items.upgradesRare, false),
  // ---- legend ----
  { id: 'hypeit', family: 'deck', rarity: 'rare', badge: 'bolt', name: 'Hype It', description: (b) => pickText(b, `they go [post:trending] (+${b.editions.trendingMult} Mult on [see] and [like])`), actions: () => [], deck: { kind: 'rarity', rarity: 'trending' } },
  { id: 'goviral', family: 'deck', rarity: 'legend', badge: 'flame', name: 'Go Viral', description: (b) => pickText(b, `they go [post:viral] ([mult:${b.editions.viralXMult}] after everything else)`), actions: () => [], deck: { kind: 'rarity', rarity: 'viral' } },
  { id: 'allin', family: 'dopamine', rarity: 'legend', badge: 'brain', name: 'All In', description: () => `Doubles the 🧠 you've earned tonight (no max)`, actions: () => [{ kind: 'doubleEarned', max: 1_000_000 }] },
  friends('groupinvite', 'Group Invite', 'legend', (b) => b.items.friendsLegend, true),
  reveal('crystalball', 'Crystal Ball', 'legend', (b) => b.items.revealLegend),
  upgrades('upgrade3', 'Upgrade ×3', 'legend', (b) => b.items.upgradesLegend, true),
];
const DEF_MAP = Object.fromEntries(DEFS.map((d) => [d.id, d])) as Record<string, ItemDef>;

function parse(key: string): { def: ItemDef } | null {
  const def = DEF_MAP[String(key)];
  return def ? { def } : null;
}

/** Is this a real item key? (old saves may carry retired ones: Hype, Spotlight, post makers…) */
export const isItemKey = (key: string) => parse(key) !== null;

/** Every item shows the same icon (the bag, drawn as a line icon) for now: names and badges tell them apart */
export const ITEM_ICON = '🎒';

export function itemInfo(key: string, b: Balance = BASE): ItemInfo {
  const p = parse(key);
  if (!p) return { key, icon: ITEM_ICON, name: key, description: key, rarity: 'common', family: 'charges', badge: 'heart' };
  const { def } = p;
  return { key, icon: ITEM_ICON, name: def.name, description: def.description(b), rarity: def.rarity, family: def.family, badge: def.badge, type: def.type, ...(def.deck ? { deck: def.deck } : {}) };
}

/** Post makers are retired (kept so old code paths compile): never a post. */
export function itemPost(_key: string): { type: TypeId; rarity: Rarity } | null {
  return null;
}

/** What using the item does, as event actions (empty for unknown keys and for grants). */
export function itemActions(key: string, b: Balance = BASE): Action[] {
  const p = parse(key);
  return p ? p.def.actions(b) : [];
}

/** A deck item's change (null for every other item). */
export function itemDeckChange(key: string): DeckChange | null {
  return parse(key)?.def.deck ?? null;
}

/** A friend / upgrade grant (null for every other item). */
export function itemGrant(key: string, b: Balance = BASE): ItemGrant | null {
  return parse(key)?.def.grant?.(b) ?? null;
}

/** Every item (offered or not). */
export function allItemKeys(): string[] {
  return DEFS.map((d) => d.id);
}

/** Items that can be offered / given: all but the battery ones while the battery is off (feature flag) */
export function offeredItemKeys(b: Balance = BASE): string[] {
  return DEFS.filter((d) => b.features.battery || d.family !== 'battery').map((d) => d.id);
}

/** Items that can show up for this save */
export function itemKeysFor(save: Pick<SaveData, 'difficulty' | 'catSeen'> & Partial<Pick<SaveData, 'location'>>): string[] {
  return offeredItemKeys(runBalance(save as SaveData));
}
/** Same, for the engine (no save) */
export function itemKeysWith(_catSeen?: Partial<Record<TypeId, number>>, _max?: number, b: Balance = BASE): string[] {
  return offeredItemKeys(b);
}

/** Offer weight: by rarity (balance → items.rarityWeights). */
export function itemWeight(key: string, b: Balance = BASE): number {
  const p = parse(key);
  return p ? b.items.rarityWeights[p.def.rarity] * (p.def.family === 'feed' ? b.items.tuneInWeight : p.def.id.startsWith('rebrand-') ? b.items.rebrandWeight : p.def.weight ?? 1) : 0;
}

/** A random feed item (family 'deck', shop odds): #chaos gives one */
export function randomDeckItemKey(rng: () => number, b: Balance = BASE): string {
  const keys = DEFS.filter((d) => d.family === 'deck').map((d) => d.id);
  const w = keys.map((k) => itemWeight(k, b));
  let r = rng() * w.reduce((a, x) => a + x, 0);
  for (let i = 0; i < keys.length; i++) if ((r -= w[i]) < 0) return keys[i];
  return keys[keys.length - 1];
}

/** A random item (shop odds) */
export function randomItemKey(rng: () => number, b: Balance = BASE): string {
  const keys = offeredItemKeys(b);
  const w = keys.map((k) => itemWeight(k, b));
  let r = rng() * w.reduce((a, x) => a + x, 0);
  for (let i = 0; i < keys.length; i++) if ((r -= w[i]) < 0) return keys[i];
  return keys[keys.length - 1];
}

/** Items grouped by family (for docs / the inventory). */
export const itemsByFamily = () => ITEM_FAMILIES.map((f) => ({ ...f, defs: DEFS.filter((d) => d.family === f.id) })).filter((f) => f.defs.length > 0);

export const itemsFull = (save: SaveData) => save.items.length >= runBalance(save).items.slots;

/** Adds an item; when the bag is full the oldest one is dropped. */
export function addItem(save: SaveData, key: string): SaveData {
  if (!isItemKey(key)) return save;
  const slots = runBalance(save).items.slots;
  const items = [...save.items, key];
  return { ...save, items: items.slice(Math.max(0, items.length - slots)) };
}

const RARITY_ORDER: Record<ItemRarity, number> = { common: 0, uncommon: 1, rare: 2, legend: 3 };
/** Your bag as stacks: the same item once with its count, by family then rarity (then by name). `index` = the first one in the bag. */
export function itemStacks(items: string[]): { key: string; count: number; index: number }[] {
  const out: { key: string; count: number; index: number }[] = [];
  items.forEach((key, index) => {
    const st = out.find((x) => x.key === key);
    if (st) st.count++;
    else out.push({ key, count: 1, index });
  });
  const fam = (k: string) => ITEM_FAMILIES.findIndex((f) => f.id === itemInfo(k).family);
  const rar = (k: string) => RARITY_ORDER[itemInfo(k).rarity];
  return out.sort((a, b) => fam(a.key) - fam(b.key) || rar(a.key) - rar(b.key) || itemInfo(a.key).name.localeCompare(itemInfo(b.key).name));
}

const pct = (m: number) => Math.round(Math.abs(m - 1) * 100);
/** Short description of a buff, as token text. */
export function describeBuff(b: NightBuff): string {
  const parts: string[] = [];
  if (b.seenAdd && b.type) parts.push(`[see] [type:${b.type}] [+${b.seenAdd}]`);
  if (b.weightMult !== undefined && b.type) parts.push(`[type:${b.type}] ${b.weightMult >= 1 ? '+' : '−'}${pct(b.weightMult)}% frequency`);
  if (b.likes) parts.push(`+${b.likes} [icon:heart]`);
  if (b.reports) parts.push(`+${b.reports} [icon:flag]`);
  if (b.batteryPct) parts.push(`+${b.batteryPct}% battery`);
  return parts.join(', ');
}
