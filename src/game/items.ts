/**
 * Items: one-use consumables. You get them from Item packs (or skip rewards),
 * carry up to `items.slots`, and use them during a night from the 🎒 button.
 * Some keys carry a parameter: `hype:fitness`, `tagboost:cute`.
 */
import { Balance, BASE, getBalance } from './balance';
import { TAG_IDS, TAG_MAP, TYPE_MAP, TYPES } from './content';
import { AppRarity, NightBuff, NightState, SaveData, TagId, TypeId } from './types';

export interface ItemInfo {
  key: string;
  icon: string;
  name: string;
  /** Token text: [type:x] [tag:x] [+N] … */
  description: string;
  rarity: AppRarity;
}

// Amounts live in balance.ts → items (descriptions are built from them).
const I = BASE.items;
const plural = (n: number, one: string, many: string) => `+${n} ${n === 1 ? one : many}`;
const BASE_ITEMS: ItemInfo[] = [
  { key: 'powerbank', icon: '🔋', name: 'Power Bank', description: `Recharge +${I.powerBankBatteryPct}% battery right now`, rarity: 'common' },
  { key: 'espresso', icon: '☕', name: 'Espresso Shot', description: `−${I.espressoSleep}% sleepiness right now`, rarity: 'common' },
  { key: 'likecoupon', icon: '❤️', name: 'Like Coupon', description: `${plural(I.likeCouponLikes, 'like', 'likes')} tonight`, rarity: 'common' },
  { key: 'reportpass', icon: '🚩', name: 'Report Pass', description: `${plural(I.reportPassReports, 'report', 'reports')} tonight`, rarity: 'common' },
  { key: 'bookmark', icon: '🔖', name: 'Bookmark', description: `${plural(I.bookmarkSaves, 'save', 'saves')} for later tonight`, rarity: 'uncommon' },
];

export const GOOD_TYPES = TYPES.filter((t) => t.positive).map((t) => t.id);

export function itemInfo(key: string): ItemInfo {
  const [id, param] = key.split(':');
  const base = BASE_ITEMS.find((i) => i.key === id);
  if (base) return base;
  if (id === 'hype') {
    const t = TYPE_MAP[param as TypeId];
    return { key, icon: t.icon, name: `${t.label} Hype`, description: `[type:${param}] posts [+${I.hypeSeenAdd}] base tonight`, rarity: 'uncommon' };
  }
  if (id === 'tagboost') {
    const t = TAG_MAP[param as TagId];
    return { key, icon: '#️⃣', name: `${t.label} Boost`, description: `[tag:${param}] posts [+${I.tagBoostSeenAdd}] base tonight`, rarity: 'common' };
  }
  return { key, icon: '❓', name: key, description: key, rarity: 'common' };
}

/** Every item that can appear in packs. */
export function allItemKeys(): string[] {
  return [...BASE_ITEMS.map((i) => i.key), ...GOOD_TYPES.map((t) => `hype:${t}`), ...TAG_IDS.map((t) => `tagboost:${t}`)];
}

export const itemsFull = (save: SaveData) => save.items.length >= getBalance(save.difficulty).items.slots;

/** Adds an item; when the bag is full the oldest one is dropped. */
export function addItem(save: SaveData, key: string): SaveData {
  const slots = getBalance(save.difficulty).items.slots;
  const items = [...save.items, key];
  return { ...save, items: items.slice(Math.max(0, items.length - slots)) };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Uses the item at `index` during a night. */
export function applyItem(night: NightState, index: number, b: Balance = BASE): NightState {
  const I = b.items;
  const key = night.items[index];
  if (!key || night.ended) return night;
  const items = night.items.filter((_, i) => i !== index);
  const [id, param] = key.split(':');
  const info = itemInfo(key);
  const n = { ...night, items };
  switch (id) {
    case 'powerbank':
      return { ...n, battery: clamp(Math.round(n.battery + (n.batteryMax * I.powerBankBatteryPct) / 100), 0, n.batteryMax) };
    case 'espresso':
      return { ...n, sleepiness: clamp(n.sleepiness - I.espressoSleep, 0, 100) };
    case 'likecoupon':
      return { ...n, likesLeft: n.likesLeft + I.likeCouponLikes };
    case 'reportpass':
      return { ...n, reportsLeft: n.reportsLeft + I.reportPassReports };
    case 'bookmark':
      return { ...n, savesLeft: n.savesLeft + I.bookmarkSaves };
    case 'hype':
      return { ...n, buffs: [...n.buffs, { source: `${info.icon} ${info.name}`, type: param as TypeId, seenAdd: I.hypeSeenAdd }] };
    case 'tagboost':
      return { ...n, buffs: [...n.buffs, { source: `${info.icon} ${info.name}`, tag: param as TagId, seenAdd: I.tagBoostSeenAdd }] };
    default:
      return night;
  }
}

/** Short description of a buff, as token text. */
export function describeBuff(b: NightBuff): string {
  const parts: string[] = [];
  if (b.seenAdd && b.type) parts.push(`[type:${b.type}] posts [+${b.seenAdd}] base`);
  if (b.seenAdd && b.tag) parts.push(`[tag:${b.tag}] posts [+${b.seenAdd}] base`);
  if (b.likes) parts.push(`+${b.likes} likes`);
  if (b.reports) parts.push(`+${b.reports} reports`);
  if (b.batteryPct) parts.push(`+${b.batteryPct}% battery`);
  return parts.join(', ');
}
