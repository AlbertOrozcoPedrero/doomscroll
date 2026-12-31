import { runBalance } from './runBalance';
import { Balance, BASE as BASE_BALANCE, roundPrice, shopPrice, withSteps } from './balance';
import { TYPE_IDS } from './content';
import { bossOrderFor } from './bosses';
import { newPlayerSeed, rngFor } from './rng';
import { abilityOf } from './abilities';
import { characterOf } from './characters';
import { difficultyOf, openFor } from './difficulty';
import { BadKind, badOf, startingDeck } from './deck';
import { pinDeckArt } from './postArt';
import { DeckCard, SaveData, TypeId, UpgradeId } from './types';
import { tr } from '../i18n';

/** A subscription (internally an upgrade or a voucher): bought with clout, for the whole run. Two steps, the second one is its Plus */
export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  /** shown until it has its picture (ShopPics.tsx) */
  emoji: string;
  /** what this step gives. The ones that count say what it adds, never what you'd have (that depends on your character, friends and difficulty) */
  describe: (b: Balance, step: number) => string;
}
/** A subscription and its Plus */
export const STEPS = 2;

export const UPGRADES: UpgradeDef[] = [
  { id: 'likes', name: tr('More Likes'), emoji: '❤️', describe: (b) => tr`+${b.perLevel.likes * b.hand.size} [like:Likes] per target` },
  { id: 'coffee', name: tr('Night Mode'), emoji: '🌙', describe: (b) => tr`+${b.perLevel.skips} [skip:Skips] per target` },
  { id: 'saves', name: tr('Screen Recorder'), emoji: '⏺️', describe: () => tr('+1 [save:Save] per target') },
  { id: 'foresee', name: tr('Sneak Peek'), emoji: '🗼', describe: () => tr('[foresee:Foresee] 1 more post') },
  { id: 'cards', name: tr('For You'), emoji: '🫵', describe: () => tr('1 more card in Suggested for you') },
  { id: 'vip', name: tr('VIP List'), emoji: '🏆', describe: (b, step) => tr`${withSteps(b.subs.vip, step)}× as many Rare friends show up` },
  { id: 'scout', name: tr('Talent Scout'), emoji: '✨', describe: (b, step) => tr`${withSteps(b.subs.scout, step)}× as many Hyped, Trending and Viral friends show up` },
  { id: 'promo', name: tr('Promo Code'), emoji: '🏷️', describe: (b, step) => tr`Everything in the shop is ${Math.round(withSteps(b.subs.off, step) * 100)}% off` },
  { id: 'wifi', name: tr('Fast Wi-Fi'), emoji: '📶', describe: (b, step) => tr`Refresh costs ${withSteps(b.subs.refresh, step) - withSteps(b.subs.refresh, step - 1)} 👑 clout less` },
  { id: 'wallet', name: tr('Crypto Wallet'), emoji: '🪙', describe: (b, step) => tr`Interest pays up to ${withSteps(b.subs.interest, step)} 👑 clout` },
  { id: 'adfree', name: tr('Ad-Free'), emoji: '🚫', describe: (_b, step) => (step < STEPS ? tr('All Ads and Rage baits leave your feed') : tr('All your exes and Clickbaits leave your feed')) },
  { id: 'analytics', name: tr('Analytics'), emoji: '📊', describe: (b, step) => (step < STEPS ? tr('Algorithm always has your most made hit (not Plain hit)') : tr`Your most made hit (not Plain hit) gives ×${b.subs.mostRush} Rush`) },
  { id: 'block', name: tr('Block Button'), emoji: '⛔', describe: (b, step) => (step < STEPS ? tr`Change the next boss for ${shopPrice(b.subs.boss, b)} 👑 clout, once a round` : tr`Change the next boss for ${shopPrice(b.subs.boss, b)} 👑 clout, with no limit`) },
];
export const UPGRADE_MAP = Object.fromEntries(UPGRADES.map((u) => [u.id, u])) as Record<UpgradeId, UpgradeDef>;

/** What a step is called: "Ad-Free", then "Ad-Free Plus" */
export const stepName = (id: UpgradeId, step: number) => (step < STEPS ? UPGRADE_MAP[id].name : tr`${UPGRADE_MAP[id].name} Plus`);

/** What Ad-Free takes out of your feed, step by step */
const AD_FREE: BadKind[][] = [['ad', 'ragebait'], ['ex', 'clickbait']];
/** Your feed without what this step of Ad-Free takes out (a feed always keeps a post) */
function withoutBad(deck: DeckCard[], step: number): DeckCard[] {
  const left = deck.filter((c) => !AD_FREE[step - 1]?.includes(badOf(c)!));
  return left.length ? left : deck;
}

/** What a subscription's next step costs */
export const upgradeCost = (b: Balance) => shopPrice(b.subs.price, b);
export const categoryPerkCost = (level: number, b: Balance) => shopPrice(roundPrice(b.costs.categoryPerk * Math.pow(b.costs.growth, level), b), b);

/** The steps you can still buy (not Ad-Free's, if your feed has none of its posts) */
export const offeredUpgrades = (save: Pick<SaveData, 'upgrades' | 'deck'>) =>
  UPGRADES.filter((u) => save.upgrades[u.id] < STEPS && (u.id !== 'adfree' || withoutBad(save.deck ?? [], save.upgrades.adfree + 1).length < (save.deck ?? []).length));

export function buyUpgrade(save: SaveData, id: UpgradeId): SaveData {
  const level = save.upgrades[id];
  const c = upgradeCost(runBalance(save));
  if (level >= STEPS || save.clout < c) return save;
  const next = { ...save, clout: save.clout - c, upgrades: { ...save.upgrades, [id]: level + 1 } };
  return id === 'adfree' ? { ...next, deck: withoutBad(save.deck ?? [], level + 1) } : next;
}

/**
 * Category levels: SEEN and LIKED per category. Post upgrades (Balatro's planets) raise both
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
    day: 1,
    clout: BASE_BALANCE.clout.start,
    lifetimeDopamine: 0,
    upgrades: Object.fromEntries(UPGRADES.map((u) => [u.id, 0])) as Record<UpgradeId, number>,
    friends: [],
    objects: [],
    catSeen: defaultTypeRecord(0),
    catLike: defaultTypeRecord(0),
    sleepPct: 0,
    stats: {
      nights: 0,
      postsSeen: 0,
      likes: 0,
      fellAsleep: 0,
      bestNight: 0,
    },
    shop: null,
    bossOrder: bossOrderFor(seed),
    runWon: false,
    weekSeen: {},
    weekLiked: {},
    runCounts: { seen: {}, liked: {} },
    firstNightDone: false,
    runOver: false,
    meta: { runs: 0, bestDay: 0, bestNight: 0, lifetimeDopamine: 0, wins: {}, beaten: {}, songs: {} },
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
 * Start a fresh run after a game over. Keeps the meta stats, who you play as, the difficulty (if it's open for them) and
 * who's in your feed. Test mode stays on (Settings).
 */
export function newRun(save: SaveData): SaveData {
  const difficulty = Math.min(difficultyOf(save), openFor(save.meta, characterOf(save).id, save.test));
  const s: SaveData = { ...newSave(), ...(save.test ? { test: true } : {}), ...(difficulty > 1 ? { difficulty } : {}) };
  return { ...startAs(s, save.character), ...(save.feed ? { feed: save.feed } : {}), meta: save.meta, firstNightDone: true };
}
