/**
 * Items: one-use consumables. You get them from item offers, Item packs or skip rewards,
 * carry up to `items.slots`, and use them during a night from the 🎒 button.
 * Every item is a list of event actions (events.ts), grouped by what it affects:
 *
 *   battery   Power Bank, Fast Charger
 *   sleep     Espresso Shot, Energy Drink
 *   charges   Like Coupon, Report Pass, Bookmark, Share Pass          (tonight)
 *   dopamine  Double Down: doubles tonight's 🧠 so far (capped)
 *   value     [Category] Hype: + Seen 🧠 on that category              (tonight)
 *   frequency [Category] Spotlight / Mute: shows up more / less        (tonight)
 *   upgrade   [Category] Level Up: + Seen upgrade level                (rest of the run)
 *   post      [Category] Post / Rare … / Viral …: makes a post of that category and puts it on screen
 *             right now, like showing a saved post (the one you were on is pushed down)
 *
 * Keys with a parameter: `hype:pets`, `spotlight:food`, `mute:news`, `levelup:travel`, `post:pets`,
 * `rarepost:memes`, `viralpost:food`.
 */
import { Balance, BASE, getBalance } from './balance';
import { runBalance } from './locations';
import { TYPE_MAP, TYPES } from './content';
import type { Action } from './events';
import { AppRarity, NightBuff, Rarity, SaveData, TypeId } from './types';

export type ItemFamily = 'battery' | 'sleep' | 'charges' | 'dopamine' | 'value' | 'frequency' | 'upgrade' | 'post' | 'gift';
export const ITEM_FAMILIES: { id: ItemFamily; label: string }[] = [
  { id: 'battery', label: 'Battery' },
  { id: 'sleep', label: 'Sleepiness' },
  { id: 'charges', label: 'Charges (tonight)' },
  { id: 'dopamine', label: 'Dopamine' },
  { id: 'value', label: 'Category value (tonight)' },
  { id: 'frequency', label: 'Category frequency (tonight)' },
  { id: 'upgrade', label: 'Category upgrade (rest of the run)' },
  { id: 'post', label: 'Make a post' },
  { id: 'gift', label: 'Free packs' },
];

export interface ItemInfo {
  key: string;
  icon: string;
  name: string;
  /** Token text: [type:x] [+N] … */
  description: string;
  rarity: AppRarity;
  family: ItemFamily;
}

interface ItemDef {
  id: string;
  family: ItemFamily;
  rarity: AppRarity;
  icon: string | ((t: TypeId) => string);
  name: (t?: TypeId) => string;
  description: (b: Balance, t?: TypeId) => string;
  actions: (b: Balance, t?: TypeId) => Action[];
  /** Categories it can target (none = no parameter) */
  types?: TypeId[];
  /** Post makers: the rarity of the post it makes (the engine puts it on screen) */
  makes?: Rarity;
}

export const GOOD_TYPES = TYPES.filter((t) => t.positive).map((t) => t.id);
/** Every category but ads (ads have the Ad Blocker) */
const MUTABLE = TYPES.filter((t) => t.id !== 'ads').map((t) => t.id);
const label = (t?: TypeId) => (t ? TYPE_MAP[t].label : '');
const pct = (m: number) => Math.round(Math.abs(m - 1) * 100);

