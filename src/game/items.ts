/**
 * Items: one-use consumables (Balatro's Tarot / Planet / Spectral cards and the like). You get them from item offers,
 * packs, skip rewards and gifts, keep up to `items.slots` (3; a full bag takes no more), and use them during a night
 * from the items bar. Each one is a list of event actions (events.ts), a friend / upgrade grant (the night store
 * applies those to your save) or a change to posts of your feed (`deck`, tarot style: used on posts a pack shows or
 * picked at night). Odds and prices go by rarity (balance → items.rarityWeights, shop.itemPrice).
 *
 * The list is empty: it was cleaned up on 2026-11-30 to be rebuilt from the Balatro set (claude/BALATRO_COPY.md; the
 * old items are archived in claude/ARCHIVE_FRIENDS_ITEMS.md). Tests, the e2e flows and the sim load the old ones as
 * samples (testing/sampleItems.ts) through `registerItems`.
 */
import { Balance, BASE } from './balance';
import { runBalance } from './locations';
import type { Action } from './events';
import { NightBuff, Rarity, SaveData, TypeId } from './types';
import { DeckChange, SUITS } from './deck';

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'legend';
export type ItemFamily = 'sleep' | 'charges' | 'dopamine' | 'packs' | 'friends' | 'upgrades' | 'reveal' | 'deck';
export const ITEM_FAMILIES: { id: ItemFamily; label: string }[] = [
  { id: 'sleep', label: 'Sleepiness' },
  { id: 'charges', label: 'Charges (tonight)' },
  { id: 'dopamine', label: 'Dopamine' },
  { id: 'packs', label: 'Free packs' },
  { id: 'friends', label: 'Friends' },
  { id: 'upgrades', label: 'Upgrades' },
  { id: 'deck', label: 'Your feed' },
  { id: 'reveal', label: 'Reveal' },
];
/** What the corner badge on an item tile shows: a line icon, the brain, your dad (friends) or the green upgrade arrow */
export type ItemBadge = 'zzz' | 'heart' | 'pack' | 'brain' | 'dad' | 'upgrade' | 'sparkle' | 'flame' | 'bolt' | 'hash' | 'camera' | 'type' | 'lighthouse';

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

export interface ItemDef {
  id: string;
  family: ItemFamily;
  rarity: ItemRarity;
  badge: ItemBadge;
  name: string;
  description: (b: Balance) => string;
  actions: (b: Balance) => Action[];
  grant?: (b: Balance) => ItemGrant;
  type?: TypeId;
  /** offer weight × this */
  weight?: number;
  /** Deck items: what they do to the posts you pick from your deck */
  deck?: DeckChange;
}

/** The good categories that matter now: the deck's suits (pets, fitness, food, travel) */
export const GOOD_TYPES: TypeId[] = [...SUITS];

/** Every item in the game (empty until the Balatro set is written) */
const DEFS: ItemDef[] = [];
const DEF_MAP: Record<string, ItemDef> = {};
/** Adds items to the game (the sample set in tests / e2e; later the real cards) */
/** Removes every item (tests: the game as it ships) */
export function clearItems() {
  DEFS.length = 0;
  for (const k of Object.keys(DEF_MAP)) delete DEF_MAP[k];
}
export function registerItems(defs: ItemDef[]) {
  for (const d of defs) {
    if (DEF_MAP[d.id]) continue;
    DEFS.push(d);
    DEF_MAP[d.id] = d;
  }
}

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

/** Items that can be offered / given (all of them) */
export function offeredItemKeys(_b: Balance = BASE): string[] {
  return DEFS.map((d) => d.id);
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
  return p ? b.items.rarityWeights[p.def.rarity] * (p.def.weight ?? 1) : 0;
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

/** Adds an item; a full bag (items.slots, 3) takes no more (Balatro): nothing changes. */
export function addItem(save: SaveData, key: string): SaveData {
  if (!isItemKey(key) || itemsFull(save)) return save;
  return { ...save, items: [...save.items, key] };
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
  if (b.likes) parts.push(`+${b.likes} [icon:heart]`);
  return parts.join(', ');
}
