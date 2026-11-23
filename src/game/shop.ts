/**
 * Morning shop: a random selection each day (single offers of any kind + packs).
 * Kinds: Account upgrades (id 'phone'), feed tweaks, category upgrades, friends, items.
 * Packs: open, see N cards, keep 1 or 2. Tiers: basic, Trending (more cards), Viral (keep 2).
 */
import { APP_MAP, appLevel, appMaxLevel, resolveApps, sum } from './apps';
import { runBalance } from './locations';
import { FRIEND_MAP, friendHooks, friendMaxLevel, FRIENDS, friendText } from './friends';
import { addItem, GOOD_TYPES, itemInfo, itemKeysFor, itemWeight } from './items';
import { BASE, getBalance, roundPrice } from './balance';
import { TYPE_MAP, TYPES } from './content';
import { buyCategoryPerk, buyUpgrade, categoryLevel, levelUpPosts, categoryPerkCost, PerkAction, shiftTypeBias, typeBiasStepCost, UPGRADES, upgradeCost, upgradeMaxLevel, levelLabel } from './economy';
import { isBossNight, weekOf } from './run';
import { pick, Rng, rngFor, weightedPick } from './rng';
import { PACK_KIND_INFO } from './packNames';
import { bumpCounter, countersOf, friendStateOf, syncFriendState } from './runInfo';
import { AppRarity, PackOffer, SaveData, ShopOffer, ShopOfferKind, ShopState, TypeId, UpgradeId } from './types';

export type PackKind = ShopOfferKind;

/** What each kind is called in the UI ('phone' is the Account) */
export const KIND_LABEL: Record<PackKind, string> = { phone: 'Account', feed: 'Feed', category: 'Boost', friends: 'Friend', items: 'Item' };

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
const tiers = (kind: PackKind, name: string, icon: string): PackDef[] => {
  const k = BASE.packs.kinds[kind];
  const T = BASE.packs.tiers;
  const tier = (id: string, title: string, t: (typeof T)['basic']): PackDef => ({
    id, name: title, icon, kind, size: t.size, picks: t.picks, baseCost: k.price * t.priceMult, weight: k.weight * t.weightMult,
  });
  return [tier(kind, name, T.basic), tier(`${kind}-trending`, `Trending ${name}`, T.trending), tier(`${kind}-viral`, `Viral ${name}`, T.viral)];
};

export const PACKS: PackDef[] = PACK_KIND_INFO.flatMap((k) => tiers(k.kind, k.name, k.icon));
export type PackTier = 'basic' | 'trending' | 'viral';
/** Tier of a pack, for its look (silver = Trending: more cards, gold = Viral: keep more) */
export const packTier = (p: Pick<PackDef, 'size' | 'picks'>): PackTier =>
  p.picks > BASE.packs.tiers.basic.picks ? 'viral' : p.size > BASE.packs.tiers.basic.size ? 'trending' : 'basic';
export const PACK_KINDS: PackKind[] = ['friends', 'phone', 'feed', 'category', 'items'];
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
  return b.packs.kinds[p.kind].weight * b.packs.tiers[tierId].weightMult;
};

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

/** Categories that are bad for you: the shop only offers "Show less" for them */
const NEGATIVE: TypeId[] = TYPES.filter((t) => !t.positive && t.id !== 'ads').map((t) => t.id);

