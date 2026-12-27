/**
 * Morning shop: a random selection each day (single offers + packs).
 * Offer kinds: Account upgrades (id 'phone': the vouchers) and category upgrades.
 * Packs (Balatro's): Boost. Open, see N cards, keep 1 or 2. Tiers: basic, Trending (more cards), Viral (keep 2).
 */
import { runBalance } from './locations';
import { FILTERS, rarityBonus, SEALS, SUITS } from './deck';
import { BASE, getBalance, roundPrice } from './balance';
import { TYPE_MAP } from './content';
import { buyCategoryPerk, buyUpgrade, categoryLevel, levelUpPosts, categoryPerkCost, PerkAction, UPGRADES, upgradeCost, upgradeMaxLevel, levelLabel, offeredUpgrades } from './economy';
import { roundOf } from './run';
import { pick, Rng, rngFor, weightedPick } from './rng';
import { PACK_KIND_INFO, PackKindId } from './packNames';
import { withGift } from './giftShop';
import { withFriendStage } from './friendShop';
import { PackOffer, SaveData, ShopOffer, ShopOfferKind, ShopState, TypeId, UpgradeId } from './types';

/** Kinds of cards (what a pack or an offer holds): the shop's offer kinds */
export type PackKind = ShopOfferKind;

/** What each kind is called in the UI ('phone' is the Account) */
export const KIND_LABEL: Record<PackKind, string> = { phone: 'Account', category: 'Boost' };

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
    id, name: title, icon, kind, size: t.size, picks: t.picks, baseCost: k.price * t.priceMult, weight: k.weight * t.weightMult,
  });
  return [tier(kind, name, T.basic), tier(`${kind}-trending`, `Trending ${name}`, T.trending), tier(`${kind}-viral`, `Viral ${name}`, T.viral)];
};

export const PACKS: PackDef[] = PACK_KIND_INFO.flatMap((k) => tiers(k.kind, k.name, k.icon));
export type PackTier = 'basic' | 'trending' | 'viral';
/** Tier of a pack, for its look (silver = Trending: more cards, gold = Viral: keep more) */
export const packTier = (p: Pick<PackDef, 'size' | 'picks'>): PackTier =>
  p.picks > BASE.packs.tiers.basic.picks ? 'viral' : p.size > BASE.packs.tiers.basic.size ? 'trending' : 'basic';
export const PACK_KINDS: PackKindId[] = PACK_KIND_INFO.map((k) => k.kind);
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
/** Does this kind of pack have any card to show you? (category levels) */
export function packKindAvailable(save: SaveData, kind: PackKind): boolean {
  if (kind === 'category') return categoryKeys(save).length > 0;
  return false;
}

/** Account upgrades come as vouchers, one a round (Balatro): never as offers or Account packs */
export const usesVouchers = (_save?: unknown) => true;
/** Vouchers offered each round (until its boss) */
export const VOUCHERS_PER_ROUND = 1;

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
  const open = SUITS.filter((t) => postLevel(save, t) < b.categoryPerk.maxLevel);
  return open.length ? [...open, GOING_VIRAL] : [];
}
const categoryWeight = (b: ReturnType<typeof getBalance>) => (k: string) => (k === GOING_VIRAL ? b.categoryPerk.goingViralWeight : 1);
const perkAmount = (b: ReturnType<typeof getBalance>, a: PerkAction) => (a === 'see' ? b.categoryPerk.seenPerLevel : b.categoryPerk.likePerLevel);

