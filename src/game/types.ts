export type CategoryId =
  | 'cats'
  | 'memes'
  | 'food'
  | 'travel'
  | 'gym'
  | 'friends'
  | 'drama'
  | 'news'
  | 'ads'
  | 'crypto'
  | 'asmr'
  | 'ex';

export type PostKind = 'text' | 'photo' | 'video';
export type Rarity = 'common' | 'rare' | 'viral';
export type NightEnd = 'asleep' | 'battery';

export interface Post {
  id: string;
  category: CategoryId;
  kind: PostKind;
  user: string;
  caption: string;
  emoji: string;
  colors: [string, string];
  rarity: Rarity;
  /** Dopamine applied the first time the post is seen. */
  viewReward: number;
  /** Dopamine collected when liked. */
  likeReward: number;
  /** Extra sleepiness (negative = wakes you up). */
  sleepDelta: number;
  batteryCost: number;
  minutes: number;
  seen: boolean;
  liked: boolean;
  reported: boolean;
}

export interface Upgrades {
  battery: number;
  likes: number;
  reports: number;
  coffee: number;
  algorithm: number;
}
export type UpgradeId = keyof Upgrades;

export interface Stats {
  nights: number;
  postsSeen: number;
  minutesScrolled: number;
  likes: number;
  reports: number;
  fellAsleep: number;
  phoneDied: number;
  bestNight: number;
}

export interface SaveData {
  version: 1;
  day: number;
  dopamine: number;
  lifetimeDopamine: number;
  upgrades: Upgrades;
  weights: Record<CategoryId, number>;
  stats: Stats;
  tutorialDone: boolean;
}

export interface NightState {
  day: number;
  battery: number;
  batteryMax: number;
  forgotToCharge: boolean;
  sleepiness: number;
  likesLeft: number;
  reportsLeft: number;
  /** Minutes since 23:00. */
  minutes: number;
  earned: number;
  posts: Post[];
  index: number;
  seenCount: number;
  likedCount: number;
  reportedCount: number;
  categorySeen: Partial<Record<CategoryId, number>>;
  weights: Record<CategoryId, number>;
  bestPost: { caption: string; emoji: string; amount: number } | null;
  ended: NightEnd | null;
  nextId: number;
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
  endMinutes: number;
  batteryLeft: number;
  forgotToCharge: boolean;
  bestPost: NightState['bestPost'];
  weights: Record<CategoryId, number>;
}

export type Rng = () => number;
