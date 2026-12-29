/**
 * A post's own Seen (its chips) and Like (its Mult), scored in named stages. Its rarity, filter, hashtag and your
 * friends are not here: they work on the hand it scores in (hands.ts cardSteps).
 *
 *   points     +Points (night buffs, category upgrades)
 *   hooks      tonight's boss (hooks: free-form functions)
 *   retrigger  "counts N×" (hooks that retrigger)
 *
 * Every source says what it does as ScoreOps (stage + side + kind); runStages applies them stage by stage,
 * in the order they were given within a stage. Seen and Like are scored separately (a side never reads the other).
 * The golden snapshot (__tests__/scoringGolden.test.ts) pins the exact numbers and steps.
 */
import type { Balance } from './balance';
import type { Hooks, HookState } from './hooks';
import { applyTraced } from './hooks';
import type { Post, Step } from './types';
import { tr } from '../i18n';

export const STAGES = ['points', 'hooks', 'retrigger'] as const;
export type Stage = (typeof STAGES)[number];
export type Side = 'seen' | 'like';

export interface ScoreOp {
  stage: Exclude<Stage, 'hooks'>;
  /** which value it changes */
  side: Side | 'both';
  /** add: +value 🧠 · x: ×value */
  kind: 'add' | 'x';
  value: number;
  /** the step's label */
  label: string;
  /** part of what the post itself shows (its own Points), not a bonus from elsewhere */
  own?: boolean;
}

export interface Scored {
  view: number;
  like: number;
  viewSteps: Step[];
  likeSteps: Step[];
  /** the post's own Points */
  ownView: number;
  ownLike: number;
}

const r2 = (m: number) => Math.round(m * 100) / 100;

/** Applies the ops (and the hooks stage) to a post's base Seen / Like, stage by stage. */
export function runStages(
  b: Balance,
  base: { view: number; like: number; viewSteps: Step[]; likeSteps: Step[] },
  ops: ScoreOp[],
  hooks?: { hooks: Hooks[]; post: Post; state: HookState },
): Scored {
  const val: Record<Side, number> = { seen: base.view, like: base.like };
  const own: Record<Side, number> = { seen: base.view, like: base.like };
  const steps: Record<Side, Step[]> = { seen: [...base.viewSteps], like: [...base.likeSteps] };
  const sides = (s: ScoreOp['side']): Side[] => (s === 'both' ? ['seen', 'like'] : [s]);
  const times = (side: Side, m: number, source: string) => {
    const v = val[side];
    if (v <= 0 || m === 1) return;
    const next = Math.max(b.rewards.minPositive, Math.round(v * m));
    if (next !== v) steps[side].push({ source, delta: next - v, mult: r2(m) });
    val[side] = next;
  };

  for (const stage of STAGES) {
    if (stage === 'hooks') {
      if (!hooks) continue;
      for (const side of ['seen', 'like'] as const) {
        const t = applyTraced(hooks.hooks, side, val[side], hooks.post, hooks.state);
        val[side] = t.value;
        steps[side].push(...t.steps);
      }
      continue;
    }
    for (const o of ops.filter((x) => x.stage === stage))
      for (const side of sides(o.side)) {
        if (o.kind === 'add') {
          if (!o.value) continue;
          steps[side].push({ source: o.label, delta: o.value });
          val[side] += o.value;
          if (o.own) own[side] += o.value;
        } else times(side, o.value, o.label);
      }
  }
  return { view: val.seen, like: val.like, viewSteps: steps.seen, likeSteps: steps.like, ownView: own.seen, ownLike: own.like };
}

// ——— what each source does, as ops ———

/** Hooks that retrigger: Seen / Like count again after every hook */
export function retriggerOps(hooks: Hooks[], post: Post, s: HookState): ScoreOp[] {
  const out: ScoreOp[] = [];
  for (const h of hooks) {
    const rs = h.seenRepeat ? Math.max(0, Math.round(h.seenRepeat(post, s))) : 0;
    const rl = h.likeRepeat ? Math.max(0, Math.round(h.likeRepeat(post, s))) : 0;
    const who = h.label ?? tr('Effect');
    if (rs) out.push({ stage: 'retrigger', side: 'seen', kind: 'x', value: 1 + rs, label: tr`${who} (counts ${rs + 1}×)` });
    if (rl) out.push({ stage: 'retrigger', side: 'like', kind: 'x', value: 1 + rl, label: tr`${who} (counts ${rl + 1}×)` });
  }
  return out;
}
