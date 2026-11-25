import { Balance, BASE as BASE_BALANCE, getBalance, roundPrice } from './balance';

/** Clout (the shop's money) in texts: drawn as its icon by IconText / RichText */
export const CLOUT = '👑';
import { DEFAULT_LOCATION, locationOf, runBalance } from './locations';
import { TAG_IDS, TYPE_IDS } from './content';
import { bossOrderFor } from './bosses';
import { STARTER_FRIENDS } from './friends';
import { newPlayerSeed } from './rng';
import { startingDeck } from './deck';
import { SaveData, TagId, TypeId, UpgradeId } from './types';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  emoji: string;
  describe: (level: number, b: Balance) => string;
  /** Overrides Balance.maxUpgradeLevel */
  maxLevel?: (b: Balance) => number;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const UPGRADES: UpgradeDef[] = [
  { id: 'likes', name: 'More Likes', emoji: '❤️', describe: (l, b) => `${b.start.likes + l * b.perLevel.likes} [icon:heart] per night` },
  { id: 'reports', name: 'More Reports', emoji: '🚩', describe: (l, b) => `${b.start.reports + l * b.perLevel.reports} [icon:flag] per night` },
  { id: 'follows', name: 'More Follows', emoji: '➕', describe: (l, b) => `Follow up to ${plural(b.start.follows + l * b.perLevel.follows, 'account')}` },
  // saves refill every night; saved posts stay saved across nights until you show them
  { id: 'saves', name: 'Save for Later', emoji: '🔖', describe: (l, b) => `${b.start.saves + l * b.perLevel.saves} [icon:bookmark] per night` },
  { id: 'battery', name: 'Bigger Battery', emoji: '🔋', describe: (l, b) => `Max battery ${b.start.battery + l * b.perLevel.battery}%` },
  {
    id: 'coffee',
    name: 'Late Coffee',
    emoji: '☕',
    describe: (l, b) => (l === 0 ? 'Normal sleepiness' : `−${Math.round(l * b.sleep.coffeePerLevel * 100)}% sleepiness gain`),
  },
  {
    id: 'adblock',
    name: 'Ad Blocker',
    emoji: '🛡️',
    describe: (l, b) => (l === 0 ? 'Ads at full strength' : `Ads ×${Math.pow(b.ads.blockFactorPerLevel, l).toFixed(2)} as often`),
    maxLevel: (b) => b.ads.maxBlockLevel,
  },
  {
    id: 'foresee',
    name: 'Reveal',
    emoji: '🗼',
    describe: (l, b) => (l === 0 ? 'No upcoming posts revealed' : `Reveal the next ${plural(b.start.foresee + l * b.perLevel.foresee, 'post')}`),
    maxLevel: (b) => b.foresee.maxLevel,
  },
  {
    id: 'algorithm',
    name: 'Algorithm Hack',
    emoji: '📈',
    describe: (l, b) => {
      const o = rarityOdds(l, b);
      return `Rare ${(o.rare * 100).toFixed(1)}% · Viral ${(o.viral * 100).toFixed(1)}%`;
    },
  },
];

export const batteryMax = (l: number, b: Balance) => b.start.battery + l * b.perLevel.battery;
export const sleepMultiplier = (l: number, b: Balance) => Math.max(b.sleep.coffeeMinMult, 1 - l * b.sleep.coffeePerLevel);
export const rarityOdds = (l: number, b: Balance) => ({
  rare: b.rarity.rare + l * b.rarity.rarePerAlgoLevel,
  viral: b.rarity.viral + l * b.rarity.viralPerAlgoLevel,
});

const cost = (base: number, level: number, b: Balance) => (b.shop.free ? 0 : roundPrice(base * Math.pow(b.costs.growth, level), b));

export const upgradeCost = (id: UpgradeId, level: number, b: Balance) => cost(b.costs[id], level, b);
/** Moving a type bias one step further from 0 (either direction) */
export const typeBiasCost = (level: number, b: Balance) => (b.shop.free ? 0 : roundPrice(b.costs.typeBias * Math.pow(b.costs.typeBiasGrowth, Math.abs(level)), b));
/** Frequency multiplier for a feed level: 1 + level × stepPct (e.g. +5% per level). */
export const typeBiasWeight = (level: number, b: Balance) => Math.max(b.typeBias.minWeight, 1 + level * b.typeBias.stepPct);
export const categoryPerkCost = (level: number, b: Balance) => cost(b.costs.categoryPerk, level, b);

/** The one way a level is written everywhere (upgrades, friends, apps): "Lvl 2/5" */
export const levelLabel = (level: number, max: number) => `Lvl ${level}/${max}`;
/**
 * Account upgrades that are offered (vouchers, Upgrade items, the Account list): not the ones of a feature that's off
 * (More Reports / Follows, Save for Later) nor the ones the deck made pointless (Algorithm Hack: rare / viral odds,
 * Ad Blocker: ad frequency). Their code stays.
 */
export const DECK_RETIRED_UPGRADES: UpgradeId[] = ['algorithm', 'adblock'];
export function upgradeOffered(id: UpgradeId, b: Balance): boolean {
  if (DECK_RETIRED_UPGRADES.includes(id)) return false;
  if (id === 'reports') return b.features.report;
  if (id === 'follows') return b.features.follow;
  if (id === 'saves') return b.features.save;
  if (id === 'battery') return b.features.battery;
  return true;
}
export const offeredUpgrades = (b: Balance) => UPGRADES.filter((u) => upgradeOffered(u.id, b));