// Amounts live in balance.ts → items.
const DEFS: ItemDef[] = [
  // battery
  { id: 'powerbank', family: 'battery', rarity: 'common', icon: '🔋', name: () => 'Power Bank', description: (b) => `+${b.items.powerBankBatteryPct}% battery right now`, actions: (b) => [{ kind: 'battery', pct: b.items.powerBankBatteryPct }] },
  { id: 'charger', family: 'battery', rarity: 'uncommon', icon: '🔌', name: () => 'Fast Charger', description: (b) => `+${b.items.fastChargerBatteryPct}% battery right now`, actions: (b) => [{ kind: 'battery', pct: b.items.fastChargerBatteryPct }] },
  // sleepiness
  { id: 'espresso', family: 'sleep', rarity: 'common', icon: '☕', name: () => 'Espresso Shot', description: (b) => `−${b.items.espressoSleep}% sleepiness right now`, actions: (b) => [{ kind: 'sleep', amount: -b.items.espressoSleep }] },
  { id: 'energydrink', family: 'sleep', rarity: 'uncommon', icon: '🥤', name: () => 'Energy Drink', description: (b) => `−${b.items.energyDrinkSleep}% sleepiness right now`, actions: (b) => [{ kind: 'sleep', amount: -b.items.energyDrinkSleep }] },
  // charges
  { id: 'likecoupon', family: 'charges', rarity: 'common', icon: '❤️', name: () => 'Like Coupon', description: (b) => `+${b.items.likeCouponLikes} [icon:heart] tonight`, actions: (b) => [{ kind: 'charges', charge: 'likes', amount: b.items.likeCouponLikes }] },
  { id: 'reportpass', family: 'charges', rarity: 'common', icon: '🚩', name: () => 'Report Pass', description: (b) => `+${b.items.reportPassReports} [icon:flag] tonight`, actions: (b) => [{ kind: 'charges', charge: 'reports', amount: b.items.reportPassReports }] },
  { id: 'bookmark', family: 'charges', rarity: 'uncommon', icon: '🔖', name: () => 'Bookmark', description: (b) => `+${b.items.bookmarkSaves} [icon:bookmark] tonight`, actions: (b) => [{ kind: 'charges', charge: 'saves', amount: b.items.bookmarkSaves }] },
  { id: 'sharepass', family: 'charges', rarity: 'uncommon', icon: '📤', name: () => 'Share Pass', description: (b) => `+${b.items.sharePassShares} [icon:share] tonight`, actions: (b) => [{ kind: 'charges', charge: 'shares', amount: b.items.sharePassShares }] },
  // dopamine
  { id: 'doubledown', family: 'dopamine', rarity: 'uncommon', icon: '🎰', name: () => 'Double Down', description: (b) => `Doubles the 🧠 you've earned tonight (max [+${b.items.doubleDownMax}])`, actions: (b) => [{ kind: 'doubleEarned', max: b.items.doubleDownMax }] },
  // category value (tonight)
  { id: 'hype', family: 'value', rarity: 'uncommon', types: GOOD_TYPES, icon: (t) => TYPE_MAP[t].icon, name: (t) => `${label(t)} Hype`, description: (b, t) => `[see] [type:${t}] [+${b.items.hypeSeenAdd}] tonight`, actions: (b, t) => [{ kind: 'buff', type: t!, seenAdd: b.items.hypeSeenAdd }] },
  { id: 'teaser', family: 'value', rarity: 'uncommon', types: GOOD_TYPES, icon: () => '⏭️', name: (t) => `${label(t)} Teaser`, description: (b, t) => `Next [both] [type:${t}] post: [mult:${b.items.teaserMult}]`, actions: (b, t) => [{ kind: 'combo', type: t!, mult: b.items.teaserMult, window: 1, untilHit: true, emoji: '⏭️' }] },
  // category frequency (tonight)
  { id: 'spotlight', family: 'frequency', rarity: 'uncommon', types: GOOD_TYPES, icon: () => '🔦', name: (t) => `${label(t)} Spotlight`, description: (b, t) => `[type:${t}] +${pct(b.items.spotlightMult)}% frequency tonight`, actions: (b, t) => [{ kind: 'feedTonight', type: t!, mult: b.items.spotlightMult }] },
  { id: 'mute', family: 'frequency', rarity: 'common', types: MUTABLE, icon: () => '🔇', name: (t) => `Mute ${label(t)}`, description: (b, t) => `[type:${t}] −${pct(b.items.muteMult)}% frequency tonight`, actions: (b, t) => [{ kind: 'feedTonight', type: t!, mult: b.items.muteMult }] },
  // category upgrade (run)
  // make a post (the engine generates it and shows it now, like a saved post)
  { id: 'post', family: 'post', rarity: 'common', types: GOOD_TYPES, makes: 'common', icon: (t) => TYPE_MAP[t].icon, name: (t) => `${label(t)} Post`, description: (_b, t) => `Puts a new [type:${t}] post on screen right now`, actions: () => [] },
  { id: 'rarepost', family: 'post', rarity: 'uncommon', types: GOOD_TYPES, makes: 'rare', icon: () => '✨', name: (t) => `Rare ${label(t)} Post`, description: (b, t) => `Puts a new rare [type:${t}] post on screen right now ([mult:${b.rarity.rareMult}])`, actions: () => [] },
  { id: 'viralpost', family: 'post', rarity: 'rare', types: GOOD_TYPES, makes: 'viral', icon: () => '🔥', name: (t) => `Viral ${label(t)} Post`, description: (b, t) => `Puts a new viral [type:${t}] post on screen right now ([mult:${b.rarity.viralMult}])`, actions: () => [] },
  // free packs: open right away, like a pack from the shop
  { id: 'itempack', family: 'gift', rarity: 'uncommon', icon: '🎒', name: () => 'Free Item Pack', description: () => 'Opens a free Item Pack right now', actions: () => [{ kind: 'pack', packId: 'items' }] },
  { id: 'friendpack', family: 'gift', rarity: 'rare', icon: '🫂', name: () => 'Free Friend Requests', description: () => 'Opens a free Friend Requests pack right now', actions: () => [{ kind: 'pack', packId: 'friends' }] },
  { id: 'levelup', family: 'upgrade', rarity: 'rare', types: GOOD_TYPES, icon: () => '⬆️', name: (t) => `${label(t)} Level Up`, description: (b, t) => `[see] [type:${t}] +${b.items.levelUpLevels} upgrade level (rest of the run)`, actions: (b, t) => [{ kind: 'categoryLevel', type: t!, action: 'see', amount: b.items.levelUpLevels }] },
];
const DEF_MAP = Object.fromEntries(DEFS.map((d) => [d.id, d])) as Record<string, ItemDef>;

