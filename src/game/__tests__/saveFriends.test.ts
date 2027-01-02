/** The friends that play with your saves (friends.ts: SaveRule, insaves, savesleft, back3) */
import { makeSave } from '../../../test/fixtures';
import { BASE } from '../balance';
import { dealtThisPass, startingDeck } from '../deck';
import { applyResult, Ctx, ctxFromSave, finishNight, handFacts, likeCurrent, nextPost, nightPays, putBack, savesLeft, startNight, toggleSave, upcomingPosts } from '../engine';
import { FRIEND_MAP, friendsOf, friendText } from '../friends';
import { ChainPost, scorePot } from '../hands';
import { objectsForBack } from '../objects';
import { DeckCard, NightState, SaveData } from '../types';

const penta = (saved: number, o: Partial<ChainPost> = {}) => Array.from({ length: 5 }, (_, i): ChainPost => ({ id: `${i}`, type: 'pets', seen: 5, ...(i < saved ? { saved: true } : {}), ...o }));
const score = (posts: ChainPost[], ...ids: string[]) => scorePot(BASE, { posts }, 0, undefined, ids.map((id) => FRIEND_MAP[id]));

/** A feed of pets, without bad posts */
const saveWith = (friends: string[], more: Partial<SaveData> = {}, card: Partial<DeckCard> = {}): SaveData =>
  makeSave({ friends, deck: startingDeck(1).filter((c) => c.type !== 'ads').map((c) => ({ ...c, type: 'pets' as const, ...card })), ...more });
const begin = (save: SaveData) => {
  const ctx = ctxFromSave(save);
  return { ctx, n: startNight(save, 3, ctx) };
};
const card = (n: Pick<NightState, 'deck'>, id: string) => n.deck!.find((c) => c.id === id)!;
/** Saves the post on screen and scrolls on, `k` times */
const keep = (ctx: Ctx, n: NightState, k = 1): NightState => {
  for (let i = 0; i < k; i++) n = nextPost(ctx, toggleSave(ctx, n));
  return n;
};
const layers = (c: Pick<DeckCard, 'rarity' | 'filter' | 'seal'>) => Number(c.rarity !== 'common') + Number(!!c.filter) + Number(!!c.seal);
const won = (ctx: Ctx, n: NightState) => finishNight(ctx, { ...n, earned: n.target, ended: 'target' });

describe('in a hit', () => {
  it('×3 Rush with 3 posts from your saves that score, not with 2', () => {
    const plain = score(penta(0)).mult;
    expect(score(penta(2), 'saved.hit.like.x3').mult).toBe(plain);
    expect(score(penta(3), 'saved.hit.like.x3').mult).toBe(plain * 3);
    // (one that doesn't make the kind doesn't score)
    const odd = penta(3).map((p, i) => (i === 0 ? { ...p, type: 'food' as const } : p));
    expect(score(odd, 'saved.hit.like.x3').mult).toBe(score(odd).mult);
  });

  it('a post from your saves scores once more, with its friends; the others do not', () => {
    const h = score(penta(2), 'rule.backagain');
    expect(h.points).toBe(score(penta(0)).points + 2 * 5);
    expect(score(penta(1), 'rule.backagain', 'pets.seen.4').points).toBe(score(penta(0), 'pets.seen.4').points + 9);
  });

  it('+1 clout each time one scores: twice if it scores twice', () => {
    expect(score(penta(3), 'rule.backpay.1').clout).toBe(3);
    expect(score(penta(0), 'rule.backpay.1').clout).toBeUndefined();
    expect(score(penta(3), 'rule.backpay.1', 'rule.backagain').clout).toBe(6);
    expect(score(penta(1, { seal: 'relatable' }), 'rule.backpay.1').clout).toBe(2);
  });
});

