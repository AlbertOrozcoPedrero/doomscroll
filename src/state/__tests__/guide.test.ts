/** The guided run's steps (guide.ts) on the real stores: your own run is kept aside, and only what a step asks for works. */
import { makeSave } from '../../../test/fixtures';
import { GUIDED_FRIEND } from '../../game/guidedRun';
import { ensureShop } from '../../game/shop';
import { createNightStore } from '../nightStore';
import { endGuide, GUIDE, guideDid, guideSee, lets, startGuide, useGuide } from '../guide';
import { persistRun, useRunStore } from '../runStore';

const run = () => useRunStore.getState();
const step = () => useGuide.getState().step! + 1;
const mine = () => ensureShop(makeSave({ day: 6, clout: 40, friends: ['pets.seen.4'], feed: 'boys' }));

beforeEach(() => {
  endGuide();
  useRunStore.setState({ save: mine(), kept: null, screen: { name: 'menu' } });
});

/** the night the lesson is on, told to the guide as NightScreen does */
const night = () => {
  const store = createNightStore(run().save!, { editSave: (fn) => run().apply(fn) }, { phase: 'playing' });
  const see = (still = true) => guideSee({ day: run().save!.day, night: store.getState().night, overlay: store.getState().overlay, still });
  see();
  return { do: (what: () => void) => (what(), see()), see, A: store.getState };
};

it('no lesson: everything is allowed', () => {
  expect(lets('like')).toBe(true);
  expect(lets('other')).toBe(true);
});

it('your own run is kept aside, never written over, and back as it was at the end', () => {
  const own = run().save!;
  const write = jest.fn();
  const stop = persistRun(write);
  startGuide();
  expect(run().save).toMatchObject({ day: 2, clout: 6, friends: [], feed: 'boys' });
  run().apply((s) => ({ ...s, clout: 99 }));
  endGuide(true);
  expect(run().save).toBe(own);
  expect(run().screen).toEqual({ name: 'menu', newRun: true });
  expect(write).not.toHaveBeenCalled();
  run().apply((s) => ({ ...s, clout: 41 }));
  expect(write).toHaveBeenCalledTimes(1);
  stop();
});

it('only what the step asks for, once its post is there and still', () => {
  startGuide();
  const n = night();
  expect([lets('like'), lets('skip'), lets('other')]).toEqual([false, false, false]);
  guideDid('tap');
  expect(step()).toBe(2);
  expect([lets('like'), lets('skip'), lets('save')]).toEqual([true, false, false]);
  n.see(false);
  expect(lets('like')).toBe(false);
  n.do(() => n.A().like());
  // (Travel comes next: until it's on screen, nothing)
  expect(step()).toBe(3);
  expect(lets('skip')).toBe(false);
  n.do(() => n.A().swipe());
  expect([lets('skip'), lets('like')]).toEqual([true, false]);
  n.do(() => n.A().swipe());
  expect(step()).toBe(4);
});

it('the shop goes on as you buy, and nothing is sold or refreshed', () => {
  startGuide();
  const at = GUIDE.findIndex((s) => s.spots?.[0] === `offer-${GUIDED_FRIEND}`);
  useRunStore.setState({ screen: { name: 'home' }, save: ensureShop({ ...run().save!, day: 3, clout: 12, shop: { day: 3, friends: [{ id: 'f', friend: GUIDED_FRIEND, sold: false }], objects: [], objectPacks: [], friendSets: 0 } }) });
  useGuide.setState({ step: at });
  run().buyFriend('f');
  expect(step()).toBe(at + 2);
  const bought = run().save;
  run().sellFriend(0);
  run().newFriendSet();
  expect(run().save).toBe(bought);
});
