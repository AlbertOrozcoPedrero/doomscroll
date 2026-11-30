/**
 * Morning shop: a random selection each day (single offers of any kind + packs).
 * Offer kinds: Account upgrades (id 'phone': the week's vouchers), category upgrades, friends, items.
 * Packs (Balatro's): Friend Requests, Boost, Edit, Hashtag. Open, see N cards, keep 1 or 2. Tiers: basic, Trending
 * (more cards), Viral (keep 2). A pack whose cards don't exist yet (no friends / no feed items) isn't offered.
 */
import { sum } from './hooks';
import { runBalance } from './locations';
import { FRIEND_MAP, friendHooks, FRIENDS, friendText } from './friends';
import { addItem, GOOD_TYPES, itemActions, itemDeckChange, itemGrant, itemInfo, itemKeysFor, itemsFull, itemWeight } from './items';
import { applyDeckChange, changes, deckChoices, deckPicks, FILTERS, SEALS } from './deck';
import { BASE, getBalance, roundPrice } from './balance';
import { TYPE_MAP, TYPES } from './content';
import { buyCategoryPerk, buyUpgrade, categoryLevel, levelUpPosts, categoryPerkCost, PerkAction, UPGRADES, upgradeCost, upgradeMaxLevel, levelLabel, offeredUpgrades } from './economy';
import { isBossNight, weekOf } from './run';
import { pick, Rng, rngFor, weightedPick } from './rng';
import { PACK_KIND_INFO, PackKindId } from './packNames';
import { bumpCounter, countersOf, friendStateOf, notify, syncFriendState } from './runInfo';
import { FriendRarity, PackOffer, SaveData, ShopOffer, ShopOfferKind, ShopState, TypeId, UpgradeId } from './types';

/** Kinds of cards (what a pack or an offer holds): the shop's offer kinds, plus packs of feed items (their cards are items) */
export type PackKind = ShopOfferKind | 'edits' | 'tags';

/** What each kind is called in the UI ('phone' is the Account) */
export const KIND_LABEL: Record<PackKind, string> = { phone: 'Account', category: 'Boost', friends: 'Friend', items: 'Item', edits: 'Edit', tags: 'Hashtag' };

export interface PackDef {
  id: string;
  name: string;
  icon: string;
  kind: PackKind;
  size: number;
  picks: number;
  baseCost: number;
  weight: number;
}

// Sizes, picks, prices and weights live in balance.ts → packs.
const tiers = (kind: PackKindId, name: string, icon: string): PackDef[] => {
  const k = BASE.packs.kinds[kind];
  const T = BASE.packs.tiers;
  const tier = (id: string, title: string, t: (typeof T)['basic']): PackDef => ({
    id, name: title, icon, kind, size: t.size + (k.sizeDelta ?? 0), picks: t.picks, baseCost: k.price * t.priceMult, weight: k.weight * t.weightMult,
  });
  return [tier(kind, name, T.basic), tier(`${kind}-trending`, `Trending ${name}`, T.trending), tier(`${kind}-viral`, `Viral ${name}`, T.viral)];
};

export const PACKS: PackDef[] = PACK_KIND_INFO.flatMap((k) => tiers(k.kind, k.name, k.icon));
export type PackTier = 'basic' | 'trending' | 'viral';
/** Tier of a pack, for its look (silver = Trending: more cards, gold = Viral: keep more) */
export const packTier = (p: Pick<PackDef, 'size' | 'picks'>): PackTier =>
  p.picks > BASE.packs.tiers.basic.picks ? 'viral' : p.size > BASE.packs.tiers.basic.size ? 'trending' : 'basic';
export const PACK_KINDS: PackKindId[] = PACK_KIND_INFO.map((k) => k.kind);
/** Packs whose cards change posts of your feed: they show posts to use them on (shop) */
export const FEED_PACKS: PackKind[] = ['edits', 'tags'];
export const PACK_MAP = Object.fromEntries(PACKS.map((p) => [p.id, p])) as Record<string, PackDef>;

export interface Choice {
  kind: PackKind;
  key: string;
  icon: string;
  title: string;
  description: string;
  rarity?: string;
}

/** How often a pack shows up (difficulty-aware; 0 = hidden) */
const packWeight = (p: PackDef, b: ReturnType<typeof getBalance>) => {
  const tierId = p.id === p.kind ? 'basic' : (p.id.slice(p.kind.length + 1) as PackTier);
  return (b.packs.kinds[p.kind as PackKindId]?.weight ?? 0) * b.packs.tiers[tierId].weightMult;
};
/** Does this kind of pack have any card to show you? (friends you don't have, feed items, category levels) */
export function packKindAvailable(save: SaveData, kind: PackKind): boolean {
  if (kind === 'friends') return friendCandidates(save).length > 0;
  if (kind === 'edits' || kind === 'tags') return itemKeysFor(save).some((k) => feedPackOf(k) === kind);
  if (kind === 'category') return categoryKeys(save).length > 0;
  return false;
}

/** Account upgrades come as weekly vouchers (Balatro): never as offers or Account packs */
export const usesVouchers = (_save?: unknown) => true;
/** Vouchers offered each week */
export const VOUCHERS_PER_WEEK = 2;