export const upgradeMaxLevel = (id: UpgradeId, b: Balance) => UPGRADES.find((u) => u.id === id)?.maxLevel?.(b) ?? b.maxUpgradeLevel;

export function buyUpgrade(save: SaveData, id: UpgradeId): SaveData {
  const b = runBalance(save);
  const level = save.upgrades[id];
  const c = upgradeCost(id, level, b);
  if (level >= upgradeMaxLevel(id, b) || save.clout < c) return save;
  return { ...save, clout: save.clout - c, upgrades: { ...save.upgrades, [id]: level + 1 } };
}

/** dir = +1 "show more", −1 "show less". Moving back toward 0 is free. */
export function typeBiasStepCost(save: SaveData, type: TypeId, dir: 1 | -1): number | null {
  const b = runBalance(save);
  const level = save.typeBias[type];
  const next = level + dir;
  if (Math.abs(next) > b.typeBias.maxLevel) return null;
  return Math.abs(next) < Math.abs(level) ? 0 : typeBiasCost(level, b);
}

export function shiftTypeBias(save: SaveData, type: TypeId, dir: 1 | -1): SaveData {
  const c = typeBiasStepCost(save, type, dir);
  if (c === null || save.clout < c) return save;
  return { ...save, clout: save.clout - c, typeBias: { ...save.typeBias, [type]: save.typeBias[type] + dir } };
}

/**
 * Category levels: SEEN and LIKED per category. Post upgrades (the Boost pack, Balatro's planets) raise both
 * at once ('post'), and the same level also adds to that category's Share.
 */
export type PerkAction = 'see' | 'like' | 'post';
const perkField = (a: PerkAction) => (a === 'like' ? 'catLike' : 'catSeen') as 'catSeen' | 'catLike';

/** Post upgrade: +1 level (Seen, Like and Share) for each of `types`, up to the max */
export function levelUpPosts(save: SaveData, types: TypeId[]): SaveData {
  const max = runBalance(save).categoryPerk.maxLevel;
  const up = (r: Record<TypeId, number>) => ({ ...r, ...Object.fromEntries(types.map((t) => [t, Math.min(max, (r[t] ?? 0) + 1)])) }) as Record<TypeId, number>;
  return { ...save, catSeen: up(save.catSeen), catLike: up(save.catLike) };
}
export const categoryLevel = (save: Pick<SaveData, 'catSeen' | 'catLike'>, type: TypeId, a: PerkAction) => save[perkField(a)][type] ?? 0;

export function buyCategoryPerk(save: SaveData, type: TypeId, action: PerkAction = 'see'): SaveData {
  const b = runBalance(save);
  const field = perkField(action);
  const level = categoryLevel(save, type, action);
  const c = categoryPerkCost(level, b);
  if (level >= b.categoryPerk.maxLevel || save.clout < c) return save;
  return { ...save, clout: save.clout - c, [field]: { ...save[field], [type]: level + 1 } };
}

export const unfollow = (save: SaveData, accountId: string): SaveData => ({
  ...save,
  followed: save.followed.filter((a) => a.id !== accountId),
});

const fill = <K extends string>(keys: K[], v: number) => Object.fromEntries(keys.map((k) => [k, v])) as Record<K, number>;
export const defaultTypeRecord = (v: number) => fill(TYPE_IDS, v);
export const defaultTagRecord = (v: number) => fill(TAG_IDS, v);



export function newSave(seed = newPlayerSeed()): SaveData {
  return {
    version: 5,
    deck: startingDeck(seed),
    seed,
    location: DEFAULT_LOCATION,
    day: 1,
    difficulty: 'normal',
    clout: BASE_BALANCE.clout.start,
    lifetimeDopamine: 0,
    upgrades: { battery: 0, likes: 0, reports: 0, follows: 0, saves: 0, coffee: 0, algorithm: 0, adblock: 0, foresee: 0 },
    typeBias: defaultTypeRecord(0),
    catSeen: defaultTypeRecord(0),
    catLike: defaultTypeRecord(0),
    reportWeights: defaultTypeRecord(1),
    followed: [],
    batteryPct: 100,
    sleepPct: 0,
    saved: [],
    stats: {
      nights: 0,
      postsSeen: 0,
      likes: 0,
      reports: 0,
      follows: 0,
      saves: 0,
      combos: 0,
      fellAsleep: 0,
      phoneDied: 0,
      bestNight: 0,
    },
    apps: [],
    appLevels: {},
    friends: [...STARTER_FRIENDS],
    shop: null,
    items: [],
    nextNightBuffs: [],
    bossOrder: bossOrderFor(seed),
    history: [],
    runWon: false,
    weekSeen: {},
    weekLiked: {},
    runCounts: { seen: {}, liked: {}, shared: {} },
    firstNightDone: false,
    runOver: false,
    meta: { runs: 0, bestDay: 0, bestNight: 0, lifetimeDopamine: 0 },
  };
}

/** Start a fresh run after a game over. Keeps meta stats and difficulty. */
export function newRun(save: SaveData): SaveData {
  return { ...newSave(), difficulty: save.difficulty, location: locationOf(save).id, upgradeMode: save.upgradeMode, meta: save.meta, firstNightDone: true };
}
