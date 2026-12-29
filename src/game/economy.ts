import { Balance, BASE as BASE_BALANCE, roundPrice } from './balance';

/** Clout (the shop's money) in texts: drawn as its icon by IconText / RichText */
export const CLOUT = '👑';
import { DEFAULT_LOCATION, runBalance } from './locations';
import { TYPE_IDS } from './content';
import { bossOrderFor } from './bosses';
import { newPlayerSeed, rngFor } from './rng';
import { abilityOf } from './abilities';
import { startingDeck } from './deck';
import { pinDeckArt } from './postArt';
import { SaveData, TypeId, UpgradeId } from './types';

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
  { id: 'likes', name: 'Extra Likes', emoji: '❤️', describe: (l, b) => `${(b.start.hands + l * b.perLevel.likes) * b.hand.size} likes per target` },
  {
    id: 'coffee',
    name: 'Late Coffee',
    emoji: '☕',
    describe: (l, b) => `${skipsPerNight(l, b)} skips per target`,
  },
  {
    id: 'foresee',
    name: 'Foresee',
    emoji: '🗼',
    describe: (l, b) => (b.start.foresee + l === 0 ? 'No posts foreseen' : `Foresee the next ${plural(b.start.foresee + l * b.perLevel.foresee, 'post')}`),
    maxLevel: (b) => b.foresee.maxLevel,
  },
  { id: 'vip', name: 'VIP List', emoji: '🏆', describe: (_l, b) => `Rare friends show up ${b.friends.vip}× as often`, maxLevel: () => 1 },
  { id: 'scout', name: 'Talent Scout', emoji: '✨', describe: (_l, b) => `${b.friends.scout}× Hyped, Trending and Viral friends`, maxLevel: () => 1 },
];

export const sleepMultiplier = (l: number, b: Balance) => Math.max(b.sleep.coffeeMinMult, 1 - l * b.sleep.coffeePerLevel);
/** How many good posts you can scroll past in a night with this much Late Coffee (engine.ts skipsLeft, on a night just started) */
export const skipsPerNight = (l: number, b: Balance) => Math.ceil(b.sleep.skips / sleepMultiplier(l, b) - 1e-6);

const cost = (base: number, level: number, b: Balance) => (b.shop.free ? 0 : roundPrice(base * Math.pow(b.costs.growth, level), b));

export const upgradeCost = (id: UpgradeId, level: number, b: Balance) => cost(b.costs[id], level, b);
export const categoryPerkCost = (level: number, b: Balance) => cost(b.costs.categoryPerk, level, b);

/** The one way a level is written everywhere (upgrades): "Lvl 2/5" */
export const levelLabel = (level: number, max: number) => `Lvl ${level}/${max}`;
/** Account upgrades that are offered (vouchers, the Account list): all of them */
export const offeredUpgrades = (_b: Balance) => UPGRADES;

export const upgradeMaxLevel = (id: UpgradeId, b: Balance) => UPGRADES.find((u) => u.id === id)?.maxLevel?.(b) ?? b.maxUpgradeLevel;

export function buyUpgrade(save: SaveData, id: UpgradeId): SaveData {
  const b = runBalance(save);
  const level = save.upgrades[id];
  const c = upgradeCost(id, level, b);
  if (level >= upgradeMaxLevel(id, b) || save.clout < c) return save;
  return { ...save, clout: save.clout - c, upgrades: { ...save.upgrades, [id]: level + 1 } };
}

/**
 * Category levels: SEEN and LIKED per category. Post upgrades (the Boost pack, Balatro's planets) raise both
 * at once ('post').
 */
export type PerkAction = 'see' | 'like' | 'post';
const perkField = (a: PerkAction) => (a === 'like' ? 'catLike' : 'catSeen') as 'catSeen' | 'catLike';

/** Post upgrade: +1 level (Seen and Like) for each of `types`, up to the max */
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

const fill = <K extends string>(keys: K[], v: number) => Object.fromEntries(keys.map((k) => [k, v])) as Record<K, number>;
export const defaultTypeRecord = (v: number) => fill(TYPE_IDS, v);
export function newSave(seed = newPlayerSeed()): SaveData {
  return {
    version: 8,
    deck: pinDeckArt(startingDeck(seed), seed),
    seed,
    location: DEFAULT_LOCATION,
    day: 1,
    difficulty: 'normal',
    clout: BASE_BALANCE.clout.start,
    lifetimeDopamine: 0,
    upgrades: { likes: 0, coffee: 0, foresee: 0, vip: 0, scout: 0 },
    friends: [],
    objects: [],
    catSeen: defaultTypeRecord(0),
    catLike: defaultTypeRecord(0),
    sleepPct: 0,
    stats: {
      nights: 0,
      postsSeen: 0,
      likes: 0,
      combos: 0,
      fellAsleep: 0,
      bestNight: 0,
    },
    shop: null,
    nextNightBuffs: [],
    bossOrder: bossOrderFor(seed),
    history: [],
    runWon: false,
    weekSeen: {},
    weekLiked: {},
    runCounts: { seen: {}, liked: {} },
    firstNightDone: false,
    runOver: false,
    meta: { runs: 0, bestDay: 0, bestNight: 0, lifetimeDopamine: 0 },
  };
}

/** A run on its first morning, as this character: what they start with (abilities.ts) */
export function startAs(save: SaveData, character: string | undefined): SaveData {
  const a = abilityOf(character);
  const s = { ...save, ...(character ? { character } : {}) };
  if (!a) return s;
  const b = runBalance(s);
  const plain = runBalance({ ...s, character: undefined });
  const own = { ...s, clout: s.clout + b.clout.start - plain.clout.start, deck: startingDeck(s.seed, b) };
  const started = a.start?.(own, b, rngFor(s.seed, 'ability')) ?? own;
  return { ...started, deck: pinDeckArt(started.deck ?? [], s.seed) };
}

/**
 * Start a fresh run after a game over. Keeps the meta stats, who you play as and who's in your feed. Every run is on
 * the normal difficulty and in bed for now (the other difficulties and places aren't offered); Test stays on (Settings).
 */
export function newRun(save: SaveData): SaveData {
  const s = { ...newSave(), difficulty: save.difficulty === 'test' ? 'test' : 'normal' } as SaveData;
  return { ...startAs(s, save.character), ...(save.feed ? { feed: save.feed } : {}), upgradeMode: save.upgradeMode, meta: save.meta, firstNightDone: true };
}
