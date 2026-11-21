import AsyncStorage from '@react-native-async-storage/async-storage';
import { bossOrderFor } from './bosses';
import { BASE } from './balance';
import { defaultTypeRecord, newSave } from './economy';
import { FRIEND_MAP, STARTER_FRIENDS } from './friends';

/** The old friend roster (Nov 2026) was replaced: a friend that no longer exists gives back 30 🧠 per level */
const retiredFriendsRefund = (ids: string[] | undefined, levels: Record<string, number> | undefined) =>
  (ids ?? []).filter((id) => !FRIEND_MAP[id]).reduce((acc, id) => acc + 30 * (levels?.[id] ?? 1), 0);
import { DEFAULT_LOCATION, isLocationId } from './locations';
import { isItemKey } from './items';
import { PACK_MAP } from './shop';
import { SaveData, ShopState } from './types';

const KEY = 'doomscroll/save/v3';

export async function loadSave(): Promise<SaveData> {
  let raw: string | null = null;
  try {
    raw = await AsyncStorage.getItem(KEY);
    if (!raw) return newSave();
    return migrateSave(JSON.parse(raw) as Partial<SaveData>);
  } catch {
    // never lose a save silently: keep the unreadable one aside before starting fresh
    if (raw) await AsyncStorage.setItem(`${KEY}/broken`, raw).catch(() => {});
    return newSave();
  }
}

/** Apps that no longer exist (they read tags): removed, and you get their sell value back. */
const RETIRED_APPS: Record<string, number> = { tagcloud: BASE.apps.sellValue.uncommon };

/** Old pack tier ids (jumbo / mega) → trending / viral */
const packIdNow = (id: string) => (id ?? '').replace(/-jumbo$/, '-trending').replace(/-mega$/, '-viral');

/** Shop offers / packs from older versions (tag perks, retired items) are dropped. */
function migrateShop(shop: ShopState | null | undefined): ShopState | null {
  if (!shop) return null;
  const kinds = ['phone', 'feed', 'category', 'friends', 'items'];
  return {
    ...shop,
    offers: (shop.offers ?? []).filter((o) => kinds.includes(o.kind) && (o.kind !== 'items' || isItemKey(o.key))),
    packs: (shop.packs ?? []).map((p) => ({ ...p, packId: packIdNow(p.packId) })).filter((p) => PACK_MAP[p.packId]),
  };
}

function migrateOpenPack(op: SaveData['openPack']): SaveData['openPack'] {
  if (!op?.pack) return null;
  const pack = PACK_MAP[packIdNow(op.pack.id)];
  if (!pack || pack.kind !== op.pack.kind) return null; // e.g. an old tag perk pack
  const choices = (op.choices ?? []).filter((c) => c && (c.kind !== 'items' || isItemKey(c.key)));
  return choices.length ? { ...op, pack, choices, taken: op.taken ?? [], picksLeft: Math.min(op.picksLeft ?? 1, pack.picks) } : null;
}

/** Brings any older save up to date (fields added later get defaults; tag stuff is dropped). */
export function migrateSave(raw: Partial<SaveData>): SaveData {
  {
    // tag perks are gone (category upgrades replaced them)
    const { tagPerks: _tp, likePerks: _lp, ...p } = raw as Partial<SaveData> & { tagPerks?: unknown; likePerks?: unknown };
    const base = newSave();
    const oldApps = p.apps ?? [];
    const refund = oldApps.reduce((acc, a) => acc + (RETIRED_APPS[a] ?? 0), 0);
    const openPack = migrateOpenPack(p.openPack);
    // Merge so fields added in later versions get defaults.
    return {
      ...base,
      ...p,
      upgrades: { ...base.upgrades, ...p.upgrades },
      typeBias: { ...defaultTypeRecord(0), ...p.typeBias },
      catSeen: { ...defaultTypeRecord(0), ...p.catSeen },
      catLike: { ...defaultTypeRecord(0), ...p.catLike },
      reportWeights: { ...defaultTypeRecord(1), ...p.reportWeights },
      stats: { ...base.stats, ...p.stats },
      // followed accounts used to be plain channel ids: drop those
      followed: (p.followed ?? []).filter((a) => typeof a === 'object' && a !== null),
      saved: p.saved ?? [],
      batteryPct: p.batteryPct ?? 100,
      sleepPct: p.sleepPct ?? 0,
      apps: oldApps.filter((a) => !(a in RETIRED_APPS)),
      appLevels: p.appLevels ?? {},
      dopamine: (p.dopamine ?? 0) + refund + retiredFriendsRefund(p.friends, p.friendLevels),
      shop: migrateShop(p.shop),
      openPack,
      // every run has its starter friends (your mum), old saves included; retired friends are dropped (refunded above)
      friends: [...STARTER_FRIENDS.filter((id) => !(p.friends ?? []).includes(id)), ...(p.friends ?? []).filter((id) => FRIEND_MAP[id])],
      friendLevels: p.friendLevels ?? {},
      location: isLocationId(p.location) ? p.location : DEFAULT_LOCATION,
      items: (p.items ?? []).filter(isItemKey),
      // tag buffs are gone
      nextNightBuffs: (p.nextNightBuffs ?? []).filter((b) => !(b as { tag?: string }).tag),
      bossOrder: p.bossOrder?.length ? p.bossOrder : bossOrderFor(p.seed ?? base.seed),
      history: p.history ?? [],
      runWon: p.runWon ?? false,
      weekSeen: p.weekSeen ?? {},
      weekLiked: p.weekLiked ?? {},
      meta: { ...base.meta, ...p.meta },
      version: 3,
    };
  }
}

export async function writeSave(save: SaveData): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Storage unavailable: keep playing in memory.
  }
}

export async function resetSave(): Promise<SaveData> {
  const fresh = newSave();
  await writeSave(fresh);
  return fresh;
}
