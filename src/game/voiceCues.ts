/**
 * When the girls speak in the night, and who (decided with the user, 2026-12-20):
 *  - a hand scores: the girl with the most posts in it is there from the start (`idle`, saying nothing). As soon as the
 *    count gets to half tonight's target by itself she says her `win` line, at the whole target her `jackpot` one (2026-12-27).
 * Nothing is heard: the game has no sound for now (removed 2026-12-23; the clips and their player are in git history).
 */
import type { VoiceSlot } from './girlVoices';
import type { Post } from './types';

export interface VoiceCue {
  girl: string;
  /** idle: she's there, but says nothing */
  slot: VoiceSlot | 'idle';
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

/** A hand that has got to `total`: idle, her win line from half tonight's target, her jackpot line from all of it */
export function cashOutCue(postIds: string[], total: number, target: number, posts: Pick<Post, 'id' | 'girl'>[]): VoiceCue | null {
  const girl = potSpeaker(postIds, posts);
  if (!girl || target <= 0) return null;
  return { girl, slot: total >= target ? 'jackpot' : total >= target / 2 ? 'win' : 'idle' };
}