export function describeChoice(kind: PackKind, key: string, save: SaveData): Choice {
  const b = runBalance(save);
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
    // vouchers mode: account upgrades only as vouchers
    phone: usesVouchers(save) ? [] : phoneKeys(save),
    category: categoryKeys(save),
  };
  const kinds = Object.keys(pools) as ShopOfferKind[];
  const offers: ShopOffer[] = [];
  for (let i = 0; i < b.shop.offers; i++) {
    const avail = kinds.filter((k) => pools[k].length > 0);
    if (!avail.length) break;
    const kind = weightedPick(rng, avail, avail.map((k) => b.shop.offerKindWeights[k]));
    const key = pick(rng, pools[kind]);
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

/** A playable ad's prize: `n` different free offers like the shop's singles (no packs). */
export function prizeChoices(save: SaveData, key: string, n = runBalance(save).playables.winOffers): Choice[] {
  const b = runBalance(save);
  const rng = rngFor(save.seed, 'prize', save.day, key);
  const pools: Record<ShopOfferKind, string[]> = {
    phone: phoneKeys(save),
    category: categoryKeys(save),
  };
  const kinds = Object.keys(pools) as ShopOfferKind[];
  const out: Choice[] = [];
  while (out.length < n) {
    const avail = kinds.filter((k) => pools[k].length > 0 && b.shop.offerKindWeights[k] > 0);
    if (!avail.length) break;
    const kind = weightedPick(rng, avail, avail.map((k) => b.shop.offerKindWeights[k]));
    const key = pick(rng, pools[kind]);
    pools[kind] = pools[kind].filter((k) => k !== key);
    out.push(describeChoice(kind, key, save));
  }
  return out;
}

export function ensureShop(save: SaveData): SaveData {
  const s = ensureVouchers(save);
  // (a shop from before the stages gets its Friends stage, one from before the Gift its boxes)
  if (s.shop && s.shop.day === s.day) {
    const shop = withFriendStage(s, s.shop);
    return withGift(shop === s.shop ? s : { ...s, shop });
  }
  return withGift({ ...s, shop: withFriendStage(s, generateShop(s)) });
}

/** Vouchers mode: this round's account upgrade (rolled when a new round starts, after a boss; refreshing the shop doesn't change them) */
export function ensureVouchers(save: SaveData): SaveData {
  if (!usesVouchers(save)) return save;
  const round = roundOf(save.day);
  if (save.vouchers?.week === round) return save;
  const rng = rngFor(save.seed, 'vouchers', round);
  const keys = sample(rng, phoneKeys(save), VOUCHERS_PER_ROUND);
  return { ...save, vouchers: { week: round, offers: keys.map((key, i) => ({ id: `v${round}-${i}`, kind: 'phone' as const, key, sold: false })) } };
}

/** The voucher on offer: the round's, if you haven't bought it (bought: undefined, until after the boss) */
export const currentVoucher = (save: SaveData): ShopOffer | undefined => save.vouchers?.offers.find((o) => !o.sold);

/** Buy the round's voucher: its account upgrade level, for its price */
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
  const { type, action } = parseCategory(offer.key);
  if (categoryLevel(save, type, action) >= b.categoryPerk.maxLevel) return null;
  return categoryPerkCost(categoryLevel(save, type, action), b);
}

export function buyOffer(save: SaveData, offerId: string): SaveData {
  const offer = save.shop?.offers.find((o) => o.id === offerId);
  if (!offer || offer.sold) return save;
  let next = save;
  if (offer.kind === 'phone') next = buyUpgrade(save, offer.key as UpgradeId);
  else {
    const { type, action } = parseCategory(offer.key);
    next = buyCategoryPerk(save, type, action);
  }
  if (next === save) return save;
  return { ...next, shop: { ...next.shop!, offers: next.shop!.offers.map((o) => (o.id === offerId ? { ...o, sold: true } : o)) } };
}

/** Each refresh costs +step more than the last. */
export const rerollCost = (save: SaveData) => {
  const b = runBalance(save);
  const n = save.shop?.rerolls ?? 0;
  if (b.shop.free) return 0;
  return roundPrice(b.shop.rerollBase + b.shop.rerollStep * n, b);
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
  // Like Balatro: a refresh re-rolls only the offers; the packs (and the voucher) stay as they are.
  // Test difficulty: the packs too (to try them all quickly).
  const keepPacks = save.difficulty === 'test' ? undefined : save.shop.packs;
  // (the Friends stage and which stage is on screen stay)
  return { ...paid, shop: { ...save.shop, ...generateShop(paid, save.shop.rerolls + 1, keepPacks) } };
}

