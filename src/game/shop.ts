/**
 * The shop's rules that are not friends, objects or their packs (friendShop.ts, objectPack.ts): the voucher (an account
 * upgrade, one a round), what each upgrade card says and does, and a won playable ad's prize.
 */
import { runBalance } from './runBalance';
import { FILTERS, rarityBonus, SEALS, SUITS } from './deck';
import { getBalance } from './balance';
import { TYPE_MAP } from './content';
import { buyCategoryPerk, buyUpgrade, categoryLevel, levelUpPosts, PerkAction, UPGRADES, upgradeCost, upgradeMaxLevel, levelLabel, offeredUpgrades } from './economy';
import { roundOf } from './run';
import { pick, Rng, rngFor, weightedPick } from './rng';
import { withFriendStage } from './friendShop';
import { SaveData, ShopOffer, ShopOfferKind, TypeId, UpgradeId } from './types';
import { tr } from '../i18n';

/** Kinds of cards (what a pack or an offer holds): the shop's offer kinds */
export type PackKind = ShopOfferKind;

/** A pack's look and picks (the prize of a won playable ad) */
export interface PackDef {
  id: string;
  name: string;
  icon: string;
  kind: PackKind;
  size: number;
  picks: number;
}

export interface Choice {
  kind: PackKind;
  key: string;
  icon: string;
  title: string;
  description: string;
  rarity?: string;
}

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
/** The rare post upgrade: every good category +1 post level */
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
const perkAmount = (b: ReturnType<typeof getBalance>, a: PerkAction) => (a === 'see' ? b.categoryPerk.seenPerLevel : b.categoryPerk.likePerLevel);

export function describeChoice(kind: PackKind, key: string, save: SaveData): Choice {
  const b = runBalance(save);
  if (kind === 'phone') {
    const u = UPGRADES.find((x) => x.id === key)!;
    const lvl = save.upgrades[u.id];
    // "Reveal · Lvl 2/5": the level you would get
    return { kind, key, icon: u.emoji, title: `${u.name} · ${levelLabel(lvl + 1, upgradeMaxLevel(u.id, b))}`, description: u.describe(lvl + 1, b) };
  }
  if (key === GOING_VIRAL) return { kind, key, icon: '🔥', title: tr('Going Viral'), description: tr('Every good category: +1 post level'), rarity: 'rare' };
  const { type } = parseCategory(key);
  const t = TYPE_MAP[type];
  const next = postLevel(save, type) + 1;
  const cp = b.categoryPerk;
  return {
    kind,
    key,
    icon: t.icon,
    title: tr`${t.label} posts · Lvl ${next}`,
    // what every post of the category gives on top, at the new level
    description: `[type:${type}] [see] +${next * cp.seenPerLevel} [like] +${next * cp.likePerLevel} 🧠`,
  };
}

// ---------- the morning ----------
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
  // (a shop from an older version gets what it lacks)
  if (s.shop && s.shop.day === s.day) {
    const shop = withFriendStage(s, s.shop);
    return shop === s.shop ? s : { ...s, shop };
  }
  return { ...s, shop: withFriendStage(s, { day: s.day }) };
}

/** This round's account upgrade (rolled when a new round starts, after a boss; refreshing the shop doesn't change it). The one you left unbought doesn't come right back, unless it's the only one there is */
export function ensureVouchers(save: SaveData): SaveData {
  const round = roundOf(save.day);
  if (save.vouchers?.week === round) return save;
  const rng = rngFor(save.seed, 'vouchers', round);
  const all = phoneKeys(save);
  const others = all.filter((k) => !save.vouchers?.offers.some((o) => !o.sold && o.key === k));
  const keys = sample(rng, others.length ? others : all, VOUCHERS_PER_ROUND);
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

/** What a voucher costs: its upgrade's next level */
export const voucherCost = (save: SaveData, offer: ShopOffer): number => upgradeCost(offer.key as UpgradeId, save.upgrades[offer.key as UpgradeId], runBalance(save));

/** A won playable ad's prize, shown with the pack flow */
export const PRIZE_PACK: PackDef = { id: 'prize', name: tr('You won! Free offers'), icon: '📦', kind: 'category', size: 5, picks: 2 };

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

/** A prize being picked */
export interface OpenPack {
  /** a new id restarts the opening animation */
  id: string;
  pack: PackDef;
  choices: Choice[];
  picksLeft: number;
  taken: string[];
}

/**
 * What a post of your feed gives (the deck view's long-press info): its base Seen / Like range (its category
 * and category upgrades) and what its edition, filter and seal add, in words.
 */
export function postValues(save: SaveData, card: { type: TypeId; rarity: string; seal?: string; filter?: string; bonus?: number }): { seen: [number, number]; like: [number, number]; extras: string[] } {
  const b = runBalance(save);
  const def = TYPE_MAP[card.type];
  const upS = categoryLevel(save, card.type, 'see') * b.categoryPerk.seenPerLevel + (card.bonus ?? 0);
  const upL = categoryLevel(save, card.type, 'like') * b.categoryPerk.likePerLevel;
  // (always in this order, under the name and the Seen / Like line: rarity, filter, hashtag)
  const extras: string[] = [];
  if (card.rarity === 'rare' || card.rarity === 'trending' || card.rarity === 'viral') extras.push(tr`[post:${card.rarity}] ${rarityBonus(card.rarity, b)} in its hit`);
  if (card.filter && FILTERS[card.filter as keyof typeof FILTERS]) {
    const f = FILTERS[card.filter as keyof typeof FILTERS];
    extras.push(`${f.glyph} ${f.name}: ${f.text(b)}`);
  }
  if (card.seal && SEALS[card.seal as keyof typeof SEALS]) extras.push(`[tag:${card.seal}] ${SEALS[card.seal as keyof typeof SEALS].text(b)}`);
  return { seen: [def.view[0] + upS, def.view[1] + upS], like: [def.like[0] + upL, def.like[1] + upL], extras };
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
