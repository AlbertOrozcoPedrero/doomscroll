import { CATEGORIES, CATEGORY_MAP, KIND_BATTERY, KIND_MINUTES, KINDS } from './content';
import {
  batteryMax,
  likesPerNight,
  rarityOdds,
  recoverWeights,
  reportsPerNight,
  sleepMultiplier,
} from './economy';
import { CategoryId, NightResult, NightState, Post, Rarity, Rng, SaveData } from './types';

export const BASE_SLEEP_PER_POST = 2.2;
export const IDLE_SLEEP_PER_SEC = 0.25;
export const LATE_HOUR_MINUTES = 180; // 2:00 AM
export const TOLERANCE_DECAY = 0.85;
export const TOLERANCE_FLOOR = 0.25;
export const ASLEEP_BONUS = 0.15;
export const FORGOT_CHARGE_CHANCE = 0.15;
export const BUFFER_AHEAD = 4;

const randInt = (rng: Rng, min: number, max: number) => Math.floor(rng() * (max - min + 1)) + min;
const pick = <T,>(rng: Rng, arr: T[]): T => arr[Math.floor(rng() * arr.length)];

function weightedPick<T>(rng: Rng, items: T[], weights: number[]): T {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

const RARITY_MULT: Record<Rarity, number> = { common: 1, rare: 2, viral: 5 };

export function generatePost(
  rng: Rng,
  id: number,
  weights: Record<CategoryId, number>,
  algorithmLevel: number,
): Post {
  const cat = weightedPick(
    rng,
    CATEGORIES,
    CATEGORIES.map((c) => c.baseWeight * weights[c.id]),
  );
  const kind = weightedPick(rng, KINDS, cat.kinds);
  const odds = rarityOdds(algorithmLevel);
  const roll = rng();
  // Ads and doom news can't go viral in a good way.
  const canBeRare = cat.id !== 'ads' && cat.id !== 'news' && cat.id !== 'ex';
  const rarity: Rarity = !canBeRare
    ? 'common'
    : roll < odds.viral
      ? 'viral'
      : roll < odds.viral + odds.rare
        ? 'rare'
        : 'common';
  const m = RARITY_MULT[rarity];
  const boost = (v: number) => (v > 0 ? v * m : v);
  return {
    id: `p${id}`,
    category: cat.id,
    kind,
    user: pick(rng, cat.users),
    caption: pick(rng, cat.captions),
    emoji: pick(rng, cat.emojis),
    colors: pick(rng, cat.colors),
    rarity,
    viewReward: boost(randInt(rng, cat.view[0], cat.view[1])),
    likeReward: boost(randInt(rng, cat.like[0], cat.like[1])),
    sleepDelta: cat.sleep,
    batteryCost: KIND_BATTERY[kind],
    minutes: KIND_MINUTES[kind] + randInt(rng, 0, 2),
    seen: false,
    liked: false,
    reported: false,
  };
}

export function startNight(save: SaveData, rng: Rng = Math.random): NightState {
  const max = batteryMax(save.upgrades.battery);
  const forgot = save.day > 1 && rng() < FORGOT_CHARGE_CHANCE;
  let night: NightState = {
    day: save.day,
    battery: forgot ? Math.round(max * 0.4) : max,
    batteryMax: max,
    forgotToCharge: forgot,
    sleepiness: 0,
    likesLeft: likesPerNight(save.upgrades.likes),
    reportsLeft: reportsPerNight(save.upgrades.reports),
    minutes: 0,
    earned: 0,
    posts: [],
    index: -1,
    seenCount: 0,
    likedCount: 0,
    reportedCount: 0,
    categorySeen: {},
    weights: { ...save.weights },
    bestPost: null,
    ended: null,
    nextId: 0,
  };
  night = ensureBuffer(night, save.upgrades.algorithm, rng);
  return viewPost(night, 0, save.upgrades.coffee);
}

export function ensureBuffer(night: NightState, algorithmLevel: number, rng: Rng = Math.random): NightState {
  const needed = Math.max(0, night.index + 1 + BUFFER_AHEAD - night.posts.length);
  if (needed === 0 && night.posts.length > 0) return night;
  const posts = night.posts.slice();
  let nextId = night.nextId;
  for (let i = 0; i < Math.max(needed, 1); i++) {
    posts.push(generatePost(rng, nextId++, night.weights, algorithmLevel));
  }
  return { ...night, posts, nextId };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function toleranceMult(timesSeen: number) {
  return Math.max(TOLERANCE_FLOOR, Math.pow(TOLERANCE_DECAY, timesSeen));
}

function checkEnd(n: NightState): NightState {
  if (n.ended) return n;
  if (n.sleepiness >= 100) return { ...n, sleepiness: 100, ended: 'asleep' };
  if (n.battery <= 0) return { ...n, battery: 0, ended: 'battery' };
  return n;
}

function trackBest(n: NightState, post: Post, amount: number): NightState['bestPost'] {
  if (amount <= 0) return n.bestPost;
  if (!n.bestPost || amount > n.bestPost.amount) {
    return { caption: post.caption, emoji: post.emoji, amount };
  }
  return n.bestPost;
}

/** Called when the feed settles on `index`. Only the first view of a post counts. */
export function viewPost(night: NightState, index: number, coffeeLevel: number): NightState {
  if (night.ended) return night;
  const post = night.posts[index];
  if (!post) return night;
  if (post.seen) return { ...night, index };

  const seenBefore = night.categorySeen[post.category] ?? 0;
  const mult = toleranceMult(seenBefore);
  const adjust = (v: number) => (v > 0 ? Math.max(1, Math.round(v * mult)) : v);
  const updated: Post = {
    ...post,
    seen: true,
    viewReward: adjust(post.viewReward),
    likeReward: adjust(post.likeReward),
  };
  const lateExtra = night.minutes >= LATE_HOUR_MINUTES ? 1 : 0;
  const sleepGain = (BASE_SLEEP_PER_POST + lateExtra + post.sleepDelta) * sleepMultiplier(coffeeLevel);

  const posts = night.posts.slice();
  posts[index] = updated;
  const next: NightState = {
    ...night,
    posts,
    index,
    battery: Math.round((night.battery - post.batteryCost) * 10) / 10,
    sleepiness: clamp(night.sleepiness + sleepGain, 0, 100),
    minutes: night.minutes + post.minutes,
    earned: night.earned + updated.viewReward,
    seenCount: night.seenCount + 1,
    categorySeen: { ...night.categorySeen, [post.category]: seenBefore + 1 },
    bestPost: trackBest(night, updated, updated.viewReward),
  };
  return checkEnd(next);
}

export function likePost(night: NightState, index: number): NightState {
  const post = night.posts[index];
  if (night.ended || !post || !post.seen || post.liked || post.reported || night.likesLeft <= 0) return night;
  const posts = night.posts.slice();
  posts[index] = { ...post, liked: true };
  return {
    ...night,
    posts,
    likesLeft: night.likesLeft - 1,
    likedCount: night.likedCount + 1,
    earned: night.earned + post.likeReward,
    bestPost: trackBest(night, post, post.likeReward + post.viewReward),
  };
}

export function reportPost(night: NightState, index: number): NightState {
  const post = night.posts[index];
  if (night.ended || !post || post.liked || post.reported || night.reportsLeft <= 0) return night;
  const posts = night.posts.slice();
  posts[index] = { ...post, reported: true };
  const weights = { ...night.weights, [post.category]: Math.max(0.1, night.weights[post.category] * 0.5) };
  // Drop not-yet-seen buffered posts so the report takes effect right away.
  const kept = posts.slice(0, Math.max(night.index + 2, index + 1));
  return {
    ...night,
    posts: kept,
    weights,
    reportsLeft: night.reportsLeft - 1,
    reportedCount: night.reportedCount + 1,
  };
}

/** Idle drowsiness while the app is open and nothing happens. */
export function tick(night: NightState, seconds: number, coffeeLevel: number): NightState {
  if (night.ended) return night;
  return checkEnd({
    ...night,
    sleepiness: clamp(night.sleepiness + IDLE_SLEEP_PER_SEC * seconds * sleepMultiplier(coffeeLevel), 0, 100),
  });
}

/** The player puts the phone down voluntarily. Counts as falling asleep. */
export function sleepNow(night: NightState): NightState {
  if (night.ended) return night;
  return { ...night, ended: 'asleep' };
}

export function finishNight(night: NightState): NightResult {
  const reason = night.ended ?? 'asleep';
  const bonus = reason === 'asleep' && night.earned > 0 ? Math.round(night.earned * ASLEEP_BONUS) : 0;
  return {
    day: night.day,
    reason,
    earned: night.earned,
    bonus,
    total: night.earned + bonus,
    postsSeen: night.seenCount,
    liked: night.likedCount,
    reported: night.reportedCount,
    endMinutes: night.minutes,
    batteryLeft: Math.max(0, Math.round((night.battery / night.batteryMax) * 100)),
    forgotToCharge: night.forgotToCharge,
    bestPost: night.bestPost,
    weights: night.weights,
  };
}

export function applyResult(save: SaveData, r: NightResult): SaveData {
  return {
    ...save,
    day: save.day + 1,
    dopamine: Math.max(0, save.dopamine + r.total),
    lifetimeDopamine: save.lifetimeDopamine + Math.max(0, r.total),
    weights: recoverWeights(r.weights),
    stats: {
      nights: save.stats.nights + 1,
      postsSeen: save.stats.postsSeen + r.postsSeen,
      minutesScrolled: save.stats.minutesScrolled + r.endMinutes,
      likes: save.stats.likes + r.liked,
      reports: save.stats.reports + r.reported,
      fellAsleep: save.stats.fellAsleep + (r.reason === 'asleep' ? 1 : 0),
      phoneDied: save.stats.phoneDied + (r.reason === 'battery' ? 1 : 0),
      bestNight: Math.max(save.stats.bestNight, r.total),
    },
  };
}

/** 0 → "11:00 PM" */
export function clockLabel(minutes: number): string {
  const total = (23 * 60 + minutes) % (24 * 60);
  const h24 = Math.floor(total / 60);
  const m = total % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${m.toString().padStart(2, '0')} ${h24 >= 12 ? 'PM' : 'AM'}`;
}

export function categoryLabel(id: CategoryId) {
  return CATEGORY_MAP[id].label;
}
