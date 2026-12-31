/** The friends that use a post's own likes and skips (friends.ts: PostCount, thirdlike, skipup, makeover) */
import { makeSave } from '../../../test/fixtures';
import { BASE } from '../balance';
import { startingDeck } from '../deck';
import { applyResult, ctxFromSave, finishNight, likeCurrent, nextPost, startNight } from '../engine';
import { FRIEND_MAP, friendText } from '../friends';
import { ChainPost, scorePot } from '../hands';
import { DeckCard, NightState, SaveData } from '../types';

const penta = (o: Partial<ChainPost> = {}) => Array.from({ length: 5 }, (_, i): ChainPost => ({ id: `${i}`, type: 'pets', seen: 5, likes: 1, ...o }));
const score = (posts: ChainPost[], ...ids: string[]) => scorePot(BASE, { posts }, 0, undefined, ids.map((id) => FRIEND_MAP[id]));

/** A feed with no bad posts, every post with these counts */
const saveWith = (friends: string[], card: Partial<DeckCard> = {}): SaveData =>
  makeSave({ friends, deck: startingDeck(1).filter((c) => c.type === 'pets').map((c) => ({ ...c, ...card })) });
const begin = (save: SaveData) => {
  const ctx = ctxFromSave(save);
  return { ctx, n: startNight(save, 3, ctx) };
};
const cardOn = (n: NightState) => n.posts[n.index].card!;
const card = (n: Pick<NightState, 'deck'>, id: string) => n.deck!.find((c) => c.id === id)!;

describe('scoring', () => {
  it('+2 Dopamine for each like the post has had', () => {
    expect(score(penta({ likes: 1 }), 'likes.seen.2').points).toBe(55 + 5 * 2);
    const h = score(penta({ likes: 4 }), 'likes.seen.2');
    expect(h.points).toBe(55 + 5 * 8);
    // (what the animation shows)
    expect(h.cards[0].at(-1)!.by).toMatchObject({ hit: { add: 8, delta: 8 } });
  });

  it('first likes only', () => {
    expect(score(penta(), 'firstlike.seen.5').points).toBe(55 + 25);
    expect(score(penta({ likes: 2 }), 'firstlike.seen.5').points).toBe(55);
  });

  it('5 likes and 3 skips are enough, one fewer is not', () => {
    const plain = score(penta()).mult;
    expect(score(penta({ likes: 4 }), 'liked5.like.x1.5').mult).toBe(plain);
    expect(score(penta({ likes: 5 }), 'liked5.like.x1.5').mult).toBeCloseTo(plain * 1.5 ** 5, 0);
    expect(score(penta({ scrolls: 2 }), 'skipped3.like.x1.5').mult).toBe(plain);
    expect(score(penta({ scrolls: 3 }), 'skipped3.like.x1.5').mult).toBeCloseTo(plain * 1.5 ** 5, 0);
  });
});

describe('in a night', () => {
  const hit = (save: SaveData) => {
    const { ctx, n: first } = begin(save);
    let n = first;
    const ids: string[] = [];
    while (!n.hands?.length) {
      ids.push(cardOn(n));
      n = likeCurrent(n, ctx);
      if (!n.hands?.length) n = nextPost(ctx, n);
    }
    return { n, ids };
  };

  it('the like that puts a post in the hit counts', () => {
    expect(hit(saveWith(['likes.seen.2'], { likes: 2 })).n.hands![0].points).toBe(55 + 5 * 6);
    expect(hit(saveWith(['firstlike.seen.5'])).n.hands![0].points).toBe(55 + 25);
  });

  it('the skips of the posts that got ×1.5 go back to 0, once they score', () => {
    const { n, ids } = hit(saveWith(['skipped3.like.x1.5'], { scrolls: 3 }));
    for (const id of ids) expect(card(n, id).scrolls).toBe(0);
    expect(n.deck!.filter((c) => c.scrolls === 3)).toHaveLength(n.deck!.length - 5);
    // without it, or with too few skips, they stay
    const other = hit(saveWith([], { scrolls: 3 }));
    expect(card(other.n, other.ids[0]).scrolls).toBe(3);
    const few = hit(saveWith(['skipped3.like.x1.5'], { scrolls: 2 }));
    expect(card(few.n, few.ids[0]).scrolls).toBe(2);
  });

  it('the 3rd like pays clout, right then; the others nothing', () => {
    const pay = (likes: number, ...friends: string[]) => {
      const { ctx, n } = begin(saveWith(friends, { likes }));
      return likeCurrent(n, ctx).sealBank ?? 0;
    };
    expect(pay(2, 'rule.thirdlike.2')).toBe(2);
    expect(pay(1, 'rule.thirdlike.2')).toBe(0);
    expect(pay(3, 'rule.thirdlike.2')).toBe(0);
    expect(pay(2, 'rule.copy', 'rule.thirdlike.2')).toBe(4);
  });

  it('a skipped post gives more dopamine for the rest of the run; a liked one does not', () => {
    const save = saveWith(['rule.skipup.2']);
    const { ctx, n: first } = begin(save);
    const [a] = [cardOn(first)];
    let n = nextPost(ctx, first);
    const b = cardOn(n);
    n = nextPost(ctx, likeCurrent(n, ctx));
    expect(card(n, a).bonus).toBe(2);
    expect(card(n, b).bonus).toBeUndefined();
    const after = applyResult(save, { ...finishNight(ctx, { ...n, ended: 'hands' }), passed: true });
    expect(after.deck.find((c) => c.id === a)!.bonus).toBe(2);
    // it comes back with it
    const next = begin(after);
    let m = next.n;
    while (cardOn(m) !== a) m = nextPost(next.ctx, likeCurrent(m, next.ctx));
    expect(m.posts[m.index].viewReward).toBe(BASE.categories.pets.view[0] + 2);
  });

  it('the 3rd skip gives a random layer, and only the 3rd; a post with all three keeps them', () => {
    const skip = (c: Partial<DeckCard>) => {
      const { ctx, n } = begin(saveWith(['rule.makeover'], c));
      return card(nextPost(ctx, n), cardOn(n));
    };
    const layers = (c: DeckCard) => Number(c.rarity !== 'common') + Number(!!c.filter) + Number(!!c.seal);
    expect(layers(skip({ scrolls: 2 }))).toBe(1);
    expect(layers(skip({ scrolls: 1 }))).toBe(0);
    expect(layers(skip({ scrolls: 3 }))).toBe(0);
    const full = { rarity: 'viral', filter: 'goldhour', seal: 'relatable' } as const;
    expect(skip({ scrolls: 2, ...full })).toMatchObject(full);
  });
});

it('their texts', () => {
  const text = (id: string) => friendText(FRIEND_MAP[id]);
  expect(text('likes.seen.2')).toBe("When a post scores, I give +2 Dopamine for each time you've [like:Liked] it this run");
  expect(text('liked5.like.x1.5')).toBe("When a post you've [like:Liked] 5 or more times this run scores, I give ×1.5 Rush");
  expect(text('skipped3.like.x1.5')).toBe("When a post you've [skip:Skipped] 3 or more times this run scores, I give ×1.5 Rush and its [skip:Skips] go back to 0");
  expect(text('rule.skipup.2')).toBe('When you [skip:Skip] a good post, I make it give +2 Dopamine more for the rest of the run');
});