function phoneKeys(save: SaveData): UpgradeId[] {
  const b = runBalance(save);
  return UPGRADES.filter((u) => save.upgrades[u.id] < upgradeMaxLevel(u.id, b)).map((u) => u.id);
}
function feedKeys(save: SaveData): string[] {
  const b = runBalance(save);
  const out: string[] = [];
  for (const t of TYPES) {
    if (t.id === 'ads') continue;
    const lvl = save.typeBias[t.id];
    // [Category] Trends: only "more", only good categories (no "less" for now)
    if (lvl < b.typeBias.maxLevel && !NEGATIVE.includes(t.id)) out.push(`${t.id}:1`);
  }
  return out;
}
const feedWeight = (key: string) => {
  const [type, dir] = key.split(':');
  const neg = NEGATIVE.includes(type as TypeId);
  const w = BASE.shop.feedOfferWeights;
  return dir === '1' ? w.more : neg ? w.lessBad : w.lessGood; // mostly "more good stuff" / "less bad stuff"
};
/** Category upgrade keys are `${type}:see` or `${type}:like` (good categories only). */
/** The Boost pack's rare card: every good category +1 post level */
export const GOING_VIRAL = 'viral';
/** Category keys: `pets` (a post upgrade: Seen + Like + Share), `viral` (all of them); old `pets:see` / `pets:like` */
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
  const b = runBalance(save);
  if (kind === 'items') {
    const it = itemInfo(key);
    return { kind, key, icon: it.icon, title: it.name, description: it.description, rarity: it.rarity };
  }
  if (kind === 'friends') {
    const f = FRIEND_MAP[key];
    // a friend you already have comes as a level up
    const owned = save.friends.includes(key);
    const next = owned ? friendLevel(save, key) + 1 : 1;
    return { kind, key, icon: f.avatar, title: owned ? `${f.title} · ${levelLabel(next, friendMaxLevel(key))}` : f.title, description: friendText(f, next), rarity: f.rarity };
  }
  if (kind === 'phone') {
    const u = UPGRADES.find((x) => x.id === key)!;
    const lvl = save.upgrades[u.id];
    // "Ad Blocker · Lvl 2/5": the level you'd get
    return { kind, key, icon: u.emoji, title: `${u.name} · ${levelLabel(lvl + 1, upgradeMaxLevel(u.id, b))}`, description: u.describe(lvl + 1, b) };
  }
  if (kind === 'feed') {
    const [type, dir] = key.split(':') as [TypeId, string];
    const t = TYPE_MAP[type];
    return dir === '1'
      ? { kind, key, icon: t.icon, title: `${t.label} Trend`, description: `[type:${type}] shows up +${Math.round(b.typeBias.stepPct * 100)}% for the rest of the run (stacks)` }
      : { kind, key, icon: t.icon, title: `Show less ${t.label}`, description: `Frequency −${Math.round(b.typeBias.stepPct * 100)}%` };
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
    description: `[type:${type}] [see] +${next * cp.seenPerLevel} [like] +${next * cp.likePerLevel} [share] +${next * cp.sharePerLevel} 🧠`,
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
    feed: feedKeys(save),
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
      kind === 'feed'
        ? weightedPick(rng, pools.feed, pools.feed.map(feedWeight))
        : kind === 'items'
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
    packs = sample(prng, PACKS.filter((p) => packWeight(p, b) > 0 && !(usesVouchers(save) && p.kind === 'phone')), b.shop.packOffers, (p) => packWeight(p, b)).map((p, i) => ({ id: `pack-${save.day}-${rerolls}-${i}`, packId: p.id, sold: false }));
  }
  return { day: save.day, rerolls, offers, packs };
}

/**
 * A playable ad's prize: `n` different free offers like the shop's singles (no packs).
 * Friends only when there's room for them (or as a level up), so any card can be taken as is.
 */