// ---------- packs ----------
export function packCost(save: SaveData, packId: string): number {
  const b = runBalance(save);
  return b.shop.free ? 0 : roundPrice(PACK_MAP[packId].baseCost * (1 + b.shop.packPriceGrowthPerNight * (save.day - 1)), b);
}

/** The cards inside a pack (keys of its kind), rolled with `rng`. */
export function packKeys(save: SaveData, pack: PackDef, rng: Rng): string[] {
  const b = runBalance(save);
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
export const PRIZE_PACK: PackDef = { id: 'prize', name: 'You won! Free offers', icon: '📦', kind: 'category', size: 5, picks: 2, baseCost: 0, weight: 0 };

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

/** Applies a pack card for free. */
export function applyChoice(save: SaveData, choice: Choice): SaveData {
  const free = { ...save, clout: save.clout + 1_000_000 };
  let next: SaveData;
  switch (choice.kind) {
    case 'phone':
      next = buyUpgrade(free, choice.key as UpgradeId);
      break;
    default: {
      if (choice.key === GOING_VIRAL) next = levelUpPosts(free, SUITS);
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

/** Pay for a pack and open it: its cards wait in `save.openPack` until you've picked or skipped. */
export function startPack(save: SaveData, offerId: string): SaveData {
  if (save.openPack) return save;
  const res = openPack(save, offerId);
  if (!res) return save;
  const offer = save.shop!.packs.find((p) => p.id === offerId)!;
  return { ...res.save, openPack: { id: offerId, pack: PACK_MAP[offer.packId], choices: res.choices, picksLeft: res.picks, taken: [] } };
}

/** Take a card from the open pack. The pack closes by itself after the last pick. */
export function pickFromPack(save: SaveData, key: string): SaveData {
  const op = save.openPack;
  if (!op || op.picksLeft <= 0 || op.taken.includes(key)) return save;
  const choice = op.choices.find((c) => c.key === key);
  if (!choice) return save;
  const next = applyChoice(save, choice);
  const left = op.picksLeft - 1;
  return { ...next, openPack: left <= 0 ? null : { ...op, picksLeft: left, taken: [...op.taken, key] } };
}

/**
 * What a post of your feed gives (the deck view's long-press info): its base Seen / Like range (its category,
 * the difficulty, category upgrades) and what its edition, filter and seal add, in words.
 */
export function postValues(save: SaveData, card: { type: TypeId; rarity: string; seal?: string; filter?: string; bonus?: number }): { seen: [number, number]; like: [number, number]; extras: string[] } {
  const b = runBalance(save);
  const def = TYPE_MAP[card.type];
  const m = b.rewards.positiveMult;
  const scale = (v: number) => (v > 0 ? Math.round(v * m) : Math.round(v * b.rewards.negativeMult));
  const upS = categoryLevel(save, card.type, 'see') * b.categoryPerk.seenPerLevel + (card.bonus ?? 0);
  const upL = categoryLevel(save, card.type, 'like') * b.categoryPerk.likePerLevel;
  // (always in this order, under the name and the Seen / Like line: rarity, filter, hashtag)
  const extras: string[] = [];
  if (card.rarity === 'rare' || card.rarity === 'trending' || card.rarity === 'viral') extras.push(`[post:${card.rarity}] ${rarityBonus(card.rarity, b)} in its hand`);
  if (card.filter && FILTERS[card.filter as keyof typeof FILTERS]) {
    const f = FILTERS[card.filter as keyof typeof FILTERS];
    extras.push(`${f.glyph} ${f.name}: ${f.text(b)}`);
  }
  if (card.seal && SEALS[card.seal as keyof typeof SEALS]) extras.push(`[tag:${card.seal}] ${SEALS[card.seal as keyof typeof SEALS].text(b)}`);
  return { seen: [scale(def.view[0]) + upS, scale(def.view[1]) + upS], like: [scale(def.like[0]) + upL, scale(def.like[1]) + upL], extras };
}

/** Skip / done: close the open pack (unpicked cards are lost). */
export const closePack = (save: SaveData): SaveData => (save.openPack ? { ...save, openPack: null } : save);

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