function parse(key: string): { def: ItemDef; type?: TypeId } | null {
  const [id, param] = String(key).split(':');
  const def = DEF_MAP[id];
  if (!def) return null;
  if (!def.types) return param === undefined ? { def } : null;
  return def.types.includes(param as TypeId) ? { def, type: param as TypeId } : null;
}

/** Is this a real item key? (old saves may carry retired ones, like tag boosts) */
export const isItemKey = (key: string) => parse(key) !== null;

/** Every item shows the same icon (the bag, drawn as a line icon) for now: names tell them apart */
export const ITEM_ICON = '🎒';

export function itemInfo(key: string, b: Balance = BASE): ItemInfo {
  const p = parse(key);
  if (!p) return { key, icon: ITEM_ICON, name: key, description: key, rarity: 'common', family: 'charges' };
  const { def, type } = p;
  return {
    key,
    // (each def keeps its own emoji in `icon` for later; the UI shows the item icon for all)
    icon: ITEM_ICON,
    name: def.name(type),
    description: def.description(b, type),
    rarity: def.rarity,
    family: def.family,
  };
}

/** A post maker: the post it makes (null for every other item). */
export function itemPost(key: string): { type: TypeId; rarity: Rarity } | null {
  const p = parse(key);
  return p?.def.makes && p.type ? { type: p.type, rarity: p.def.makes } : null;
}

/** What using the item does, as event actions (empty for unknown keys). */
export function itemActions(key: string, b: Balance = BASE): Action[] {
  const p = parse(key);
  return p ? p.def.actions(b, p.type) : [];
}

/** Every item that can be offered. */
export function allItemKeys(): string[] {
  return DEFS.flatMap((d) => (d.types ? d.types.map((t) => `${d.id}:${t}`) : [d.id]));
}

/** Items that would do something for this save (no Level Up for a maxed category). */
export function itemKeysFor(save: Pick<SaveData, 'difficulty' | 'catSeen'>): string[] {
  return itemKeysWith(save.catSeen, runBalance(save).categoryPerk.maxLevel);
}
/** Same, from the category levels (the engine has no save) */
export function itemKeysWith(catSeen: Partial<Record<TypeId, number>> | undefined, max: number): string[] {
  return allItemKeys().filter((k) => {
    const [id, t] = k.split(':');
    return id !== 'levelup' || (catSeen?.[t as TypeId] ?? 0) < max;
  });
}

/** Offer weight: each family gets its balance weight, split evenly over its keys. */
export function itemWeight(key: string, b: Balance = BASE): number {
  const p = parse(key);
  if (!p) return 0;
  const fam = p.def.family;
  // post makers: regular posts much more often than rare, rare more than viral
  const rw = (k: string) => (fam === 'post' ? POST_RARITY_WEIGHT[parse(k)!.def.rarity] : 1);
  const total = allItemKeys().filter((k) => parse(k)!.def.family === fam).reduce((acc, k) => acc + rw(k), 0);
  return (b.items.familyWeights[fam] * rw(key)) / total;
}

const POST_RARITY_WEIGHT: Record<AppRarity, number> = { common: 3, uncommon: 1.2, rare: 0.35 };

/** A random item (shop odds; never a Level Up, so it never depends on your levels) */
export function randomItemKey(rng: () => number, b: Balance = BASE): string {
  const keys = allItemKeys().filter((k) => !k.startsWith('levelup:'));
  const w = keys.map((k) => itemWeight(k, b));
  let r = rng() * w.reduce((a, x) => a + x, 0);
  for (let i = 0; i < keys.length; i++) if ((r -= w[i]) < 0) return keys[i];
  return keys[keys.length - 1];
}

/** Items grouped by family (for docs / the inventory). */
export const itemsByFamily = () => ITEM_FAMILIES.map((f) => ({ ...f, defs: DEFS.filter((d) => d.family === f.id) }));

export const itemsFull = (save: SaveData) => save.items.length >= runBalance(save).items.slots;

/** Adds an item; when the bag is full the oldest one is dropped. */
export function addItem(save: SaveData, key: string): SaveData {
  if (!isItemKey(key)) return save;
  const slots = runBalance(save).items.slots;
  const items = [...save.items, key];
  return { ...save, items: items.slice(Math.max(0, items.length - slots)) };
}

/** Your bag as stacks: the same item once with its count, in family order (then by name). `index` = the first one in the bag. */
export function itemStacks(items: string[]): { key: string; count: number; index: number }[] {
  const out: { key: string; count: number; index: number }[] = [];
  items.forEach((key, index) => {
    const st = out.find((x) => x.key === key);
    if (st) st.count++;
    else out.push({ key, count: 1, index });
  });
  const fam = (k: string) => ITEM_FAMILIES.findIndex((f) => f.id === itemInfo(k).family);
  return out.sort((a, b) => fam(a.key) - fam(b.key) || itemInfo(a.key).name.localeCompare(itemInfo(b.key).name));
}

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