// ---------- helpers ----------
function sample<T>(rng: Rng, items: T[], n: number, weight: (t: T) => number = () => 1): T[] {
  const pool = items.slice();
  const out: T[] = [];
  while (out.length < n && pool.length) {
    const it = weightedPick(rng, pool, pool.map(weight));
    out.push(it);
    pool.splice(pool.indexOf(it), 1);
  }
  return out;
}

function phoneKeys(save: SaveData): UpgradeId[] {
  const b = runBalance(save);
  return offeredUpgrades(b).filter((u) => save.upgrades[u.id] < upgradeMaxLevel(u.id, b)).map((u) => u.id);
}
/** Category upgrade keys are `${type}:see` or `${type}:like` (good categories only). */
/** The Boost pack's rare card: every good category +1 post level */
export const GOING_VIRAL = 'viral';
/** Category keys: `pets` (a post upgrade: Seen + Like), `viral` (all of them); old `pets:see` / `pets:like` */
export function parseCategory(key: string): { type: TypeId; action: PerkAction } {
  const [type, action] = key.split(':');
  return { type: type as TypeId, action: action === 'like' ? 'like' : action === 'see' ? 'see' : 'post' };
}
/** A category's post level (Seen and Like go up together with post upgrades) */
export const postLevel = (save: Pick<SaveData, 'catSeen' | 'catLike'>, t: TypeId) => Math.min(categoryLevel(save, t, 'see'), categoryLevel(save, t, 'like'));
function categoryKeys(save: SaveData): string[] {
  const b = runBalance(save);
  const open = GOOD_TYPES.filter((t) => postLevel(save, t) < b.categoryPerk.maxLevel);
  return open.length ? [...open, GOING_VIRAL] : [];
}
const categoryWeight = (b: ReturnType<typeof getBalance>) => (k: string) => (k === GOING_VIRAL ? b.categoryPerk.goingViralWeight : 1);
const perkAmount = (b: ReturnType<typeof getBalance>, a: PerkAction) => (a === 'see' ? b.categoryPerk.seenPerLevel : b.categoryPerk.likePerLevel);

export function describeChoice(kind: PackKind, key: string, save: SaveData): Choice {
  // an Edit / Hashtag pack's cards are items
  if (kind === 'edits' || kind === 'tags') return describeChoice('items', key, save);
  const b = runBalance(save);
  if (kind === 'items') {
    const it = itemInfo(key);
    return { kind, key, icon: it.icon, title: it.name, description: it.description, rarity: it.rarity };
  }
  if (kind === 'friends') {
    const f = FRIEND_MAP[key];
    return { kind, key, icon: f.avatar, title: f.title, description: friendText(f), rarity: f.rarity };
  }
  if (kind === 'phone') {
    const u = UPGRADES.find((x) => x.id === key)!;
    const lvl = save.upgrades[u.id];
    // "Reveal · Lvl 2/5": the level you would get
    return { kind, key, icon: u.emoji, title: `${u.name} · ${levelLabel(lvl + 1, upgradeMaxLevel(u.id, b))}`, description: u.describe(lvl + 1, b) };
  }
  if (key === GOING_VIRAL) return { kind, key, icon: '🔥', title: 'Going Viral', description: 'Every good category: +1 post level', rarity: 'rare' };
  const { type } = parseCategory(key);
  const t = TYPE_MAP[type];
  const next = postLevel(save, type) + 1;
  const cp = b.categoryPerk;
  return {
    kind,
    key,
    icon: t.icon,
    title: `${t.label} posts · Lvl ${next}`,
    // what every post of the category gives on top, at the new level
    description: `[type:${type}] [see] +${next * cp.seenPerLevel} [like] +${next * cp.likePerLevel} 🧠`,
  };
}

// ---------- offers ----------
export function generateShop(save: SaveData, rerolls = 0, keepPacks?: PackOffer[]): ShopState {
  const b = runBalance(save);
  const rng = rngFor(save.seed, 'shop', save.day, rerolls);
  // N random single offers of any kind (no duplicates).
  const pools: Record<ShopOfferKind, string[]> = {
    // vouchers mode: account upgrades only as the week's vouchers
    phone: usesVouchers(save) ? [] : phoneKeys(save),
    category: categoryKeys(save),
    friends: friendCandidates(save).map((f) => f.id),
    items: itemKeysFor(save),
  };
  const kinds = Object.keys(pools) as ShopOfferKind[];
  const offers: ShopOffer[] = [];
  for (let i = 0; i < b.shop.offers; i++) {
    const avail = kinds.filter((k) => pools[k].length > 0);
    if (!avail.length) break;
    const kind = weightedPick(rng, avail, avail.map((k) => b.shop.offerKindWeights[k]));
    const key =
      kind === 'items'
          ? weightedPick(rng, pools.items, pools.items.map((k) => itemWeight(k, b)))
          : kind === 'friends'
            ? weightedPick(rng, pools.friends, friendOfferWeights(save, pools.friends.map((id) => ({ id }))))
            : pick(rng, pools[kind]);
    pools[kind] = pools[kind].filter((k) => k !== key);
    offers.push({ id: `of${rerolls}-${i}`, kind, key, sold: false });
  }
  let packs = keepPacks;
  if (!packs) {
    // N random packs: any kind, any tier (weighted by tier rarity).
    const prng = rngFor(save.seed, 'packs', save.day, rerolls);
    packs = sample(prng, PACKS.filter((p) => packWeight(p, b) > 0 && packKindAvailable(save, p.kind)), b.shop.packOffers, (p) => packWeight(p, b)).map((p, i) => ({ id: `pack-${save.day}-${rerolls}-${i}`, packId: p.id, sold: false }));
  }
  return { day: save.day, rerolls, offers, packs };
}

