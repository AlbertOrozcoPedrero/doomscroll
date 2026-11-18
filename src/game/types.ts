import type { Difficulty } from './balance';

export type TypeId =
  | 'pets'
  | 'memes'
  | 'food'
  | 'travel'
  | 'fitness'
  | 'friends'
  | 'drama'
  | 'news'
  | 'ads'
  | 'crypto'
  | 'asmr'
  | 'ex';

export type TagId =
  | 'funny'
  | 'cute'
  | 'wholesome'
  | 'aesthetic'
  | 'cozy'
  | 'chaos'
  | 'spicy'
  | 'relatable'
  | 'satisfying'
  | 'motivation'
  | 'trending'
  | 'nostalgia';

export type PostKind = 'text' | 'photo' | 'video';
export type Rarity = 'common' | 'rare' | 'viral';
export type NightEnd = 'asleep' | 'battery';

export type ComboMatch = { kind: 'type'; id: TypeId } | { kind: 'tag'; id: TagId };

export interface Combo {
  match: ComboMatch;
  mult: number;
  /** How many upcoming posts it waits for (1 = strictly the next one) */
  window: number;
}

export interface ActiveCombo extends Combo {
  key: string;
  remaining: number;
  sourceEmoji: string;
}

/** One line of a post's value breakdown: "+2 · 📸 Snappy", "×2 · Rare"… */
export interface Step {
  source: string;
  /** change in 🧠 this step caused */
  delta: number;
  /** set when the step was a multiplier */
  mult?: number;
}

export interface Channel {
  id: string;
  handle: string;
  type: TypeId;
  avatar: string;
  signatureTags: TagId[];
}

export interface Post {
  id: string;
  index: number;
  channelId: string;
  user: string;
  avatar: string;
  type: TypeId;
  kind: PostKind;
  tags: TagId[];
  caption: string;
  emoji: string;
  colors: [string, string];
  rarity: Rarity;
  viewReward: number;
  likeReward: number;
  /** Values before any modifier, and what changed them (shown in the post's breakdown) */
  baseView: number;
  baseLike: number;
  viewSteps: Step[];
  likeSteps: Step[];
  sleepDelta: number;
  combo: Combo | null;
  /** Combo multiplier that landed on this post when it was seen */
  boost: number;
  fromFollowed: boolean;
  /** Promoted app: installing it plays a real rewarded ad */
  appAd?: string;
  seen: boolean;
  liked: boolean;
  reported: boolean;
  saved: boolean;
}

export interface Upgrades {
  battery: number;
  likes: number;
  reports: number;
  follows: number;
  saves: number;
  coffee: number;
  algorithm: number;
  adblock: number;
}
export type UpgradeId = keyof Upgrades;

export interface Stats {
  nights: number;
  postsSeen: number;
  likes: number;
  reports: number;
  follows: number;
  saves: number;
  combos: number;
  fellAsleep: number;
  phoneDied: number;
  bestNight: number;
}

export type AppRarity = 'common' | 'uncommon' | 'rare';

export type ShopOfferKind = 'phone' | 'feed' | 'perk';
export interface ShopOffer {
  id: string;
  kind: ShopOfferKind;
  /** UpgradeId | `${TypeId}:${1|-1}` | TagId */
  key: string;
  sold: boolean;
}
export interface PackOffer {
  id: string;
  packId: string;
  sold: boolean;
}
export interface ShopState {
  day: number;
  rerolls: number;
  offers: ShopOffer[];
  packs: PackOffer[];
}

export interface MetaStats {
  runs: number;
  bestDay: number;
  bestNight: number;
  lifetimeDopamine: number;
}

export interface SaveData {
  version: 3;
  seed: number;
  day: number;
  difficulty: Difficulty;
  dopamine: number;
  lifetimeDopamine: number;
  upgrades: Upgrades;
  /** Shop "show more / less": −max..+max */
  typeBias: Record<TypeId, number>;
  /** Tag perk levels: bonus when SEEN */
  tagPerks: Record<TagId, number>;
  /** Tag perk levels: bonus when LIKED */
  likePerks: Record<TagId, number>;
  /** Report suppression, 0.1..1, recovers each morning */
  reportWeights: Record<TypeId, number>;
  followed: string[];
  saved: Post[];
  /** Installed apps, in order (left → right = order of effect) */
  apps: string[];
  /** Friends (max 5), order doesn't matter */
  friends: string[];
  shop: ShopState | null;
  stats: Stats;
  firstNightDone: boolean;
  /** Set when a night's target was missed */
  runOver: boolean;
  meta: MetaStats;
}

export interface NightState {
  seed: number;
  day: number;
  battery: number;
  batteryMax: number;
  forgotToCharge: boolean;
  sleepiness: number;
  likesLeft: number;
  reportsLeft: number;
  followsLeft: number;
  savesLeft: number;
  earned: number;
  /** posts[index] is on screen; posts[index + 1] is the pre-generated next one */
  posts: Post[];
  index: number;
  seenCount: number;
  likedCount: number;
  reportedCount: number;
  followedCount: number;
  savedCount: number;
  comboHits: number;
  typeSeen: Partial<Record<TypeId, number>>;
  reportWeights: Record<TypeId, number>;
  followed: string[];
  saved: Post[];
  activeCombos: ActiveCombo[];
  bestPost: { caption: string; emoji: string; amount: number } | null;
  ended: NightEnd | null;
  target: number;
  revivesLeft: number;
  /** Feed indices of tonight's promoted-app posts */
  appAdSlots: number[];
  /** Seconds the night has been running (for the time ramp) */
  elapsed: number;
}

export interface NightResult {
  day: number;
  reason: NightEnd;
  earned: number;
  bonus: number;
  total: number;
  postsSeen: number;
  liked: number;
  reported: number;
  followed: number;
  saved: number;
  comboHits: number;
  batteryLeft: number;
  forgotToCharge: boolean;
  bestPost: NightState['bestPost'];
  reportWeights: Record<TypeId, number>;
  followedChannels: string[];
  savedPosts: Post[];
  target: number;
  passed: boolean;
}
