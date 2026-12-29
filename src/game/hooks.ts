/**
 * Hooks: how always-on effects (tonight's boss) change your nights. Each effect is a set of hooks;
 * they apply in order, so flat bonuses (+) before multipliers (×) matter.
 * Descriptions use tokens rendered as chips: [type:x] [kind:x] [mult:x] [see] [like] [+N].
 */
import type { EventHandlers } from './events';
import { NightState, Post } from './types';
import { tr } from '../i18n';

export interface HookState {
  seenCount: number;
  likedCount: number;
  /** First post of this category tonight */
  firstOfType: boolean;
  /** The night as it is when the post shows up (charges left, what you've seen…); missing in some tests */
  night?: NightState;
}

export interface Hooks {
  /** Display name used in breakdowns */
  label?: string;
  /** Transform the dopamine a post gives when seen (applied in hook order) */
  seen?: (v: number, post: Post, s: HookState) => number;
  /** Transform the dopamine a like gives (applied in hook order) */
  like?: (v: number, post: Post, s: HookState) => number;
  /** Multiplies sleepiness gained per post */
  sleepMult?: number;
  /** Extra sleepiness delta for a post (before multipliers) */
  sleepFlat?: (post: Post) => number;
  /** Extra charges per night */
  extraLikes?: number;
  /** Event triggers: react to what happens in a night with actions (see events.ts) */
  on?: EventHandlers;
  /** Reveal: this many more upcoming posts show in the strip */
  foresee?: number;
  /** Extra times a post's Seen / Like counts, after every hook (a retrigger: 1 = it counts twice) */
  seenRepeat?: (post: Post, s: HookState) => number;
  likeRepeat?: (post: Post, s: HookState) => number;
  /** 🧠 added when the night ends (counts for tonight's target), from the night as it ended */
  endBrains?: (n: NightState) => number;
}

export const applySeen = (hooks: Hooks[], v: number, post: Post, s: HookState) => hooks.reduce((acc, h) => (h.seen ? h.seen(acc, post, s) : acc), v);
export const product = (hooks: Hooks[], key: 'sleepMult') => hooks.reduce((acc, h) => acc * (h[key] ?? 1), 1);
export const sum = (hooks: Hooks[], key: 'extraLikes' | 'foresee') => hooks.reduce((acc, h) => acc + (h[key] ?? 0), 0);
export const sleepFlat = (hooks: Hooks[], p: Post) => hooks.reduce((acc, h) => acc + (h.sleepFlat ? h.sleepFlat(p) : 0), 0);


/** Runs the hooks on a post's Seen or Like and records every hook that changed the value. */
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
      steps.push({ source: h.label ?? tr('Effect'), delta: next - acc, ...(mult !== undefined ? { mult } : {}) });
    }
    acc = next;
  }
  return { value: acc, steps };
}