/**
 * A playable ad's prize: `n` different free offers like the shop's singles (no packs).
 * Friends only when there's room for them, so any card can be taken as is.
 */
export function prizeChoices(save: SaveData, key: string, n = runBalance(save).playables.winOffers): Choice[] {
  const b = runBalance(save);
  const rng = rngFor(save.seed, 'prize', save.day, key);
  const pools: Record<ShopOfferKind, string[]> = {
    phone: phoneKeys(save),
    category: categoryKeys(save),
    friends: friendsFull(save) ? [] : friendCandidates(save).map((f) => f.id),
    items: itemKeysFor(save),
  };
  const kinds = Object.keys(pools) as ShopOfferKind[];
  const out: Choice[] = [];
  while (out.length < n) {
    const avail = kinds.filter((k) => pools[k].length > 0 && b.shop.offerKindWeights[k] > 0);
    if (!avail.length) break;
    const kind = weightedPick(rng, avail, avail.map((k) => b.shop.offerKindWeights[k]));
    const key =
      kind === 'items'
          ? weightedPick(rng, pools.items, pools.items.map((k) => itemWeight(k, b)))
          : kind === 'friends'
            ? weightedPick(rng, pools.friends, friendOfferWeights(save, pools.friends.map((id) => ({ id }))))
            : pick(rng, pools[kind]);
    pools[kind] = pools[kind].filter((k) => k !== key);
    out.push(describeChoice(kind, key, save));
  }
  return out;
}

export function ensureShop(save: SaveData): SaveData {
  const s = ensureVouchers(save);
  if (s.shop && s.shop.day === s.day) return s;
  return { ...s, shop: generateShop(s) };
}

/** Vouchers mode: this week's 2 account upgrades (rolled when a new week starts; refreshing the shop doesn't change them) */
export function ensureVouchers(save: SaveData): SaveData {
  if (!usesVouchers(save)) return save;
  const week = weekOf(save.day);
  if (save.vouchers?.week === week) return save;
  const rng = rngFor(save.seed, 'vouchers', week);
  const keys = sample(rng, phoneKeys(save), VOUCHERS_PER_WEEK);
  return { ...save, vouchers: { week, offers: keys.map((key, i) => ({ id: `v${week}-${i}`, kind: 'phone' as const, key, sold: false })) } };
}

/** Buy one of this week's vouchers: its account upgrade level, for its price */
export function buyVoucher(save: SaveData, id: string): SaveData {
  const v = save.vouchers?.offers.find((o) => o.id === id);
  if (!v || v.sold) return save;
  const next = buyUpgrade(save, v.key as UpgradeId);
  if (next === save) return save;
  return { ...next, vouchers: { ...save.vouchers!, offers: save.vouchers!.offers.map((o) => (o.id === id ? { ...o, sold: true } : o)) } };
}

export function offerCost(save: SaveData, offer: ShopOffer): number | null {
  const b = runBalance(save);
  if (offer.kind === 'phone') return upgradeCost(offer.key as UpgradeId, save.upgrades[offer.key as UpgradeId], b);
  if (offer.kind === 'friends') return friendsFull(save) || save.friends.includes(offer.key) ? null : b.shop.free ? 0 : roundPrice(b.shop.friendPrice[offerRarity(offer.key)], b);
  // a full bag (3 items) can't take another: "Full"
  if (offer.kind === 'items') return itemsFull(save) ? null : b.shop.free ? 0 : roundPrice(b.shop.itemPrice[itemInfo(offer.key).rarity], b);
  const { type, action } = parseCategory(offer.key);
  if (categoryLevel(save, type, action) >= b.categoryPerk.maxLevel) return null;
  return categoryPerkCost(categoryLevel(save, type, action), b);
}

export function buyOffer(save: SaveData, offerId: string): SaveData {
  const offer = save.shop?.offers.find((o) => o.id === offerId);
  if (!offer || offer.sold) return save;
  let next = save;
  if (offer.kind === 'phone') next = buyUpgrade(save, offer.key as UpgradeId);
  else if (offer.kind === 'friends' || offer.kind === 'items') {
    const c = offerCost(save, offer);
    if (c === null || save.clout < c) return save;
    const paid = { ...save, clout: save.clout - c };
    next = offer.kind === 'friends' ? addFriend(paid, offer.key) : addItem(paid, offer.key);
    if (next === paid) return save; // couldn't add: don't charge
  } else {
    const { type, action } = parseCategory(offer.key);
    next = buyCategoryPerk(save, type, action);
  }
  if (next === save) return save;
  return { ...next, shop: { ...next.shop!, offers: next.shop!.offers.map((o) => (o.id === offerId ? { ...o, sold: true } : o)) } };
}

// ---------- using items in the shop ----------
// Some items work between nights: friend and upgrade grants (random friends / upgrade levels), and packs (a random
// pack opens now, in place of the grid). Feed items are used on posts a pack shows. The rest only work at night.

