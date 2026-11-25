import AsyncStorage from '@react-native-async-storage/async-storage';
import { bossOrderFor } from './bosses';
import { BASE } from './balance';
import { defaultTypeRecord, newRun, newSave } from './economy';
import { isFilter, isSeal, startingDeck } from './deck';
import { FRIEND_MAP, STARTER_FRIENDS } from './friends';

/** The old friend roster (Nov 2026) was replaced: a friend that no longer exists gives back 30 🧠 per level */
const retiredFriendsRefund = (ids: string[] | undefined, levels: Record<string, number> | undefined) =>
  (ids ?? []).filter((id) => !FRIEND_MAP[id]).reduce((acc, id) => acc + 30 * (levels?.[id] ?? 1), 0);
/** Friends no longer level up: old saves get 15 🧠 back per extra level of the friends they keep */
const friendLevelsRefund = (ids: string[] | undefined, levels: Record<string, number> | undefined) =>
  (ids ?? []).filter((id) => FRIEND_MAP[id]).reduce((acc, id) => acc + 15 * Math.max(0, (levels?.[id] ?? 1) - 1), 0);
import { DEFAULT_LOCATION, isLocationId } from './locations';
import { isItemKey, offeredItemKeys } from './items';
/** An item that's in the game now (known and offered: not the battery ones while the battery is off) */
const liveItem = (k: string) => isItemKey(k) && offeredItemKeys().includes(k);
import { PACK_MAP } from './shop';
import { TYPE_MAP } from './content';
import { DeckCard, SaveData, ShopState, TypeId } from './types';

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
const RETIRED_APPS: Record<string, number> = { tagcloud: BASE.apps.sellValue.uncommon, loopz: BASE.apps.sellValue.common };

/** Old pack tier ids (jumbo / mega) → trending / viral */
const packIdNow = (id: string) => (id ?? '').replace(/-jumbo$/, '-trending').replace(/-mega$/, '-viral');

/** Shop offers / packs from older versions (tag perks, retired items) are dropped. */
function migrateShop(shop: ShopState | null | undefined): ShopState | null {
  if (!shop) return null;
  const kinds = ['phone', 'feed', 'category', 'friends', 'items'];
  return {
    ...shop,
    offers: (shop.offers ?? []).filter((o) => kinds.includes(o.kind) && (o.kind !== 'items' || liveItem(o.key)) && !keyMentionsRetiredType(o.key)),
    packs: (shop.packs ?? []).map((p) => ({ ...p, packId: packIdNow(p.packId) })).filter((p) => PACK_MAP[p.packId]),
  };
}

function migrateOpenPack(op: SaveData['openPack']): SaveData['openPack'] {
  if (!op?.pack) return null;
  const pack = PACK_MAP[packIdNow(op.pack.id)];
  if (!pack || pack.kind !== op.pack.kind) return null; // e.g. an old tag perk pack
  const choices = (op.choices ?? []).filter((c) => c && (c.kind !== 'items' || liveItem(c.key)) && !keyMentionsRetiredType(c.key));
  return choices.length ? { ...op, pack, choices, taken: op.taken ?? [], picksLeft: Math.min(op.picksLeft ?? 1, pack.picks) } : null;
}

/** Brings any older save up to date (fields added later get defaults; tag stuff is dropped). */
/** Categories that no longer exist: their keys, posts, follows, buffs and offers are dropped from old saves (Fitness is back since the deck redesign) */
const isKnownType = (t: unknown) => typeof t === 'string' && !!TYPE_MAP[t as TypeId];
const knownKeys = <T,>(r: Partial<Record<string, T>> | undefined) => Object.fromEntries(Object.entries(r ?? {}).filter(([k]) => isKnownType(k))) as Record<TypeId, T>;
/** an offer / card key that names a category ("fitness", "fitness:see", "more:fitness"…) */
const keyMentionsRetiredType = (key: string) => key.split(/[:|]/).some((part) => RETIRED_TYPES.includes(part));
const RETIRED_TYPES: string[] = [];

