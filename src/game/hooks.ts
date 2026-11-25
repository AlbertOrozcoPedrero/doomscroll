/**
 * Hooks: how friends (and the location) change your nights. A friend's effect is a set of hooks; they
 * apply LEFT → RIGHT in the order you hold them, so flat bonuses (+) before multipliers (×) matter.
 * Descriptions use tokens rendered as chips: [type:x] [kind:x] [mult:x] [see] [like] [+N].
 */
import type { EventHandlers } from './events';
import { ActiveCombo, FriendState, NightState, Post, RunInfo, TypeId } from './types';

export interface HookState {
  seenCount: number;
  likedCount: number;
  activeCombos: ActiveCombo[];
  /** First post of this category tonight */
  firstOfType: boolean;
  /** The night as it is when the post shows up (charges left, what you've seen…); missing in some tests */
  night?: NightState;
  /** The run (counters that last, empty friend slots, category of the night…); missing in some tests */
  run?: RunInfo;
}

export interface Hooks {
  /** Display name used in breakdowns (set by friendHooks) */
  label?: string;
  /** Free shop refreshes every morning */
  freeRefreshes?: number;
  /** Transform the dopamine a post gives when seen (applied in friend order) */
  seen?: (v: number, post: Post, s: HookState) => number;
  /** Transform the dopamine a like gives (applied in friend order) */
  like?: (v: number, post: Post, s: HookState) => number;
  /** Multiplies sleepiness gained per post */
  sleepMult?: number;
  /** Extra sleepiness delta for a post (before multipliers) */
  sleepFlat?: (post: Post) => number;
  /** Multiplies battery used per swipe */
  batteryMult?: number;
  /** Multiplies how often a type appears */
  typeWeight?: (type: TypeId) => number;
  /** Added to every combo's multiplier when it fires */
  comboBonus?: number;
  /** Chance (0–1) that a good post carries a combo that starts as soon as it is SEEN */
  seenComboChance?: number;
  /** Added to the chance that a like on a good post carries an extra (sleep / next post / item / pack) */
  likeBonusChance?: number;
  /** Extra charges per night */
  extraLikes?: number;
  extraReports?: number;
  extraShares?: number;
  /** Event triggers: react to what happens in a night with actions (see events.ts) */
  on?: EventHandlers;
  /** Set by friendHooks: whose hooks these are (a friend who left tonight stops working) */
  friendId?: string;
  /** Extra save charges per night */
  extraSaves?: number;
  /** Reveal: this many more upcoming posts show in the strip */
  foresee?: number;
  /** Extra times a post's Seen / Like counts, after every friend and boss (a retrigger: 1 = it counts twice) */
  seenRepeat?: (post: Post, s: HookState) => number;
  likeRepeat?: (post: Post, s: HookState) => number;
  /** 🧠 added when the night ends (counts for tonight's target), from the night as it ended */
  endBrains?: (n: NightState, run: RunInfo | undefined) => number;
  /** Boss nights have no boss */
  noBoss?: boolean;
  /** Morning / shop: chance of a random item when you open a pack */
  packItemChance?: number;
  /** Morning: copy a random item in your bag */
  morningCopyItem?: boolean;
  /** Shop: Boost packs cost nothing */
  freeBoostPacks?: boolean;
  /** Miss the target with at least `minPct` of it: you survive (start the next night at `sleepPct` sleepiness) and this friend leaves */
  survive?: { minPct: number; sleepPct: number };
  /** Unfriending them does something: turn tonight's boss off / (after `afterNights` nights with you) a random friend of that rarity you don't have joins */
  onUnfriend?: { kind: 'bossOff' } | { kind: 'summon'; afterNights: number; rarity: 'common' | 'uncommon' | 'rare' | 'legend' };
  /** Leaves you when the night is banked, once this is true */
  leavesWhen?: (state: FriendState, run: RunInfo) => boolean;
}

export const applySeen = (hooks: Hooks[], v: number, post: Post, s: HookState) => hooks.reduce((acc, h) => (h.seen ? h.seen(acc, post, s) : acc), v);
export const applyLike = (hooks: Hooks[], v: number, post: Post, s: HookState) => hooks.reduce((acc, h) => (h.like ? h.like(acc, post, s) : acc), v);
export const product = (hooks: Hooks[], key: 'sleepMult' | 'batteryMult') => hooks.reduce((acc, h) => acc * (h[key] ?? 1), 1);
export const sum = (hooks: Hooks[], key: 'comboBonus' | 'extraLikes' | 'extraReports' | 'extraShares' | 'extraSaves' | 'foresee' | 'freeRefreshes' | 'seenComboChance' | 'likeBonusChance' | 'packItemChance') => hooks.reduce((acc, h) => acc + (h[key] ?? 0), 0);
export const typeWeightMult = (hooks: Hooks[], t: TypeId) => hooks.reduce((acc, h) => acc * (h.typeWeight ? h.typeWeight(t) : 1), 1);
export const sleepFlat = (hooks: Hooks[], p: Post) => hooks.reduce((acc, h) => acc + (h.sleepFlat ? h.sleepFlat(p) : 0), 0);


/** Same as applySeen/applyLike but records every friend that changed the value. */
export function applyTraced(
  hooks: Hooks[],
  which: 'seen' | 'like',
  v: number,
  post: Post,
  s: HookState,
): { value: number; steps: { source: string; delta: number; mult?: number }[] } {
  const steps: { source: string; delta: number; mult?: number }[] = [];
  let acc = v;
  for (const h of hooks) {
    const fn = which === 'seen' ? h.seen : h.like;
    if (!fn) continue;
    const next = Math.round(fn(acc, post, s));
    if (next !== acc) {
      // Is this hook a multiplier here? Probe it with two sizes: same ratio both times → "Mult ×r".
      let mult: number | undefined;
      if (acc > 0) {
        const r1 = fn(100, post, s) / 100;
        const r2 = fn(200, post, s) / 200;
        if (Math.abs(r1 - r2) < 1e-9 && Math.abs(r1 - 1) > 1e-9) mult = Math.round(r1 * 100) / 100;
      }
      steps.push({ source: h.label ?? 'Friend', delta: next - acc, ...(mult !== undefined ? { mult } : {}) });
    }
    acc = next;
  }
  return { value: acc, steps };
}