/** Why this item can't be used in the shop right now (null: it can) */
export function shopUseBlock(save: SaveData, key: string): string | null {
  if (itemDeckChange(key)) return packHand(save).length ? 'Drag it onto USE in the pack' : 'Use it on posts in a pack';
  const grant = itemGrant(key, runBalance(save));
  if (grant?.kind === 'friends') return friendsFull(save) ? 'No room: sell a friend' : friendCandidates(save).length ? null : 'No friends left to meet';
  if (grant?.kind === 'upgrades') return null;
  if (itemInfo(key).family === 'packs') return save.openPack ? 'Finish the open pack' : null;
  return 'Only at night';
}
/** Does what the item does, in the shop (it's not in the bag): `tag` seeds its dice */
function useInShop(save: SaveData, key: string, tag: string): { save: SaveData; got: string[] } {
  const b = runBalance(save);
  const grant = itemGrant(key, b);
  if (grant) return applyGrant(save, grant, rngFor(save.seed, 'shop-use', save.day, tag));
  const act = itemActions(key, b).find((a) => a.kind === 'pack') as { kind: 'pack'; packId: string } | undefined;
  if (act) {
    // a random pack: any kind (as often as in the shop), the size the item says
    let packId = act.packId;
    if (packId.startsWith('random-')) {
      const kinds = PACK_KINDS.filter((k) => b.packs.kinds[k].weight > 0);
      const kind = weightedPick(rngFor(save.seed, 'shop-use-pack', save.day, tag), kinds, kinds.map((k) => b.packs.kinds[k].weight));
      const tier = packId.slice('random-'.length);
      packId = tier === 'basic' ? kind : `${kind}-${tier}`;
    }
    const op = giftPack(save, packId, `item-${save.day}-${tag}`);
    if (op) return { save: { ...save, openPack: { ...op, pack: PACK_MAP[packId] } }, got: [PACK_MAP[packId].name] };
  }
  return { save, got: [] };
}
/** Use the item at `index` of your bag, in the shop */
export function useItemInShop(save: SaveData, index: number): { save: SaveData; got: string[] } {
  const key = save.items[index];
  if (!key || shopUseBlock(save, key)) return { save, got: [] };
  const bag = { ...save, items: save.items.filter((_, i) => i !== index) };
  const r = useInShop(bag, key, `bag-${index}-${save.items.length}-${save.clout}`);
  return r.got.length ? r : { save, got: [] };
}
/** An item offer: why it can't be bought and used right away (null: it can). No bag space needed. */
export function buyUseBlock(save: SaveData, offerId: string): string | null {
  const o = save.shop?.offers.find((x) => x.id === offerId);
  if (!o || o.sold || o.kind !== 'items') return 'No';
  const why = shopUseBlock(save, o.key);
  if (why) return why === 'Only at night' ? 'Only works at night' : why;
  return save.clout < itemPrice(save, o.key) ? 'Not enough clout' : null;
}
/** An item's price (the bag being full doesn't matter: Buy & use never puts it there) */
export const itemPrice = (save: SaveData, key: string) => {
  const b = runBalance(save);
  return b.shop.free ? 0 : roundPrice(b.shop.itemPrice[itemInfo(key).rarity], b);
};
/** Buy an item offer and use it right away (it never goes to the bag) */
export function buyAndUseOffer(save: SaveData, offerId: string): { save: SaveData; got: string[] } {
  if (buyUseBlock(save, offerId)) return { save, got: [] };
  const o = save.shop!.offers.find((x) => x.id === offerId)!;
  const paid = { ...save, clout: save.clout - itemPrice(save, o.key), shop: { ...save.shop!, offers: save.shop!.offers.map((x) => (x.id === offerId ? { ...x, sold: true } : x)) } };
  const r = useInShop(paid, o.key, `offer-${offerId}`);
  return r.got.length ? r : { save, got: [] };
}

/** Free refreshes every morning (from friends that say so) */
export const freeRefreshes = (save: SaveData) => sum(friendHooks(save.friends), 'freeRefreshes');

/** Each refresh costs +step more than the last; the first `freeRefreshes` of the morning cost nothing. */
export const rerollCost = (save: SaveData) => {
  const b = runBalance(save);
  const n = save.shop?.rerolls ?? 0;
  const free = freeRefreshes(save);
  if (b.shop.free || n < free) return 0;
  return roundPrice(b.shop.rerollBase + b.shop.rerollStep * (n - free), b);
};

/** Refreshes allowed per morning (unlimited by default: they just get pricier). */
export function maxRefreshes(save: SaveData): number {
  return runBalance(save).shop.maxRefreshes;
}
export const refreshesLeft = (save: SaveData) => Math.max(0, maxRefreshes(save) - (save.shop?.rerolls ?? 0));

export function reroll(save: SaveData): SaveData {
  const c = rerollCost(save);
  if (!save.shop || save.clout < c || refreshesLeft(save) <= 0) return save;
  const paid = { ...save, clout: save.clout - c };
  // Like Balatro: a refresh re-rolls only the offers; the packs (and this week's vouchers) stay as they are.
  // Test difficulty: the packs too (to try them all quickly).
  const keepPacks = save.difficulty === 'test' ? undefined : save.shop.packs;
  return { ...bumpCounter(paid, 'refreshes'), shop: generateShop(paid, save.shop.rerolls + 1, keepPacks) };
}

