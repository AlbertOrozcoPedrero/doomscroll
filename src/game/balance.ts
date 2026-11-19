/**
 * Every tunable number in the game lives here.
 * Difficulty presets are partial overrides that get deep-merged onto BASE.
 */

export interface Balance {
  start: { likes: number; reports: number; follows: number; saves: number; shares: number; battery: number };
  /** Gained per upgrade level */
  perLevel: { likes: number; reports: number; follows: number; saves: number; battery: number };
  maxUpgradeLevel: number;

  tags: {
    min: number;
    max: number;
    /** Pick weights: the category's exclusive tag, its 2 shared tags (each), universal tags (each) */
    weights: { own: number; shared: number; universal: number };
    /** Extra weight for the channel's signature tags */
    signatureBonus: number;
  };

  rewards: {
    /** Multiplier on positive rewards */
    positiveMult: number;
    /** Multiplier on negative rewards (doom news, ex…) */
    negativeMult: number;
  };

  sleep: {
    basePerPost: number;
    idlePerSec: number;
    /** After this many posts in one night, every post adds `lateExtra` more */
    lateAfterPosts: number;
    lateExtra: number;
    /** Late Coffee upgrade: −x sleep gain per level */
    coffeePerLevel: number;
    /**
     * Real-time pressure: idle drift grows by this much per second for every minute
     * the night has lasted (0 = off). Used by the hardest difficulty.
     */
    timeRampPerMinute: number;
    /** Drowsy pulse thresholds (sleepiness %) */
    drowsyAt: number;
    veryDrowsyAt: number;
  };

  /** A run = weeks × 7 nights; every 7th night (Sunday) is a boss night */
  run: { weeks: number; nightsPerWeek: number };

  items: { slots: number };

  /** Skipping a (non-boss) night gives one of these */
  skip: { dopamineBase: number; dopaminePerNight: number };

  /** Dopamine you must earn each night or the run ends: base + perNight·n + accel·n² (n = night − 1), × mult */
  target: { base: number; perNight: number; accel: number; mult: number };

  /** Morning shop */
  shop: {
    /** TESTING: everything in the shop costs 0 (set back to false to restore prices) */
    free: boolean;
    /** Random single offers of any kind (phone / feed / perk / friend / item) */
    offers: number;
    /** How likely each kind is to fill an offer slot */
    offerKindWeights: { phone: number; feed: number; perk: number; friends: number; items: number };
    /** Random packs (any kind, any tier) */
    packOffers: number;
    /** Price of single friend / item offers by rarity */
    friendPrice: { common: number; uncommon: number; rare: number };
    itemPrice: { common: number; uncommon: number; rare: number };
    rerollBase: number;
    rerollStep: number;
    /** Refreshes allowed per morning (friends/apps can add more) */
    maxRefreshes: number;
    /** Pack prices grow this much per night */
    packPriceGrowthPerNight: number;
  };

  apps: { slots: number; rarityWeights: { common: number; uncommon: number; rare: number }; sellValue: { common: number; uncommon: number; rare: number } };

  friends: { slots: number; rarityWeights: { common: number; uncommon: number; rare: number }; unfriendValue: { common: number; uncommon: number; rare: number } };

  /**
   * Promoted-app posts in the feed. Installing one plays a real rewarded ad, then the app
   * lands in your dock. `chances[i]` is the chance of an (i+1)-th app ad that night.
   */
  appAds: { chances: number[]; slotMin: number; slotMax: number };

  /** Real (monetization) ads. See src/ads */
  monetization: {
    /** Rewarded "stay awake" per night (offered only if the target isn't met) */
    revivesPerNight: number;
    reviveSleep: number;
    reviveBatteryPct: number;
  };

  /** Battery only drains when you swipe to the next post. */
  battery: { perSwipe: number };

  /** Ads: always bad, can't be interacted with. Ad Blocker multiplies their frequency per level. */
  ads: { blockFactorPerLevel: number; maxBlockLevel: number };

  /** Repeat-category fatigue. decay 1 = off (default); kept for friends/bosses that may want it */
  tolerance: { decay: number; floor: number };

