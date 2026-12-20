/**
 * When the girls speak in the night, and who (decided with the user, 2026-12-20):
 *  - a cash out: the girl with the most posts in that pot says her `win` line, or `jackpot` when that one cash out is
 *    worth at least half tonight's target; a jackpot always speaks, a plain win only if no girl spoke for a while;
 *  - the pot is lost (an Ad breaks it, or the night ends with it unbanked): that pot's girl says `bust`, always.
 * Pure: the screen plays what these return (src/audio/sound.ts).
 */
import type { VoiceSlot } from './girlVoices';
import type { Post } from './types';

/** a plain win stays quiet if a girl spoke less than this long ago */
export const VOICE_COOLDOWN_MS = 20_000;

export interface VoiceCue {
  girl: string;
  slot: VoiceSlot;
  /** speaks even inside the cooldown */
  always: boolean;
}

/** The girl with the most posts among these (ties: the one whose post came last); null if none is a girl's post */
export function potSpeaker(postIds: string[], posts: Pick<Post, 'id' | 'girl'>[]): string | null {
  const girlOf = new Map(posts.map((p) => [p.id, p.girl]));
  const count = new Map<string, number>();
  const last = new Map<string, number>();
  postIds.forEach((id, i) => {
    const g = girlOf.get(id);
    if (!g) return;
    count.set(g, (count.get(g) ?? 0) + 1);
    last.set(g, i);
  });
  let best: string | null = null;
  for (const [g, n] of count) {
    const b = best === null ? -1 : count.get(best)!;
    if (n > b || (n === b && last.get(g)! > last.get(best!)!)) best = g;
  }
  return best;
}

/** A cash out worth `total`: her jackpot line if it's at least half tonight's target */
export function cashOutCue(postIds: string[], total: number, target: number, posts: Pick<Post, 'id' | 'girl'>[]): VoiceCue | null {
  const girl = potSpeaker(postIds, posts);
  if (!girl) return null;
  const jackpot = target > 0 && total >= target / 2;
  return { girl, slot: jackpot ? 'jackpot' : 'win', always: jackpot };
}

/** A pot that was lost */
export function bustCue(postIds: string[], posts: Pick<Post, 'id' | 'girl'>[]): VoiceCue | null {
  const girl = potSpeaker(postIds, posts);
  return girl ? { girl, slot: 'bust', always: true } : null;
}