describe('on a target', () => {
  it('counts the posts in your saves, and the saves left', () => {
    const { ctx, n } = begin(saveWith(['saved.each.like.3', 'saves.left.seen.8']));
    const two = keep(ctx, n, 2);
    expect(handFacts(ctx, two)).toMatchObject({ insaves: 2, savesleft: BASE.start.saves - 2 });
    const h = scorePot(ctx.b, { posts: penta(0) }, 0, undefined, ctx.friends, handFacts(ctx, two));
    const plain = score(penta(0));
    expect(h.points).toBe(plain.points + 8 * (BASE.start.saves - 2));
    expect(h.mult).toBe(plain.mult + 6);
    // one brought back is no longer in them, and its save stays used
    expect(handFacts(ctx, putBack(ctx, two, 0))).toMatchObject({ insaves: 1, savesleft: BASE.start.saves - 2 });
  });

  it('a skip gives every saved post +1 Dopamine for good, right away; a like gives nothing', () => {
    const save = saveWith(['rule.savedup.1']);
    const { ctx, n: first } = begin(save);
    const two = keep(ctx, first, 2);
    const ids = two.saved!.map((p) => p.card!);
    const was = two.saved![0].viewReward;
    const n = nextPost(ctx, nextPost(ctx, two));
    expect(n.saved!.map((p) => p.viewReward)).toEqual([was + 2, was + 2]);
    for (const id of ids) expect(card(n, id).bonus).toBe(2);
    expect(n.deck!.filter((c) => c.bonus)).toHaveLength(2);
    expect(putBack(ctx, n, 0).posts[putBack(ctx, n, 0).index].viewReward).toBe(was + 2);
    const liked = nextPost(ctx, likeCurrent(n, ctx));
    expect(liked.saved![0].viewReward).toBe(was + 2);
    expect(applyResult(save, won(ctx, n)).deck.find((c) => c.id === ids[0])!.bonus).toBe(2);
  });

  it('a random object for the 1st post liked from the saves only, if there is room', () => {
    const save = saveWith(['rule.backobject']);
    const { ctx, n } = begin(save);
    const two = keep(ctx, n, 2);
    const gets = (was: NightState, objects: string[] = []) => {
      const on = putBack(ctx, was, 0);
      const now = likeCurrent(on, ctx);
      return { now, got: objectsForBack({ objects }, friendsOf(save), on, now, ctx.b) };
    };
    const one = gets(two);
    expect(one.got).toHaveLength(1);
    expect(gets(two, ['make.pets', 'make.pets']).got).toHaveLength(0);
    expect(gets(one.now).got).toHaveLength(0);
    // a like on a post of the feed isn't one
    expect(objectsForBack({ objects: [] }, friendsOf(save), two, likeCurrent(two, ctx), ctx.b)).toHaveLength(0);
  });

  it('about 1 in 4 saved posts gets a layer, once you scroll on, and saving it twice is no second chance', () => {
    let got = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const save = saveWith(['rule.savelayer']);
      const ctx = ctxFromSave(save);
      const n = startNight(save, seed, ctx);
      const id = n.posts[0].card!;
      const saved = toggleSave(ctx, n);
      expect(layers(card(saved, id))).toBe(0);
      const on = nextPost(ctx, saved);
      const again = nextPost(ctx, toggleSave(ctx, toggleSave(ctx, saved)));
      expect(card(again, id)).toEqual(card(on, id));
      // the post waiting in your saves has it too
      expect(layers(on.saved![0])).toBe(layers(card(on, id)));
      got += layers(card(on, id));
    }
    expect(got).toBeGreaterThan(70);
    expect(got).toBeLessThan(130);
  });
});

describe('when you beat the target', () => {
  it('+1 clout for each post still saved', () => {
    const { ctx, n } = begin(saveWith(['rule.savedpay.1']));
    expect(nightPays(ctx, n)).toEqual([]);
    expect(nightPays(ctx, keep(ctx, n, 3))).toEqual([{ id: 'rule.savedpay.1', clout: 3 }]);
  });

  it('your saves stay for the next one: they use their saves, and the feed does not deal them', () => {
    const save = saveWith(['rule.keepsaves', 'rule.savedup.1']);
    const { ctx, n: first } = begin(save);
    const n = nextPost(ctx, keep(ctx, first, 3));
    const ids = n.saved!.map((p) => p.card!);
    const after = applyResult(save, won(ctx, n));
    expect(after.kept).toEqual(ids);
    const next = begin(after);
    expect(next.n.saved!.map((p) => p.card)).toEqual(ids);
    expect(next.n.saved!.map((p) => p.viewReward)).toEqual(n.saved!.map((p) => p.viewReward));
    expect(new Set([...next.n.saved!, next.n.posts[0]].map((p) => p.id)).size).toBe(4);
    expect(savesLeft(next.ctx, next.n)).toBe(BASE.start.saves - 3);
    const coming = [next.n.posts[0], ...upcomingPosts(next.ctx, next.n, 80)].map((p) => p.card!);
    expect(coming.filter((id) => ids.includes(id))).toEqual([]);
    expect(new Set(coming.slice(0, after.deck.length - 3)).size).toBe(after.deck.length - 3);
    for (const id of ids) expect(dealtThisPass(next.n).has(id)).toBe(true);
    // brought back, it's liked as any other
    const back = putBack(next.ctx, next.n, 0);
    expect(back.posts[back.index].card).toBe(ids[0]);
    expect(likeCurrent(back, next.ctx).pot!.posts[0]).toMatchObject({ saved: true });
    // and it's in the feed again on the target after
    const end = applyResult(after, won(next.ctx, { ...back, saved: [] }));
    expect(end.kept).toBeUndefined();
  });

  it('only with the friend, only if you beat it, and never more than your saves', () => {
    const save = saveWith(['rule.keepsaves']);
    const { ctx, n } = begin(save);
    const three = keep(ctx, n, 3);
    expect(finishNight(ctx, { ...three, ended: 'hands' }).kept).toBeUndefined();
    const plain = begin(saveWith([]));
    expect(won(plain.ctx, keep(plain.ctx, plain.n, 3)).kept).toBeUndefined();
    const after = applyResult(save, won(ctx, three));
    const none = { ...ctxFromSave(after), b: { ...ctx.b, start: { ...ctx.b.start, saves: 0 } } };
    expect(startNight(after, 3, none).saved).toBeUndefined();
    // a post that left your feed in the shop is gone
    const gone = { ...after, deck: after.deck.filter((c) => c.id !== after.kept![0]) };
    expect(begin(gone).n.saved).toHaveLength(2);
  });
});

it('their texts', () => {
  const text = (id: string) => friendText(FRIEND_MAP[id]);
  expect(text('rule.savedup.1')).toBe('When you [skip:Skip] a good post, I make each post in your [save:Saves] give +1 Dopamine more');
  expect(text('saved.each.like.3')).toBe('On every hit, I give +3 Rush for each post in your [save:Saves]');
  expect(text('saves.left.seen.8')).toBe('On every hit, I give +8 Dopamine for each [save:Save] you have left');
  expect(text('saved.hit.like.x3')).toBe('When 3 or more posts you brought back from your [save:Saves] score in a hit, I give ×3 Rush');
});