  rarity: {
    rare: number;
    viral: number;
    rareMult: number;
    viralMult: number;
    rarePerAlgoLevel: number;
    viralPerAlgoLevel: number;
  };

  /** recharge: % of battery the phone gains between nights (battery carries over) */
  /** Between nights: recharge = battery % after falling asleep, sleepRecharge = after Go sleep, deadSleepRecover = sleepiness points you recover when the phone died (it charges to 100%) */
  night: { asleepBonus: number; forgotChargeChance: number; forgotChargeLevel: number; recharge: number; sleepRecharge: number; deadSleepRecover: number };

  combo: {
    /** Chance a (positive-type) post carries a combo */
    chance: number;
    /** A post whose like carries a combo gives this much of its normal like value */
    likeFactor: number;
    mults: number[];
    /** Chance a combo gives flat +🧠 instead of a Mult */
    addChance: number;
    adds: number[];
    /** How many upcoming posts the combo waits for (1 = strictly the next post) */
    windows: number[];
    /** Chance the combo targets the post's own type (else one of its tags / another type) */
    sameTypeChance: number;
  };

  /** Followed accounts: chance that a post of their category comes from one of them */
  follow: { chance: number };
  /** Sharing a post with a friend of its category (one share per friend per night) */
  share: {
    weights: Record<'dopamine' | 'combo' | 'battery' | 'sleep' | 'likes', number>;
    /** 🧠 = post's base like × this (at least `dopamineMin`) */
    dopamineMult: number;
    dopamineMin: number;
    /** The combo share: a small 🧠 now plus a Mult on your next post of that category */
    comboMult: number;
    comboBrainsMult: number;
    comboBrainsMin: number;
    comboWindow: number;
    battery: number;
    sleep: number;
    likes: number;
  };

  /** Reports only last for the current night */
  report: { factor: number; min: number };

  /** "Show more / less <type>": each level is ±stepPct frequency (linear, e.g. 5% per level) */
  typeBias: { stepPct: number; maxLevel: number };

  /** Tag perks: flat dopamine per level on posts with that tag, when SEEN or when LIKED */
  tagPerk: { flatPerLevel: number; likeFlatPerLevel: number; maxLevel: number };

  costs: {
    growth: number;
    battery: number;
    likes: number;
    reports: number;
    follows: number;
    saves: number;
    coffee: number;
    algorithm: number;
    adblock: number;
    typeBias: number;
    /** Feed tweaks get pricier more gently than other upgrades */
    typeBiasGrowth: number;
    tagPerk: number;
  };
}

export type Difficulty = 'easy' | 'normal' | 'hard';