export function prizeChoices(save: SaveData, key: string, n = runBalance(save).playables.winOffers): Choice[] {
  const b = runBalance(save);
  const rng = rngFor(save.seed, 'prize', save.day, key);
  const pools: Record<ShopOfferKind, string[]> = {
    phone: phoneKeys(save),
    feed: feedKeys(save),
    category: categoryKeys(save),
    friends: friendCandidates(save)
      .filter((f) => save.friends.includes(f.id) || !friendsFull(save))
      .map((f) => f.id),
    items: itemKeysFor(save),
  };
  const kinds = Object.keys(pools) as ShopOfferKind[];
  const out: Choice[] = [];
  while (out.length < n) {
    const avail = kinds.filter((k) => pools[k].length > 0 && b.shop.offerKindWeights[k] > 0);
    if (!avail.length) break;
    const kind = weightedPick(rng, avail, avail.map((k) => b.shop.offerKindWeights[k]));
    const key =
      kind === 'feed'
        ? weightedPick(rng, pools.feed, pools.feed.map(feedWeight))
        : kind === 'items'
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
  if (s.demo?.shop && s.demo.shop.day === s.day) return { ...s, shop: s.demo.shop };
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
  if (offer.kind === 'feed') {
    const [type, dir] = offer.key.split(':');
    return typeBiasStepCost(save, type as TypeId, Number(dir) as 1 | -1);
  }
  if (offer.kind === 'friends') return friendsFull(save) && !save.friends.includes(offer.key) ? null : b.shop.free ? 0 : roundPrice(b.shop.friendPrice[offerRarity(offer.key)], b);
  if (offer.kind === 'items') return b.shop.free ? 0 : roundPrice(b.shop.itemPrice[itemInfo(offer.key).rarity], b);
  const { type, action } = parseCategory(offer.key);
  if (categoryLevel(save, type, action) >= b.categoryPerk.maxLevel) return null;
  return categoryPerkCost(categoryLevel(save, type, action), b);
}

export function buyOffer(save: SaveData, offerId: string): SaveData {
  const offer = save.shop?.offers.find((o) => o.id === offerId);
  if (!offer || offer.sold) return save;
  let next = save;
  if (offer.kind === 'phone') next = buyUpgrade(save, offer.key as UpgradeId);
  else if (offer.kind === 'feed') {
    const [type, dir] = offer.key.split(':');
    next = shiftTypeBias(save, type as TypeId, Number(dir) as 1 | -1);
  } else if (offer.kind === 'friends' || offer.kind === 'items') {
    const c = offerCost(save, offer);
    if (c === null || save.dopamine < c) return save;
    const paid = { ...save, dopamine: save.dopamine - c };
    next = offer.kind === 'friends' ? addFriend(paid, offer.key) : addItem(paid, offer.key);
    if (next === paid) return save; // couldn't add / level up: don't charge
  } else {
    const { type, action } = parseCategory(offer.key);
    next = buyCategoryPerk(save, type, action);
  }
  if (next === save) return save;
  return { ...next, shop: { ...next.shop!, offers: next.shop!.offers.map((o) => (o.id === offerId ? { ...o, sold: true } : o)) } };
}

/** Free refreshes every morning (from friends / apps that say so) */
export const freeRefreshes = (save: SaveData) => sum([...resolveApps(save.apps, save.appLevels), ...friendHooks(save.friends, save.friendLevels)], 'freeRefreshes');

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
  if (!save.shop || save.dopamine < c || refreshesLeft(save) <= 0) return save;
  const paid = { ...save, dopamine: save.dopamine - c };
  // Like Balatro: a refresh re-rolls only the offers; the packs (and this week's vouchers) stay as they are
  return { ...bumpCounter(paid, 'refreshes'), shop: generateShop(paid, save.shop.rerolls + 1, save.shop.packs) };
}

// ---------- packs ----------
export function packCost(save: SaveData, packId: string): number {
  const b = runBalance(save);
  if (PACK_MAP[packId].kind === 'category' && friendHooks(save.friends, save.friendLevels).some((h) => h.freeBoostPacks)) return 0;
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
  if (pack.kind === 'phone') return sample(rng, phoneKeys(save), pack.size);
  if (pack.kind === 'feed') return sample(rng, feedKeys(save), pack.size, feedWeight);
  // the Item pack offers the same items, with the same odds, as single item offers
  if (pack.kind === 'items') return sample(rng, itemKeysFor(save), pack.size, (k) => itemWeight(k, b));
  return sample(rng, categoryKeys(save), pack.size, categoryWeight(b));
}

/** A free pack (won at night: shares, likes, events): its cards, ready to open. Same contents and odds as the shop's. */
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
  if (save.dopamine < cost) return null;
  const keys = packKeys(save, pack, rngFor(save.seed, 'pack', offerId, save.shop!.rerolls));
  const paid: SaveData = {
    ...save,
    dopamine: save.dopamine - cost,
    shop: { ...save.shop!, packs: save.shop!.packs.map((p) => (p.id === offerId ? { ...p, sold: true } : p)) },
  };
  return { save: paid, choices: keys.map((k) => describeChoice(pack.kind, k, save)), picks: Math.min(pack.picks, keys.length) };
}

