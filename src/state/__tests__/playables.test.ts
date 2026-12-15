/**
 * Playable ads: where they show up, what playing / winning / losing does, and the free prize.
 */
import { makeNightStore, makeSave, postOf } from '../../../test/fixtures';
import { ctxFromSave, finishMinigame, generatePost, nextPost, startNight } from '../../game/engine';
import { BASE, getBalance } from '../../game/balance';
import { prizeChoices } from '../../game/shop';
import { defaultTypeRecord } from '../../game/economy';
import { MINIGAMES } from '../../game/minigames';
import { Post } from '../../game/types';

const playable = (o: Partial<NonNullable<Post['playable']>> = {}): Post =>
  postOf({
    id: 'pa',
    type: 'ads',
    viewReward: 0,
    likeReward: 0,
    playable: { game: 'likeRush', play: { kind: 'sleep', amount: -6 }, lose: { kind: 'dopamine', amount: -10 }, ...o },
  });

describe('engine', () => {
  it('with the minigames switched off (for now), nights have no game posts', () => {
    expect(BASE.playables.on).toBe(false);
    for (let d = 1; d <= 10; d++) expect(startNight({ ...makeSave(), day: d }).playableSlots).toEqual([]);
  });

  it('nights roll playable slots and those posts are playable ads', () => {
    getBalance('normal').playables.on = true;
    let found = 0;
    for (let d = 1; d <= 40; d++) {
      const n = startNight({ ...makeSave(), day: d });
      for (const s of n.playableSlots ?? []) {
        const p = generatePost(ctxFromSave(makeSave()), n, s);
        expect(MINIGAMES.map((g) => g.id)).toContain(p.playable?.game);
        found++;
      }
    }
    getBalance('normal').playables.on = BASE.playables.on;
    expect(found).toBeGreaterThan(5);
  });

  it('a playable ad has no Seen value and no sleepiness', () => {
    const save = makeSave();
    const ctx = ctxFromSave(save);
    const feed = { seed: 9, reportWeights: defaultTypeRecord(1), followed: [], playableSlots: [3], target: 200 };
    const p = generatePost(ctx, feed, 3);
    expect(p.playable).toBeDefined();
    expect(p.viewReward).toBe(0);
    // a dopamine penalty is a share of tonight's target
    if (p.playable!.lose.kind === 'dopamine') expect(p.playable!.lose.amount).toBe(-20);
    const n = startNight(save);
    const withAd = { ...n, posts: [...n.posts.slice(0, n.index + 1), { ...p, index: n.index + 1 }] };
    const after = nextPost(ctx, withAd);
    expect(after.earned).toBe(n.earned);
    expect(after.sleepiness).toBe(n.sleepiness);
  });

  it('win: only the Play reward; lose: Play + the penalty; once only', () => {
    const save = makeSave();
    const ctx = ctxFromSave(save);
    const st = makeNightStore(save, { current: playable(), earned: 50 });
    const n = st.getState().night;
    const won = finishMinigame(ctx, n, true);
    expect(won.earned).toBe(50);
    expect(won.posts[won.index].playable?.result).toBe('won');
    expect(finishMinigame(ctx, won, false)).toBe(won);
    const lost = finishMinigame(ctx, n, false);
    expect(lost.earned).toBe(40);
    expect(lost.posts[lost.index].playable?.result).toBe('lost');
  });
});

describe('prize', () => {
  it('5 different free offers', () => {
    const c = prizeChoices(makeSave(), 'x');
    expect(c).toHaveLength(BASE.playables.winOffers);
    expect(new Set(c.map((x) => `${x.kind}:${x.key}`)).size).toBe(c.length);
  });
});

describe('night store', () => {
  it('play → lose: penalty applied, no prize', () => {
    const st = makeNightStore(makeSave(), { current: playable(), earned: 50 });
    st.getState().play();
    expect(st.getState().overlay).toBe('game');
    expect(st.getState().isPaused()).toBe(true);
    st.getState().endGame(false);
    expect(st.getState().overlay).toBe(null);
    expect(st.getState().night.earned).toBe(40);
    st.getState().play(); // played already
    expect(st.getState().overlay).toBe(null);
  });

  it('play → win: pick 2 free offers (items go to tonight)', () => {
    const st = makeNightStore(makeSave({ items: [] }), { current: playable(), earned: 50, items: [] });
    st.getState().play();
    st.getState().endGame(true);
    expect(st.getState().overlay).toBe('prize');
    const pz = st.getState().prize!;
    expect(pz.picksLeft).toBe(2);
    const save0 = st.getState().save;
    const [a, b] = pz.choices;
    st.getState().pickPrize(a.key);
    st.getState().pickPrize(a.key); // same card twice: ignored
    expect(st.getState().prize!.picksLeft).toBe(1);
    st.getState().pickPrize(b.key);
    expect(st.getState().overlay).toBe(null);
    const changed = [a, b].filter((c) => c.kind !== 'items').length;
    const items = [a, b].filter((c) => c.kind === 'items').length;
    expect(st.getState().night.items).toHaveLength(items);
    if (changed) expect(st.getState().save).not.toBe(save0);
  });

  it('every minigame has a component', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { MINIGAME_COMPONENTS } = require('../../components/minigames/MinigameHost');
    for (const g of MINIGAMES) expect(MINIGAME_COMPONENTS[g.id]).toBeDefined();
  });
});