export const BASE: Balance = {
  start: { likes: 5, reports: 1, follows: 1, saves: 1, shares: 1, battery: 100 }, // follows/saves at 1 for testing
  perLevel: { likes: 1, reports: 1, follows: 1, saves: 1, battery: 15 },
  maxUpgradeLevel: 10,

  tags: { min: 0, max: 3, weights: { own: 3, shared: 2, universal: 1 }, signatureBonus: 2 },

  rewards: { positiveMult: 1, negativeMult: 1 },

  sleep: { basePerPost: 2.2, idlePerSec: 0, lateAfterPosts: 35, lateExtra: 1, coffeePerLevel: 0.08, timeRampPerMinute: 0, drowsyAt: 90, veryDrowsyAt: 95 },

  run: { weeks: 3, nightsPerWeek: 7 },

  items: { slots: 3 },

  skip: { dopamineBase: 15, dopaminePerNight: 5 },

  target: { base: 30, perNight: 20, accel: 2.2, mult: 1 },

  shop: {
    free: true,
    offers: 3,
    offerKindWeights: { phone: 3, feed: 3, perk: 3, friends: 1.2, items: 1.8 },
    packOffers: 3,
    friendPrice: { common: 60, uncommon: 90, rare: 140 },
    itemPrice: { common: 25, uncommon: 40, rare: 60 },
    rerollBase: 10, rerollStep: 5, maxRefreshes: 1, packPriceGrowthPerNight: 0.04 },

  // no max apps/friends by default (99 = unlimited; the UI hides the limit)
  apps: { slots: 99, rarityWeights: { common: 0.6, uncommon: 0.3, rare: 0.1 }, sellValue: { common: 15, uncommon: 30, rare: 50 } },

  friends: { slots: 99, rarityWeights: { common: 0.6, uncommon: 0.3, rare: 0.1 }, unfriendValue: { common: 15, uncommon: 30, rare: 50 } },

  appAds: { chances: [0.6, 0.25], slotMin: 6, slotMax: 30 },

  monetization: { revivesPerNight: 1, reviveSleep: 10, reviveBatteryPct: 10 },

  battery: { perSwipe: 2.2 },

  ads: { blockFactorPerLevel: 0.7, maxBlockLevel: 5 },

  tolerance: { decay: 1, floor: 0.25 },

  rarity: { rare: 0.04, viral: 0.006, rareMult: 2, viralMult: 5, rarePerAlgoLevel: 0.008, viralPerAlgoLevel: 0.0025 },

  night: { asleepBonus: 0.15, forgotChargeChance: 0, forgotChargeLevel: 0.4, recharge: 10, sleepRecharge: 20, deadSleepRecover: 50 },

  combo: { chance: 0.3, likeFactor: 0.6, mults: [2, 2, 2, 3], addChance: 0.5, adds: [5, 8, 10, 12, 15], windows: [1, 1, 2, 3], sameTypeChance: 0.6 },

  follow: { chance: 0.08 },
  share: { weights: { dopamine: 4, combo: 2, battery: 1.5, sleep: 1.5, likes: 1 }, dopamineMult: 2, dopamineMin: 10, comboMult: 2, comboBrainsMult: 0.5, comboBrainsMin: 2, comboWindow: 4, battery: 15, sleep: 15, likes: 2 },

  report: { factor: 0.5, min: 0.1 },

  typeBias: { stepPct: 0.05, maxLevel: 10 },

  tagPerk: { flatPerLevel: 1, likeFlatPerLevel: 2, maxLevel: 5 },

  costs: {
    growth: 1.6,
    battery: 60,
    likes: 70,
    reports: 60,
    follows: 120,
    saves: 150,
    coffee: 100,
    algorithm: 150,
    adblock: 80,
    typeBias: 30,
    typeBiasGrowth: 1.25,
    tagPerk: 90,
  },
};

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

export const DIFFICULTIES: Record<Difficulty, { label: string; description: string; overrides: DeepPartial<Balance> }> = {
  easy: {
    label: 'Chill',
    description: 'Softer bad posts, slower sleepiness, cheaper upgrades.',
    overrides: {
      rewards: { negativeMult: 0.5 },
      sleep: { basePerPost: 1.8, idlePerSec: 0 },
      costs: { growth: 1.5 },
      target: { mult: 0.8 },
    },
  },
  normal: { label: 'Normal', description: 'The intended experience.', overrides: {} },
  hard: {
    label: 'Doomscroller',
    description: 'Harsher bad posts, hungrier battery, pricier upgrades, higher targets, and sleepiness that speeds up the longer you stay awake.',
    overrides: {
      rewards: { positiveMult: 0.85, negativeMult: 1.5 },
      // Sleep also builds with real time, faster the longer the night goes on.
      sleep: { basePerPost: 2.5, idlePerSec: 0.3, timeRampPerMinute: 0.12 },
      target: { mult: 1.2 },
      battery: { perSwipe: 2.5 },
      combo: { chance: 0.25 },
      costs: { growth: 1.7 },
    },
  },
};

function deepMerge<T>(base: T, over: DeepPartial<T> | undefined): T {
  if (!over) return base;
  const out: any = Array.isArray(base) ? [...(base as any)] : { ...(base as any) };
  for (const k of Object.keys(over) as (keyof T)[]) {
    const v = (over as any)[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) out[k] = deepMerge((base as any)[k], v);
    else if (v !== undefined) out[k] = v;
  }
  return out;
}

const cache: Partial<Record<Difficulty, Balance>> = {};
export function getBalance(difficulty: Difficulty = 'normal'): Balance {
  return (cache[difficulty] ??= deepMerge(BASE, DIFFICULTIES[difficulty].overrides));
}