/** A saved deck, cards of retired categories dropped; a missing / empty one is the run's starting deck */
function migrateDeck(deck: unknown, seed: number): DeckCard[] {
  const ok = (Array.isArray(deck) ? deck : []).filter(
    (c): c is DeckCard => !!c && typeof c === 'object' && typeof (c as DeckCard).id === 'string' && isKnownType((c as DeckCard).type) && ['common', 'rare', 'trending', 'viral'].includes((c as DeckCard).rarity),
  );
  // decks from before seals carried flavour tags: a seal tag among them becomes its seal
  return ok.length
    ? ok.map((c) => {
        const { tags, ...rest } = c as DeckCard & { tags?: unknown[] };
        const seal = isSeal(rest.seal) ? rest.seal : (Array.isArray(tags) ? tags.find(isSeal) : undefined);
        return { id: rest.id, type: rest.type, rarity: rest.rarity, ...(seal ? { seal } : {}), ...(isFilter(rest.filter) ? { filter: rest.filter } : {}) };
      })
    : startingDeck(seed);
}

/**
 * Brings any save up to date. Saves from before clout (version < 5) start a new run
 * (meta stats, difficulty and location kept, like after a game over).
 */
export function migrateSave(raw: Partial<SaveData>): SaveData {
  const before = (raw as { version?: number }).version ?? 0;
  const save = migrateFields(raw);
  // before 5: no clout (dopamine was the shop's money too); before 4: no deck
  return before < 5 ? newRun(save) : save;
}

function migrateFields(raw: Partial<SaveData>): SaveData {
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
      typeBias: { ...defaultTypeRecord(0), ...knownKeys(p.typeBias) },
      catSeen: { ...defaultTypeRecord(0), ...knownKeys(p.catSeen) },
      catLike: { ...defaultTypeRecord(0), ...knownKeys(p.catLike) },
      reportWeights: { ...defaultTypeRecord(1), ...knownKeys(p.reportWeights) },
      stats: { ...base.stats, ...p.stats },
      // followed accounts used to be plain channel ids: drop those
      followed: (p.followed ?? []).filter((a) => typeof a === 'object' && a !== null && isKnownType(a.type)),
      saved: (p.saved ?? []).filter((post) => isKnownType(post.type)),
      batteryPct: p.batteryPct ?? 100,
      sleepPct: p.sleepPct ?? 0,
      apps: oldApps.filter((a) => !(a in RETIRED_APPS)),
      appLevels: p.appLevels ?? {},
      // retired items and the ones that are off are dropped: 2 clout back each (older saves start a new run anyway)
      clout: (p.clout ?? base.clout) + 2 * (p.items ?? []).filter((k) => !liveItem(k)).length,
      shop: migrateShop(p.shop),
      openPack,
      // starter friends (none now: old saves keep your mum if they have her); retired friends are dropped (refunded above)
      friends: [...STARTER_FRIENDS.filter((id) => !(p.friends ?? []).includes(id)), ...(p.friends ?? []).filter((id) => FRIEND_MAP[id])],
      friendLevels: undefined,
      location: isLocationId(p.location) ? p.location : DEFAULT_LOCATION,
      // retired items and the ones that are off (battery) leave the bag (2 clout back each, above)
      items: (p.items ?? []).filter(liveItem),
      // tag buffs are gone
      nextNightBuffs: (p.nextNightBuffs ?? []).filter((b) => !(b as { tag?: string }).tag && (!b.type || isKnownType(b.type))),
      bossOrder: p.bossOrder?.length ? p.bossOrder : bossOrderFor(p.seed ?? base.seed),
      history: p.history ?? [],
      runWon: p.runWon ?? false,
      weekSeen: knownKeys(p.weekSeen),
      weekLiked: knownKeys(p.weekLiked),
      // older saves start counting from now
      runCounts: { seen: knownKeys(p.runCounts?.seen), liked: knownKeys(p.runCounts?.liked), shared: knownKeys(p.runCounts?.shared) },
      meta: { ...base.meta, ...p.meta },
      deck: migrateDeck(p.deck, p.seed ?? base.seed),
      version: 5,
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
