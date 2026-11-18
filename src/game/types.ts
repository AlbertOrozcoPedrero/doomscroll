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
  sleepDelta: number;
  batteryCost: number;
  combo: Combo | null;
  /** Combo multiplier that landed on this post when it was seen */
  boost: number;
  fromFollowed: boolean;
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

export interface SaveData {
  version: 2;
  seed: number;
  day: number;
  difficulty: Difficulty;
  dopamine: number;
  lifetimeDopamine: number;
  upgrades: Upgrades;
  /** Shop "show more / less": −max..+max */
  typeBias: Record<TypeId, number>;
  /** Tag perk levels */
  tagPerks: Record<TagId, number>;
  /** Report suppression, 0.1..1, recovers each morning */
  reportWeights: Record<TypeId, number>;
  followed: string[];
  saved: Post[];
  stats: Stats;
  firstNightDone: boolean;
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
}
