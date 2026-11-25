/**
 * Feature flags (balance → features): Share, Report, Follow, Save and the like bonus are off for now.
 * Off = never rolled / does nothing; the code stays and turning a flag on brings it back.
 * (Written with the deck redesign; not run yet: a test cleanup comes later.)
 */
import { BASE, Balance } from '../balance';
import { Ctx, followCurrent, generatePost, reportCurrent, saveCurrent, shareTargets, startNight } from '../engine';
import { ctxOf, makeNight, makeNightStore, makeSave, postOf } from '../../../test/fixtures';

const withFeatures = (ctx: Ctx, on: Partial<Balance['features']>): Ctx => ({ ...ctx, b: { ...ctx.b, features: { ...ctx.b.features, ...on } } });

describe('feature flags', () => {
  it('are all off by default', () => {
    expect(BASE.features).toEqual({ share: false, report: false, follow: false, save: false, likeBonus: false, goSleep: false });
  });

  it('off: posts carry no share bonus and no like extra', () => {
    const save = makeSave();
    const ctx = ctxOf(save);
    const night = startNight(save, 123, ctx);
    for (let i = 0; i < 200; i++) {
      const p = generatePost(ctx, night, i, { type: 'pets', rarity: 'viral' });
      expect(p.share).toBeNull();
      expect(p.likeBonus ?? null).toBeNull();
    }
  });

  it('on: posts roll a share bonus again (and sometimes a like extra)', () => {
    const save = makeSave();
    const ctx = withFeatures(ctxOf(save), { share: true, likeBonus: true });
    const night = startNight(save, 123, ctx);
    const posts = Array.from({ length: 200 }, (_, i) => generatePost(ctx, night, i, { type: 'pets', rarity: 'viral' }));
    expect(posts.every((p) => p.share !== null)).toBe(true);
    expect(posts.some((p) => p.likeBonus)).toBe(true);
  });

  it('off: share, report, follow and save do nothing', () => {
    const save = makeSave({ friends: ['pets-see'] });
    const ctx = ctxOf(save);
    const night = makeNight(save, { current: postOf({ id: 'p', type: 'pets', share: { kind: 'dopamine', amount: 10 } }), reportsLeft: 3, followsLeft: 3, savesLeft: 3, shareCharges: 3 });
    expect(shareTargets(ctx, night)).toEqual([]);
    expect(reportCurrent(ctx, night)).toBe(night);
    expect(followCurrent(ctx, night)).toBe(night);
    expect(saveCurrent(night, ctx)).toBe(night);
  });

  it('on: report and save work again', () => {
    const save = makeSave();
    const ctx = withFeatures(ctxOf(save), { report: true, save: true });
    const night = makeNight(save, { current: postOf({ id: 'p', type: 'pets' }), reportsLeft: 1, savesLeft: 1 });
    expect(reportCurrent(ctx, night).reportedCount).toBe(1);
    expect(saveCurrent(night, ctx).savedCount).toBe(1);
  });
});

describe('go to sleep (feature flag off)', () => {
  it('the sleep ask never opens and confirming does nothing, even with the target met', () => {
    const st = makeNightStore(makeSave(), { earned: 10_000 });
    st.getState().open('sleepAsk');
    expect(st.getState().overlay).toBeNull();
    st.setState({ overlay: 'sleepAsk' });
    st.getState().confirmSleep();
    expect(st.getState().night.ended).toBeNull();
  });
});