// ---------- packs ----------
export function packCost(save: SaveData, packId: string): number {
  const b = runBalance(save);
  if (PACK_MAP[packId].kind === 'category' && friendHooks(save.friends).some((h) => h.freeBoostPacks)) return 0;
  return b.shop.free ? 0 : roundPrice(PACK_MAP[packId].baseCost * (1 + b.shop.packPriceGrowthPerNight * (save.day - 1)), b);
}

/** The cards inside a pack (keys of its kind), rolled with `rng`. */
export function packKeys(save: SaveData, pack: PackDef, rng: Rng): string[] {
  const b = runBalance(save);
  if (pack.kind === 'friends') {
    const cands = friendCandidates(save);
    const ws = friendOfferWeights(save, cands);
    const w = new Map(cands.map((f, i) => [f.id, ws[i]]));
    return sample(rng, cands, pack.size, (f) => w.get(f.id) ?? 0).map((f) => f.id);
  }
  // the Edit / Hashtag packs: feed items (same odds as single item offers)
  if (pack.kind === 'edits' || pack.kind === 'tags') {
    const keys = itemKeysFor(save).filter((k) => feedPackOf(k) === pack.kind);
    return sample(rng, keys, pack.size, (k) => itemWeight(k, b));
  }
  return sample(rng, categoryKeys(save), pack.size, categoryWeight(b));
}

/** A free pack (won at night: events, prizes): its cards, ready to open. Same contents and odds as the shop's. */
export function giftPack(save: SaveData, packId: string, key: string): OpenPack | null {
  const pack = PACK_MAP[packId];
  if (!pack) return null;
  const choices = packKeys(save, pack, rngFor(save.seed, 'giftpack', save.day, key)).map((k) => describeChoice(pack.kind, k, save));
  if (!choices.length) return null;
  return { id: key, pack: { ...pack, name: `Free ${pack.name}` }, choices, picksLeft: Math.min(pack.picks, choices.length), taken: [] };
}

/** Which free pack: kinds as often as in the shop, tiers by `giftPacks.tierWeights` (mostly basic). */
export function rollGiftPack(b: ReturnType<typeof getBalance>, rng: Rng): string {
  const kinds = PACK_KIND_INFO.map((k) => k.kind).filter((k) => b.packs.kinds[k].weight > 0);
  const kind = weightedPick(rng, kinds, kinds.map((k) => b.packs.kinds[k].weight));
  const tw = b.giftPacks.tierWeights;
  const tier = weightedPick(rng, ['basic', 'trending', 'viral'] as const, [tw.basic, tw.trending, tw.viral]);
  return tier === 'basic' ? kind : `${kind}-${tier}`;
}

/** A won playable ad's prize, shown with the pack flow */
export const PRIZE_PACK: PackDef = { id: 'prize', name: 'You won! Free offers', icon: '📦', kind: 'items', size: 5, picks: 2, baseCost: 0, weight: 0 };

/** Pays for a pack and returns the cards inside. */
export function openPack(save: SaveData, offerId: string): { save: SaveData; choices: Choice[]; picks: number } | null {
  const offer = save.shop?.packs.find((p) => p.id === offerId);
  if (!offer || offer.sold) return null;
  const pack = PACK_MAP[offer.packId];
  const cost = packCost(save, pack.id);
  if (save.clout < cost) return null;
  const keys = packKeys(save, pack, rngFor(save.seed, 'pack', offerId, save.shop!.rerolls));
  const paid: SaveData = {
    ...save,
    clout: save.clout - cost,
    shop: { ...save.shop!, packs: save.shop!.packs.map((p) => (p.id === offerId ? { ...p, sold: true } : p)) },
  };
  return { save: paid, choices: keys.map((k) => describeChoice(pack.kind, k, save)), picks: Math.min(pack.picks, keys.length) };
}

/** Applies a pack card for free. For friends, `replaceIndex` is required when you already have 5. */
export function applyChoice(save: SaveData, choice: Choice, replaceIndex?: number): SaveData {
  const free = { ...save, clout: save.clout + 1_000_000 };
  let next: SaveData;
  switch (choice.kind) {
    case 'friends':
      return addFriend(save, choice.key, replaceIndex);
    case 'items':
      return addItem(save, choice.key);
    case 'phone':
      next = buyUpgrade(free, choice.key as UpgradeId);
      break;
    default: {
      if (choice.key === GOING_VIRAL) next = levelUpPosts(free, GOOD_TYPES);
      else {
        const { type, action } = parseCategory(choice.key);
        next = action === 'post' ? levelUpPosts(free, [type]) : buyCategoryPerk(free, type, action);
      }
    }
  }
  return { ...next, clout: save.clout };
}

// ---------- pack sessions (kept in the save, so an open pack survives the app being closed) ----------
export interface OpenPack {
  /** shop offer id: a new id restarts the opening animation */
  id: string;
  pack: PackDef;
  choices: Choice[];
  picksLeft: number;
  taken: string[];
}