/** Applies a pack card for free. For friends, `replaceIndex` is required when you already have 5. */
export function applyChoice(save: SaveData, choice: Choice, replaceIndex?: number): SaveData {
  const free = { ...save, dopamine: save.dopamine + 1_000_000 };
  let next: SaveData;
  switch (choice.kind) {
    case 'friends':
      return addFriend(save, choice.key, replaceIndex);
    case 'items':
      return addItem(save, choice.key);
    case 'phone':
      next = buyUpgrade(free, choice.key as UpgradeId);
      break;
    case 'feed': {
      const [type, dir] = choice.key.split(':');
      next = shiftTypeBias(free, type as TypeId, Number(dir) as 1 | -1);
      break;
    }
    default: {
      if (choice.key === GOING_VIRAL) next = levelUpPosts(free, GOOD_TYPES);
      else {
        const { type, action } = parseCategory(choice.key);
        next = action === 'post' ? levelUpPosts(free, [type]) : buyCategoryPerk(free, type, action);
      }
    }
  }
  return { ...next, dopamine: save.dopamine };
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
function packOpened(save: SaveData, key: string): SaveData {
  let s = save;
  friendHooks(save.friends, save.friendLevels).forEach((h, i) => {
    if (h.packItemChance && rngFor(save.seed, 'pack-item', save.day, key, i)() < h.packItemChance) s = addItem(s, pick(rngFor(save.seed, 'pack-item-key', save.day, key, i), itemKeysFor(s)));
  });
  return s;
}
/** Pay for a pack and open it: its cards wait in `save.openPack` until you've picked or skipped. */
export function startPack(save: SaveData, offerId: string): SaveData {
  if (save.openPack) return save;
  const res = openPack(save, offerId);
  if (!res) return save;
  const offer = save.shop!.packs.find((p) => p.id === offerId)!;
  return { ...packOpened(res.save, offerId), openPack: { id: offerId, pack: PACK_MAP[offer.packId], choices: res.choices, picksLeft: res.picks, taken: [] } };
}

/** Take a card from the open pack. The pack closes by itself after the last pick. */
export function pickFromPack(save: SaveData, key: string, replaceIndex?: number): SaveData {
  const op = save.openPack;
  if (!op || op.picksLeft <= 0 || op.taken.includes(key)) return save;
  const choice = op.choices.find((c) => c.key === key);
  if (!choice) return save;
  const next = applyChoice(save, choice, replaceIndex);
  if (choice.kind === 'friends' && next.friends === save.friends && next.friendLevels === save.friendLevels) return save; // friend couldn't be added / levelled
  const left = op.picksLeft - 1;
  return { ...next, openPack: left <= 0 ? null : { ...op, picksLeft: left, taken: [...op.taken, key] } };
}

/** Skip / done: close the open pack (unpicked cards are lost). */
/** Close the open pack; closing it without taking a card counts as a skipped pack (some friends count those) */
export const closePack = (save: SaveData): SaveData =>
  save.openPack ? { ...(save.openPack.taken.length === 0 ? bumpCounter(save, 'packsSkipped') : save), openPack: null } : save;

// ---------- apps ----------
export const appsFull = (save: SaveData) => save.apps.length >= runBalance(save).apps.slots;

/** Installs an app; an app you already have levels up instead (no slot needed). */
export function installApp(save: SaveData, appId: string, replaceIndex?: number): SaveData {
  if (!APP_MAP[appId]) return save;
  if (save.apps.includes(appId)) {
    const lvl = appLevel(save.appLevels, appId);
    if (lvl >= appMaxLevel(appId)) return save;
    return { ...save, appLevels: { ...save.appLevels, [appId]: lvl + 1 } };
  }
  if (!appsFull(save)) return { ...save, apps: [...save.apps, appId] };
  if (replaceIndex === undefined || replaceIndex < 0 || replaceIndex >= save.apps.length) return save;
  const apps = save.apps.slice();
  const out = apps[replaceIndex];
  apps[replaceIndex] = appId;
  return { ...save, apps, appLevels: withoutLevel(save.appLevels, out) };
}

/** Uninstalling gives back 🧠: the rarity's value × the app's level. */
export const sellValue = (save: SaveData, appId: string) => runBalance(save).apps.sellValue[APP_MAP[appId].rarity] * appLevel(save.appLevels, appId);

export function uninstallApp(save: SaveData, appId: string): SaveData {
  if (!save.apps.includes(appId)) return save;
  return { ...save, apps: save.apps.filter((a) => a !== appId), appLevels: withoutLevel(save.appLevels, appId), dopamine: save.dopamine + sellValue(save, appId) };
}

export function reorderApps(save: SaveData, order: string[]): SaveData {
  if (order.length !== save.apps.length || order.some((a) => !save.apps.includes(a))) return save;
  return { ...save, apps: order };
}

// ---------- friends ----------
/** A friend's rarity for prices and refunds: legends (your mum, your dad) are priced and sold like a rare. */
const offerRarity = (id: string): AppRarity => (FRIEND_MAP[id].rarity === 'legend' ? 'rare' : (FRIEND_MAP[id].rarity as AppRarity));
export const friendsFull = (save: SaveData) => save.friends.length >= runBalance(save).friends.slots;
export const friendLevel = (save: Pick<SaveData, 'friendLevels'>, id: string) => save.friendLevels?.[id] ?? 1;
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
/** Friends that can be offered: ones you don't have, and ones you have that can still level up. */
export const friendCandidates = (save: SaveData) =>
  FRIENDS.filter((f) => !f.starter && (!save.friends.includes(f.id) || friendLevel(save, f.id) < friendMaxLevel(f.id)));

/** Adds a friend; a friend you already have levels up instead (no slot needed). */
export function addFriend(save: SaveData, id: string, replaceIndex?: number): SaveData {
  if (!FRIEND_MAP[id] || FRIEND_MAP[id].starter) return save;
  if (save.friends.includes(id)) {
    const lvl = friendLevel(save, id);
    if (lvl >= friendMaxLevel(id)) return save;
    return { ...save, friendLevels: { ...save.friendLevels, [id]: lvl + 1 } };
  }
  if (!friendsFull(save)) return syncFriendState({ ...save, friends: [...save.friends, id] });
  if (replaceIndex === undefined || replaceIndex < 0 || replaceIndex >= save.friends.length) return save;
  const friends = save.friends.slice();
  const out = friends[replaceIndex];
  if (FRIEND_MAP[out]?.starter) return save;
  friends[replaceIndex] = id;
  return syncFriendState({ ...save, friends, friendLevels: withoutLevel(save.friendLevels, out) });
}
const withoutLevel = (levels: Record<string, number> | undefined, id: string) => {
  const { [id]: _gone, ...rest } = levels ?? {};
  return rest;
};

/** Removing a friend gives back 🧠: the rarity's value × the friend's level. */
export const unfriendValue = (save: SaveData, id: string) => FRIEND_MAP[id]?.starter ? 0 : runBalance(save).friends.unfriendValue[offerRarity(id)] * friendLevel(save, id);

export function unfriend(save: SaveData, id: string): SaveData {
  if (!save.friends.includes(id) || FRIEND_MAP[id]?.starter) return save;
  const what = friendHooks([id], save.friendLevels)[0]?.onUnfriend;
  let s: SaveData = syncFriendState({ ...save, friends: save.friends.filter((f) => f !== id), friendLevels: withoutLevel(save.friendLevels, id), dopamine: save.dopamine + unfriendValue(save, id) });
  if (what?.kind === 'bossOff' && isBossNight(save.day)) s = { ...s, bossOffDay: save.day };
  if (what?.kind === 'clone' && friendStateOf(save, id).nights >= what.afterNights) {
    // the clone: another copy of a random friend you have, i.e. +1 level (if one can still level up)
    const can = s.friends.filter((f) => friendLevel(s, f) < friendMaxLevel(f));
    if (can.length) s = addFriend(s, pick(rngFor(save.seed, 'ghost', save.day, s.friends.length), can));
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
  if (kind === 'feed') {
    const [type, dir] = key.split(':');
    const l = save.typeBias[type as TypeId];
    const pct = (lv: number) => {
      const v = Math.round(lv * b.typeBias.stepPct * 100);
      return v === 0 ? '0%' : `${v > 0 ? '+' : '−'}${Math.abs(v)}%`;
    };
    return { from: pct(l), to: pct(l + Number(dir)) };
  }
  if (kind === 'category') {
    // post upgrades say it all in their description (Seen / Like / Share at the new level)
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
 * Random friends (Friend Requests odds; a friend you have levels up) or account upgrade levels, added to the save.
 * `repeats`: the same one can come up again (another level). Returns what you got, as "avatar name · Lvl n/max" lines.
 */
export function applyGrant(save: SaveData, grant: import('./items').ItemGrant, rng: Rng): { save: SaveData; got: string[] } {
  const b = runBalance(save);
  const got: string[] = [];
  const taken = new Set<string>();
  let s = save;
  for (let i = 0; i < grant.count; i++) {
    if (grant.kind === 'friends') {
      const cands = friendCandidates(s).filter((f) => grant.repeats || !taken.has(f.id));
      if (!cands.length) break;
      const f = weightedPick(rng, cands, friendOfferWeights(s, cands));
      s = addFriend(s, f.id);
      taken.add(f.id);
      got.push(`${f.avatar} ${f.title} · ${levelLabel(friendLevel(s, f.id), friendMaxLevel(f.id))}`);
    } else {
      const cands = UPGRADES.filter((u) => s.upgrades[u.id] < upgradeMaxLevel(u.id, b) && (grant.repeats || !taken.has(u.id)));
      if (!cands.length) break;
      const u = pick(rng, cands);
      s = applyChoice(s, { kind: 'phone', key: u.id, icon: u.emoji, title: u.name, description: '' });
      taken.add(u.id);
      got.push(`${u.emoji} ${u.name} · ${levelLabel(s.upgrades[u.id], upgradeMaxLevel(u.id, b))}`);
    }
  }
  return { save: s, got };
}
