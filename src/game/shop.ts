/**
 * The shop's rules that are not friends, objects or their packs (friendShop.ts, objectPack.ts): the voucher (a
 * subscription, one a round), changing the boss, what each upgrade card says and does, and a won playable ad's prize.
 */
import { runBalance } from './runBalance';
import { layerText, SUITS } from './deck';
import { getBalance, shopPrice } from './balance';
import { TYPE_MAP } from './content';
import { buyCategoryPerk, buyUpgrade, categoryLevel, levelUpPosts, PerkAction, stepName, STEPS, UPGRADE_MAP, upgradeCost, offeredUpgrades } from './economy';
import { bossFor, roundOf } from './run';
import { pick, Rng, rngFor, weightedPick } from './rng';
import { withFriendStage, withMoreSuggestions } from './friendShop';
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

const phoneKeys = (save: SaveData): UpgradeId[] => offeredUpgrades(save).map((u) => u.id);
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
    const u = UPGRADE_MAP[key as UpgradeId];
    // (the step you would get)
    const step = Math.min(STEPS, save.upgrades[u.id] + 1);
    return { kind, key, icon: u.emoji, title: stepName(u.id, step), description: u.describe(b, step) };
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

/** Your subscription's next step, for its price, and what it changes in the shop you're in */
function subscribe(save: SaveData, id: UpgradeId): SaveData {
  const had = runBalance(save).suggest.slots;
  const next = buyUpgrade(save, id);
  return next !== save && id === 'cards' ? withMoreSuggestions(next, had) : next;
}

/** This round's subscription (rolled when a new round starts, after a boss; refreshing the shop doesn't change it). The one you left unbought doesn't come right back, unless it's the only one there is */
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

/** Buy the round's voucher: its subscription's next step, for its price */
export function buyVoucher(save: SaveData, id: string): SaveData {
  const v = save.vouchers?.offers.find((o) => o.id === id);
  if (!v || v.sold) return save;
  const next = subscribe(save, v.key as UpgradeId);
  if (next === save) return save;
  return { ...next, vouchers: { ...save.vouchers!, offers: save.vouchers!.offers.map((o) => (o.id === id ? { ...o, sold: true } : o)) } };
}

/** What a voucher costs */
export const voucherCost = (save: SaveData): number => upgradeCost(runBalance(save));

// ---------- the Block Button ----------
/** What changing the boss costs */
export const changeBossCost = (save: SaveData): number => shopPrice(runBalance(save).subs.boss, runBalance(save));
/** Can the boss that comes next be changed (if you have the clout)? In the shop right before it: once a round, with Plus as often as you like */
export const canChangeBoss = (save: SaveData): boolean => !!save.upgrades.block && !!bossFor(save, save.day) && (save.upgrades.block >= STEPS || save.blocked?.round !== roundOf(save.day));
/** Pay, and another boss of its tier comes; the one you changed goes to the end of its order */
export function changeBoss(save: SaveData): SaveData {
  const cost = changeBossCost(save);
  if (!canChangeBoss(save) || save.clout < cost) return save;
  return { ...save, clout: save.clout - cost, blocked: { bosses: [...(save.blocked?.bosses ?? []), bossFor(save, save.day)!], round: roundOf(save.day) } };
}

/** A won playable ad's prize, shown with the pack flow */
export const PRIZE_PACK: PackDef = { id: 'prize', name: tr('You won! Free offers'), icon: '📦', kind: 'category', size: 5, picks: 2 };

/** Applies a pack card for free. */
export function applyChoice(save: SaveData, choice: Choice): SaveData {
  const free = { ...save, clout: save.clout + 1_000_000 };
  let next: SaveData;
  switch (choice.kind) {
    case 'phone':
      next = subscribe(free, choice.key as UpgradeId);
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
  for (const [kind, id] of [['post', card.rarity], ['filter', card.filter], ['tag', card.seal]] as const) {
    const text = id && layerText(kind, id, b);
    if (text) extras.push(text);
  }
  return { seen: [def.view[0] + upS, def.view[1] + upS], like: [def.like[0] + upL, def.like[1] + upL], extras };
}

/** What changes if you take this offer/card: "now → after" (null: its text says it all, like an account upgrade's). */
export function describeChange(save: SaveData, kind: PackKind, key: string): { from: string; to: string } | null {
  const b = runBalance(save);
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