/** Opening a pack: friends with a chance of a random item (The Dreamer) roll it, each with its own dice */
function packOpened(save: SaveData, key: string, packId: string): SaveData {
  let s = save;
  friendHooks(save.friends).forEach((h, i) => {
    if (h.freeBoostPacks && PACK_MAP[packId]?.kind === 'category') s = notify(s, h.friendId!, 'Free Boost pack');
    if (h.packItemChance && rngFor(save.seed, 'pack-item', save.day, key, i)() < h.packItemChance) {
      const item = pick(rngFor(save.seed, 'pack-item-key', save.day, key, i), itemKeysFor(s));
      s = notify(addItem(s, item), h.friendId!, itemInfo(item).name, item);
    }
  });
  return s;
}
/** Pay for a pack and open it: its cards wait in `save.openPack` until you've picked or skipped. */
export function startPack(save: SaveData, offerId: string): SaveData {
  if (save.openPack) return save;
  const res = openPack(save, offerId);
  if (!res) return save;
  const offer = save.shop!.packs.find((p) => p.id === offerId)!;
  return { ...packOpened(res.save, offerId, offer.packId), openPack: { id: offerId, pack: PACK_MAP[offer.packId], choices: res.choices, picksLeft: res.picks, taken: [] } };
}

/** Take a card from the open pack. The pack closes by itself after the last pick. */
export function pickFromPack(save: SaveData, key: string, replaceIndex?: number): SaveData {
  const op = save.openPack;
  if (!op || op.picksLeft <= 0 || op.taken.includes(key)) return save;
  const choice = op.choices.find((c) => c.key === key);
  if (!choice || isTarot(choice)) return save; // a tarot card is used on posts (useFromPack), never kept
  const next = applyChoice(save, choice, replaceIndex);
  if (choice.kind === 'friends' && next.friends === save.friends) return save; // friend couldn't be added
  const left = op.picksLeft - 1;
  return { ...next, openPack: left <= 0 ? null : { ...op, picksLeft: left, taken: [...op.taken, key] } };
}

// ---------- tarot cards in packs (feed items: filters, seals, editions, Rebrand) ----------
// Balatro's Arcana pack: the pack shows a hand of posts from your feed; select some, then use a card on them.
// A tarot card from a pack is used right away or lost (only offers and other sources put one in your bag).

/** Which pack a feed item comes in: seals and Go Viral → Hashtag, the other feed items → Edit; null: not a feed item */
export function feedPackOf(key: string): 'edits' | 'tags' | null {
  const ch = itemDeckChange(key);
  if (!ch) return null;
  return ch.kind === 'seal' || (ch.kind === 'rarity' && ch.rarity === 'viral') ? 'tags' : 'edits';
}
/** A card that changes posts of your feed */
export const isTarot = (c: Pick<Choice, 'kind' | 'key'>) => c.kind === 'items' && !!itemDeckChange(c.key);
export const packHasTarot = (op: Pick<OpenPack, 'choices'> | null | undefined) => !!op?.choices.some(isTarot);
/** How many posts a tarot card works on (up to) */
export const tarotPicks = (save: SaveData, key: string) => {
  const ch = itemDeckChange(key);
  return ch ? deckPicks(ch, runBalance(save)) : 0;
};
/** What a tarot card does, short (for a card in a pack): "Up to 3 posts: [post:rare] +8 Points" */
export function tarotText(save: SaveData, key: string): string {
  const ch = itemDeckChange(key);
  if (!ch) return '';
  const b = runBalance(save);
  const n = tarotPicks(save, key);
  const what =
    ch.kind === 'rarity'
      ? `[post:${ch.rarity}] ${ch.rarity === 'rare' ? `+${b.editions.rarePoints} Points` : ch.rarity === 'trending' ? `+${b.editions.trendingMult} Mult` : `[mult:${b.editions.viralXMult}]`}`
      : ch.kind === 'seal' ? `[tag:${ch.seal}]`
      : ch.kind === 'filter' ? `${FILTERS[ch.filter].glyph} ${FILTERS[ch.filter].name}`
      : `→ [type:${ch.type}]`;
  return `${n === 1 ? '1 post' : `Up to ${n} posts`}: ${what}`;
}
/**
 * What a post of your feed gives (the pack's long-press info): its base Seen / Like range (its category,
 * the difficulty, category upgrades) and what its edition, filter and seal add, in words.
 */
export function postValues(save: SaveData, card: { type: TypeId; rarity: string; seal?: string; filter?: string }): { seen: [number, number]; like: [number, number]; extras: string[] } {
  const b = runBalance(save);
  const def = TYPE_MAP[card.type];
  const m = b.rewards.positiveMult;
  const scale = (v: number) => (v > 0 ? Math.round(v * m) : Math.round(v * b.rewards.negativeMult));
  const upS = categoryLevel(save, card.type, 'see') * b.categoryPerk.seenPerLevel;
  const upL = categoryLevel(save, card.type, 'like') * b.categoryPerk.likePerLevel;
  const extras: string[] = [];
  if (card.rarity === 'rare') extras.push(`[post:rare] +${b.editions.rarePoints} Points`);
  if (card.rarity === 'trending') extras.push(`[post:trending] +${b.editions.trendingMult} Mult`);
  if (card.rarity === 'viral') extras.push(`[post:viral] [mult:${b.editions.viralXMult}] after everything`);
  if (card.filter && FILTERS[card.filter as keyof typeof FILTERS]) {
    const f = FILTERS[card.filter as keyof typeof FILTERS];
    extras.push(`${f.glyph} ${f.name}: ${f.text(b)}`);
  }
  if (card.seal && SEALS[card.seal as keyof typeof SEALS]) extras.push(`[tag:${card.seal}] ${SEALS[card.seal as keyof typeof SEALS].text(b)}`);
  return { seen: [scale(def.view[0]) + upS, scale(def.view[1]) + upS], like: [scale(def.like[0]) + upL, scale(def.like[1]) + upL], extras };
}

