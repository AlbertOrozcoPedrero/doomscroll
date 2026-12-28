/** Every post of your feed counts how many times you've liked it and scrolled it away this run (DeckCard.likes / scrolls) */
import { startingDeck } from '../deck';
import { applyResult, ctxFromSave, finishNight, likeCurrent, nextPost, startNight, toggleSave } from '../engine';
import { copyCard } from '../objectUse';
import { NightState } from '../types';
import { makeSave } from '../../../test/fixtures';

const save = makeSave({ deck: startingDeck(1).filter((c) => c.type !== 'ads') });
const ctx = ctxFromSave(save);
const start = () => startNight(save, 3, ctx);
const on = (n: NightState) => n.posts[n.index].card!;
const card = (n: Pick<NightState, 'deck'>, id: string) => n.deck!.find((c) => c.id === id)!;

it('a like and a scroll away count on the post\'s own card; saving it is neither', () => {
  let n = start();
  const [a] = [on(n)];
  n = nextPost(ctx, n);
  expect(card(n, a)).toMatchObject({ scrolls: 1 });
  expect(card(n, a).likes).toBeUndefined();
  const b = on(n);
  n = nextPost(ctx, likeCurrent(n, ctx));
  expect(card(n, b)).toMatchObject({ likes: 1 });
  expect(card(n, b).scrolls).toBeUndefined();
  const c = on(n);
  n = nextPost(ctx, toggleSave(ctx, n));
  expect(card(n, c).likes ?? card(n, c).scrolls).toBeUndefined();
  // the same feed, in the same order
  expect(n.deck!.map((x) => x.id)).toEqual(save.deck.map((x) => x.id));
});

it('they stay for the whole run, and add up', () => {
  let n = start();
  const a = on(n);
  n = nextPost(ctx, n);
  const after = applyResult(save, { ...finishNight(ctx, { ...n, ended: 'hands' }), passed: true });
  expect(after.deck.find((c) => c.id === a)).toMatchObject({ scrolls: 1 });
  let m = startNight(after, 3, ctxFromSave(after));
  while (on(m) !== a) m = nextPost(ctxFromSave(after), likeCurrent(m, ctxFromSave(after)));
  m = nextPost(ctxFromSave(after), m);
  expect(card(m, a)).toMatchObject({ scrolls: 2 });
});

it('a copy starts from nothing', () => {
  const c = copyCard(save.deck, { ...save.deck[0], likes: 4, scrolls: 2 });
  expect(c).not.toHaveProperty('likes');
  expect(c).not.toHaveProperty('scrolls');
});
