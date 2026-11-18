/**
 * Every tunable number in the game lives here.
 * Difficulty presets are partial overrides that get deep-merged onto BASE.
 */

export interface Balance {
  start: { likes: number; reports: number; follows: number; saves: number; battery: number };
  /** Gained per upgrade level */
  perLevel: { likes: number; reports: number; follows: number; saves: number; battery: number };
  maxUpgradeLevel: number;

  tags: { min: number; max: number; /** chance a tag comes from the type's/channel's favourites */ affinity: number };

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
  };

  /** Battery only drains when you swipe to the next post. */
  battery: { perSwipe: number };

  /** Ads: always bad, can't be interacted with. Ad Blocker multiplies their frequency per level. */
  ads: { blockFactorPerLevel: number; maxBlockLevel: number };

  tolerance: { decay: number; floor: number };

  rarity: {
    rare: number;
    viral: number;
    rareMult: number;
    viralMult: number;
    rarePerAlgoLevel: number;
    viralPerAlgoLevel: number;
  };

  night: { asleepBonus: number; forgotChargeChance: number; forgotChargeLevel: number };

  combo: {
    /** Chance a (positive-type) post carries a combo */
    chance: number;
    mults: number[];
    /** How many upcoming posts the combo waits for (1 = strictly the next post) */
    windows: number[];
    /** Chance the combo targets the post's own type (else one of its tags / another type) */
    sameTypeChance: number;
  };

  follow: { sharePerChannel: number; maxShare: number };

  report: { factor: number; min: number; recoveryPerNight: number };

  /** "Show more / less <type>" in the shop. Weight = step ^ level */
  typeBias: { step: number; maxLevel: number };

  /** Tag perks: flat dopamine bonus per level on posts with that tag */
  tagPerk: { flatPerLevel: number; maxLevel: number };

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
    tagPerk: number;
  };
}

export type Difficulty = 'easy' | 'normal' | 'hard';

export const BASE: Balance = {
  start: { likes: 5, reports: 1, follows: 0, saves: 0, battery: 100 },
  perLevel: { likes: 1, reports: 1, follows: 1, saves: 1, battery: 15 },
  maxUpgradeLevel: 10,

  tags: { min: 0, max: 3, affinity: 0.7 },

  rewards: { positiveMult: 1, negativeMult: 1 },

  sleep: { basePerPost: 2.2, idlePerSec: 0.25, lateAfterPosts: 35, lateExtra: 1, coffeePerLevel: 0.08 },

  battery: { perSwipe: 2.2 },

  ads: { blockFactorPerLevel: 0.7, maxBlockLevel: 5 },

  tolerance: { decay: 0.85, floor: 0.25 },

  rarity: { rare: 0.08, viral: 0.015, rareMult: 2, viralMult: 5, rarePerAlgoLevel: 0.015, viralPerAlgoLevel: 0.006 },

  night: { asleepBonus: 0.15, forgotChargeChance: 0.15, forgotChargeLevel: 0.4 },

  combo: { chance: 0.3, mults: [2, 2, 2, 3], windows: [1, 1, 2, 3], sameTypeChance: 0.6 },

  follow: { sharePerChannel: 0.12, maxShare: 0.45 },

  report: { factor: 0.5, min: 0.1, recoveryPerNight: 0.15 },

  typeBias: { step: 1.35, maxLevel: 3 },

  tagPerk: { flatPerLevel: 1, maxLevel: 5 },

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
    typeBias: 70,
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
      sleep: { basePerPost: 1.8, idlePerSec: 0.15 },
      costs: { growth: 1.5 },
    },
  },
  normal: { label: 'Normal', description: 'The intended experience.', overrides: {} },
  hard: {
    label: 'Doomscroller',
    description: 'Harsher bad posts, hungrier battery, pricier upgrades.',
    overrides: {
      rewards: { positiveMult: 0.85, negativeMult: 1.5 },
      sleep: { basePerPost: 2.5 },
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