/** The posts the open pack shows (balance.deck.packPosts, no ads): the same ones for as long as it's open */
export function packHand(save: SaveData): string[] {
  const op = save.openPack;
  if (!op || !packHasTarot(op)) return [];
  return deckChoices(save.deck, rngFor(save.seed, 'pack-hand', op.id), runBalance(save).deck.packPosts);
}
/** Why a tarot card can't be used on these posts yet (null: it can) */
export function tarotBlock(save: SaveData, key: string, ids: string[]): string | null {
  const op = save.openPack;
  const c = op?.choices.find((x) => x.key === key);
  if (!op || !c || !isTarot(c) || op.picksLeft <= 0 || op.taken.includes(key)) return 'Not available';
  return feedBlock(save, key, ids);
}
/** A feed item on posts the open pack shows: why not (null: it can). Shared by the pack's cards and your bag's items. */
export function feedBlock(save: SaveData, key: string, ids: string[]): string | null {
  const ch = itemDeckChange(key);
  if (!ch) return 'Not a feed item';
  const max = tarotPicks(save, key);
  const hand = packHand(save);
  const picked = [...new Set(ids)].filter((id) => hand.includes(id));
  if (!picked.length) return max === 1 ? 'Select a post' : `Select up to ${max} posts`;
  if (picked.length > max) return max === 1 ? 'Only 1 post' : `Only ${max} posts`;
  if (!save.deck.some((d) => picked.includes(d.id) && changes(d, ch))) return 'No change on these';
  return null;
}
/** Why the feed item at `index` of your bag can't be used on these shown posts (null: it can) */
export function bagItemBlock(save: SaveData, index: number, ids: string[]): string | null {
  const key = save.items[index];
  if (!key || !packHand(save).length) return 'Not now';
  return feedBlock(save, key, ids);
}
/** Use the feed item at `index` of your bag on posts the open pack shows (it doesn't take a pick) */
export function useBagItemOnPack(save: SaveData, index: number, ids: string[]): SaveData {
  if (bagItemBlock(save, index, ids)) return save;
  const hand = packHand(save);
  const picked = [...new Set(ids)].filter((id) => hand.includes(id));
  return { ...save, deck: applyDeckChange(save.deck, picked, itemDeckChange(save.items[index])!), items: save.items.filter((_, i) => i !== index) };
}
/** For bots: the shown posts this card would change, as many as it takes */
export function tarotTargets(save: SaveData, key: string): string[] {
  const ch = itemDeckChange(key);
  if (!ch) return [];
  const hand = packHand(save);
  return save.deck.filter((d) => hand.includes(d.id) && changes(d, ch)).map((d) => d.id).slice(0, tarotPicks(save, key));
}
/** Use a tarot card from the open pack on posts it shows: they change, and it takes a pick. */
export function useFromPack(save: SaveData, key: string, ids: string[]): SaveData {
  if (tarotBlock(save, key, ids)) return save;
  const op = save.openPack!;
  const hand = packHand(save);
  const picked = [...new Set(ids)].filter((id) => hand.includes(id));
  const deck = applyDeckChange(save.deck, picked, itemDeckChange(key)!);
  const left = op.picksLeft - 1;
  return { ...save, deck, openPack: left <= 0 ? null : { ...op, picksLeft: left, taken: [...op.taken, key] } };
}

/** Skip / done: close the open pack (unpicked cards are lost). */
/** Close the open pack; closing it without taking a card counts as a skipped pack (some friends count those) */
export const closePack = (save: SaveData): SaveData =>
  save.openPack ? { ...(save.openPack.taken.length === 0 ? bumpCounter(save, 'packsSkipped') : save), openPack: null } : save;

// ---------- friends ----------
/** A friend's rarity for prices and refunds: legends (your mum, your dad) are priced and sold like a rare. */
const offerRarity = (id: string): FriendRarity => (FRIEND_MAP[id].rarity === 'legend' ? 'rare' : (FRIEND_MAP[id].rarity as FriendRarity));
export const friendsFull = (save: SaveData) => save.friends.length >= runBalance(save).friends.slots;
/** A friend's rarity for offer odds (legends are their own tier) */
const oddsRarity = (id: string) => FRIEND_MAP[id].rarity;
/**
 * Offer odds for these candidate friends: first a rarity (balance → friends.rarityWeights is each rarity's share),
 * then any candidate of that rarity with the same chance. Rarities with no candidate drop out.
 */
export function friendOfferWeights(save: SaveData, cands: { id: string }[]): number[] {
  const w = runBalance(save).friends.rarityWeights;
  const n: Record<string, number> = {};
  for (const f of cands) n[oddsRarity(f.id)] = (n[oddsRarity(f.id)] ?? 0) + 1;
  return cands.map((f) => w[oddsRarity(f.id)] / n[oddsRarity(f.id)]);
}
/** Friends that can be offered: the ones you don't have (you can have each friend once). */
export const friendCandidates = (save: SaveData) => FRIENDS.filter((f) => !f.starter && !save.friends.includes(f.id));

