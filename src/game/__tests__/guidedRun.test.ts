/** The guided run (docs/guided-run.md), played step by step on the real engine: every step must do what its script says. */
import { BASE } from '../balance';
import { applyObject, applyObjectWhy, applyResult, ctxFromSave, finishNight, likeCurrent, nextPost, putBack, savesLeft, skipsLeft, startNight, toggleSave, upcomingPosts } from '../engine';
import { buyFriend, buyObject } from '../friendShop';
import { GUIDED_CLOUT, GUIDED_DAY, GUIDED_FRIEND, GUIDED_LEVEL, GUIDED_OBJECT, guidedSave, guidedShop } from '../guidedRun';
import { applyPack, buyObjectPack, closeObjectPack } from '../objectPack';
import { bossFor } from '../run';
import { ensureShop } from '../shop';
import { useUp } from '../objects';
import type { NightState, Post, SaveData } from '../types';

const kind = (p: Post) => p.bad ?? p.type;
const on = (n: NightState) => kind(n.posts[n.index]);
const pot = (n: NightState) => (n.pot?.posts ?? []).map((p) => p.type);

function firstTarget(): SaveData {
  const save = guidedSave();
  const ctx = ctxFromSave(save);
  let n = startNight(save);
  const like = () => { n = likeCurrent(n, ctx); if (!n.ended) n = nextPost(ctx, n); };
  expect(n.target).toBe(120);
  expect(on(n)).toBe('pets');
  expect(upcomingPosts(ctx, n).map(kind)).toEqual(['travel', 'pets', 'food']);
  like();
  expect(on(n)).toBe('travel');
  const skips = skipsLeft(ctx, n);
  n = nextPost(ctx, n);
  expect(skipsLeft(ctx, n)).toBe(skips - 1);
  expect(on(n)).toBe('pets');
  like();
  // your ex is next: the Food post is safe in your saves
  expect(on(n)).toBe('food');
  expect(kind(upcomingPosts(ctx, n)[0])).toBe('ex');
  n = nextPost(ctx, toggleSave(ctx, n));
  expect(savesLeft(ctx, n)).toBe(BASE.start.saves - 1);
  expect(on(n)).toBe('ex');
  expect(pot(n)).toEqual(['pets']);
  n = nextPost(ctx, n);
  expect(skipsLeft(ctx, n)).toBe(skips - 1);
  for (const w of ['pets', 'pets', 'food']) {
    expect(on(n)).toBe(w);
    like();
  }
  expect(pot(n)).toEqual(['pets', 'pets', 'pets', 'food']);
  expect(on(n)).toBe('travel');
  n = putBack(ctx, n, 0);
  expect(on(n)).toBe('food');
  like();
  expect(n.hands).toMatchObject([{ id: 'full', points: 45, mult: 5, total: 225 }]);
  expect(n.ended).toBe('target');
  expect(save.clout).toBe(GUIDED_CLOUT);
  return guidedShop(applyResult(save, finishNight(ctx, n)));
}

it('the first target: a Triple-Double beats it, and it pays 6', () => {
  const s = firstTarget();
  expect(s.day).toBe(GUIDED_DAY + 1);
  expect(s.lastPayout).toMatchObject({ night: 3, likes: 2, interest: 1, total: 6 });
  expect(s.clout).toBe(12);
  expect(bossFor(s, s.day)).toBe('loweffort');
});

it('the shop, then the boss: a Penta beats it', () => {
  let s = ensureShop(firstTarget());
  s = buyFriend(s, s.shop!.friends![0].id);
  expect([s.friends, s.clout]).toEqual([[GUIDED_FRIEND], 8]);
  s = buyObject(s, s.shop!.objects![0].id);
  expect([s.objects, s.clout]).toEqual([[GUIDED_OBJECT], 5]);
  s = buyObjectPack(s, s.shop!.objectPacks![0].id);
  expect(s.clout).toBe(1);
  expect(s.objectPack!.objects).toHaveLength(3);
  s = closeObjectPack(applyPack(s, s.objectPack!.objects.indexOf(GUIDED_LEVEL), []));
  expect(s.handLevels).toEqual({ five: 1 });

  const ctx = ctxFromSave(s);
  let n = startNight(s);
  expect(n.target).toBe(500);
  expect([on(n), ...upcomingPosts(ctx, n, 4).map(kind)]).toEqual(['pets', 'pets', 'travel', 'food', 'fitness']);
  for (let i = 0; i < 2; i++) n = nextPost(ctx, likeCurrent(n, ctx));
  expect(applyObjectWhy(ctx, n, GUIDED_OBJECT)).toBeNull();
  n = applyObject(ctx, n, GUIDED_OBJECT);
  expect(useUp(s, 0).objects).toEqual([]);
  for (let i = 0; i < 3; i++) {
    expect(on(n)).toBe('pets');
    n = likeCurrent(n, ctx);
    if (!n.ended) n = nextPost(ctx, n);
  }
  expect(n.hands).toMatchObject([{ id: 'five', points: 90, mult: 10, total: 900 }]);
  expect(n.ended).toBe('target');
});
