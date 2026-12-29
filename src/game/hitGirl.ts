/**
 * The girl whose sticker is there while a hit scores (decided with the user, 2026-12-20): the one with the most posts in it.
 * She says hello from the start, cheers from half the target, and is over the moon from all of it (2026-12-27).
 */
import type { Post } from './types';

export interface HitGirl {
  girl: string;
  mood: 'hello' | 'win' | 'jackpot';
}

/** The girl with the most posts among these (ties: the one whose post came last); null if none is a girl's post */
export function mostPosts(postIds: string[], posts: Pick<Post, 'id' | 'girl'>[]): string | null {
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

/** A hand that has got to `total`: who is there, and how she looks */
export function hitGirl(postIds: string[], total: number, target: number, posts: Pick<Post, 'id' | 'girl'>[]): HitGirl | null {
  const girl = mostPosts(postIds, posts);
  if (!girl || target <= 0) return null;
  return { girl, mood: total >= target ? 'jackpot' : total >= target / 2 ? 'win' : 'hello' };
}