/** Adds a friend you don't have (in a free slot, or in place of the one at `replaceIndex`). */
export function addFriend(save: SaveData, id: string, replaceIndex?: number): SaveData {
  if (!FRIEND_MAP[id] || FRIEND_MAP[id].starter || save.friends.includes(id)) return save;
  if (!friendsFull(save)) return syncFriendState({ ...save, friends: [...save.friends, id] });
  if (replaceIndex === undefined || replaceIndex < 0 || replaceIndex >= save.friends.length) return save;
  const friends = save.friends.slice();
  const out = friends[replaceIndex];
  if (FRIEND_MAP[out]?.starter) return save;
  friends[replaceIndex] = id;
  return syncFriendState({ ...save, friends });
}

/** Removing a friend gives back 🧠: the rarity's value. */
/** What an item sells for (Balatro: half its price, rounded down, at least 1 clout) */
export const itemSellValue = (save: SaveData, key: string) => Math.max(1, Math.floor(runBalance(save).shop.itemPrice[itemInfo(key).rarity] / 2));

/** Sell the item at `index` of your bag (shop): half its price in clout */
export function sellItem(save: SaveData, index: number): SaveData {
  const key = save.items[index];
  if (!key) return save;
  return { ...save, items: save.items.filter((_, i) => i !== index), clout: save.clout + itemSellValue(save, key) };
}

export const unfriendValue = (save: SaveData, id: string) => (FRIEND_MAP[id]?.starter ? 0 : runBalance(save).friends.unfriendValue[offerRarity(id)]);

export function unfriend(save: SaveData, id: string): SaveData {
  if (!save.friends.includes(id) || FRIEND_MAP[id]?.starter) return save;
  const what = friendHooks([id])[0]?.onUnfriend;
  let s: SaveData = syncFriendState({ ...save, friends: save.friends.filter((f) => f !== id), clout: save.clout + unfriendValue(save, id) });
  if (what?.kind === 'bossOff' && isBossNight(save.day)) s = notify({ ...s, bossOffDay: save.day }, id, 'No boss tonight');
  if (what?.kind === 'summon' && friendStateOf(save, id).nights >= what.afterNights) {
    // a random friend of that rarity you don't have takes the free slot
    const can = friendCandidates(s).filter((f) => f.rarity === what.rarity && f.id !== id);
    if (can.length) {
      const joined = pick(rngFor(save.seed, 'summon', save.day, id), can);
      s = notify(addFriend(s, joined.id), id, `${joined.avatar} ${joined.title} joined you`);
    }
  }
  return s;
}

export function reorderFriends(save: SaveData, order: string[]): SaveData {
  if (order.length !== save.friends.length || order.some((f) => !save.friends.includes(f))) return save;
  return { ...save, friends: order };
}

/** What changes if you take this offer/card: "now → after". */
export function describeChange(save: SaveData, kind: PackKind, key: string): { from: string; to: string } | null {
  const b = runBalance(save);
  if (kind === 'phone') {
    const u = UPGRADES.find((x) => x.id === key);
    if (!u) return null;
    const l = save.upgrades[u.id];
    // the first level just says what it does; after that, "now → next"
    return l === 0 ? null : { from: u.describe(l, b), to: u.describe(l + 1, b) };
  }
  if (kind === 'category') {
    // post upgrades say it all in their description (Seen / Like at the new level)
    if (key === GOING_VIRAL || parseCategory(key).action === 'post') return null;
    const { type, action } = parseCategory(key);
    const l = categoryLevel(save, type, action);
    const amt = perkAmount(b, action);
    return { from: `+${l * amt}`, to: `+${(l + 1) * amt}` };
  }
  return null;
}

// ---------- item grants (Friend Request, Upgrade Token…) ----------
/**
 * Random friends you don't have (Friend Requests odds, while you have room) or account upgrade levels, added to the save.
 * `repeats` (upgrades): the same upgrade can come up again. Returns what you got, as "avatar name" / "icon name · Lvl n/max" lines.
 */
export function applyGrant(save: SaveData, grant: import('./items').ItemGrant, rng: Rng): { save: SaveData; got: string[] } {
  const b = runBalance(save);
  const got: string[] = [];
  const taken = new Set<string>();
  let s = save;
  for (let i = 0; i < grant.count; i++) {
    if (grant.kind === 'friends') {
      const cands = friendCandidates(s);
      if (!cands.length || friendsFull(s)) break;
      const f = weightedPick(rng, cands, friendOfferWeights(s, cands));
      s = addFriend(s, f.id);
      got.push(`${f.avatar} ${f.title}`);
    } else {
      const cands = offeredUpgrades(b).filter((u) => s.upgrades[u.id] < upgradeMaxLevel(u.id, b) && (grant.repeats || !taken.has(u.id)));
      if (!cands.length) break;
      const u = pick(rng, cands);
      s = applyChoice(s, { kind: 'phone', key: u.id, icon: u.emoji, title: u.name, description: '' });
      taken.add(u.id);
      got.push(`${u.emoji} ${u.name} · ${levelLabel(s.upgrades[u.id], upgradeMaxLevel(u.id, b))}`);
    }
  }
  return { save: s, got };
}
