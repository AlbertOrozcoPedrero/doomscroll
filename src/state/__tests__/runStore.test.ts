/** Run-level flows: loading, navigation, banking a night, the shop and packs. */
import { makeNightStore, makeSave } from '../../../test/fixtures';
import { ensureShop } from '../../game/shop';
import { SaveData } from '../../game/types';
import { persistRun, useRunStore } from '../runStore';
import { createNightStore } from '../nightStore';
import { isBossNight, weekdayOf } from '../../game/run';

const run = () => useRunStore.getState();
const reset = (save: SaveData | null) => useRunStore.setState({ save, screen: { name: 'menu' } });

beforeEach(() => reset(null));

describe('loading and navigation', () => {
  it('a finished run starts fresh on load', () => {
    run().hydrate(makeSave({ runOver: true, day: 9, clout: 500 }));
    expect(run().save!.day).toBe(1);
    expect(run().canContinue()).toBe(false);
  });

  it('Continue: first night goes straight to the night, later days to the shop, after a skip to the week', () => {
    reset(makeSave({ day: 1, firstNightDone: false }));
    run().resume();
    expect(run().screen.name).toBe('night');
    reset(ensureShop(makeSave({ day: 3, history: ['played', 'played'] })));
    run().resume();
    expect(run().screen.name).toBe('home');
    reset(makeSave({ day: 3, history: ['played', 'skipped'] }));
    run().resume();
    expect(run().screen.name).toBe('week');
  });

  it('New run starts night 1 right away', () => {
    reset(makeSave({ day: 6, clout: 300 }));
    run().newRun();
    expect(run().save!.day).toBe(1);
    expect(run().screen.name).toBe('night');
  });
});

describe('banking a night', () => {
  it('passed: next day, shop stocked, straight to the shop', () => {
    const save = makeSave({ day: 1 });
    reset(save);
    const st = makeNightStore(save, { earned: 9999 });
    run().bankNight(st.getState().finish());
    expect(run().save!.day).toBe(2);
    expect(run().save!.shop).not.toBe(null);
    expect(run().screen).toEqual({ name: 'home', morning: true });
  });

  it('missed the target: game over summary', () => {
    const save = makeSave({ day: 1 });
    reset(save);
    // fell asleep below the target
    const st = makeNightStore(save, { earned: 0, sleepiness: 99.99 });
    st.getState().swipe();
    run().bankNight(st.getState().finish());
    expect(run().save!.runOver).toBe(true);
    expect(run().screen.name).toBe('summary');
  });
});

describe('shop and packs', () => {
  const rich = () => ensureShop(makeSave({ day: 2, clout: 100000, history: ['played'] }));

  it('buying an offer marks it sold and charges', () => {
    reset(rich());
    const o = run().save!.shop!.offers[0];
    const before = run().save!.clout;
    run().buyOffer(o.id);
    expect(run().save!.shop!.offers[0].sold).toBe(true);
    expect(run().save!.clout).toBeLessThanOrEqual(before);
  });

  it('an opened pack lives in the save; picks remove cards; it closes after the last pick', () => {
    reset(rich());
    const packOffer = run().save!.shop!.packs[0];
    run().openPack(packOffer.id);
    const op = run().save!.openPack!;
    expect(op).toBeTruthy();
    expect(run().save!.shop!.packs[0].sold).toBe(true);
    for (let i = 0; i < op.picksLeft; i++) {
      const left = run().save!.openPack!;
      const key = left.choices.find((c) => !left.taken.includes(c.key))!.key;
      run().pickFromPack(key);
    }
    expect(run().save!.openPack).toBe(null);
  });

  it('two quick picks both count (no stale save)', () => {
    reset(rich());
    // find a 2-pick pack by opening packs until one keeps 2 (or just check sequential picks apply)
    const packOffer = run().save!.shop!.packs[0];
    run().openPack(packOffer.id);
    const { choices } = run().save!.openPack!;
    const levels = () => {
      const s = run().save!;
      return [...Object.values(s.catSeen), ...Object.values(s.upgrades)].reduce((a, v) => a + v, 0);
    };
    const before = levels();
    const picks = run().save!.openPack!.picksLeft;
    run().pickFromPack(choices[0].key);
    run().pickFromPack(choices[1].key); // ignored if the pack only allowed 1 pick
    const s = run().save!;
    expect(levels() - before).toBe(Math.min(2, picks));
    expect(s.openPack ?? null).toBe(null);
  });

  it('skip closes the pack', () => {
    reset(rich());
    run().openPack(run().save!.shop!.packs[0].id);
    run().closePack();
    expect(run().save!.openPack).toBe(null);
  });
});

describe('persistence', () => {
  it('every save change is written once', () => {
    const writes: SaveData[] = [];
    const stop = persistRun((s) => writes.push(s));
    reset(makeSave());
    run().setDifficulty('hard');
    run().setDifficulty('hard'); // no change, no write
    stop();
    expect(writes.map((w) => w.difficulty)).toEqual(['normal', 'hard']);
  });
});

describe('practice events', () => {
  it('a throwaway night at the event’s place; Main menu puts your run back untouched', () => {
    const real = makeSave({ day: 3, clout: 77, location: 'bed' });
    useRunStore.setState({ save: real, realSave: null, screen: { name: 'menu' } });
    const writes: SaveData[] = [];
    const stop = persistRun((s) => writes.push(s));
    useRunStore.getState().practiceEvent('bathroom.knock');
    const s = useRunStore.getState();
    expect(s.screen.name).toBe('night');
    expect(s.save?.location).toBe('bathroom');
    expect(s.save?.practiceEvent).toBe('bathroom.knock');
    expect(isBossNight(s.save!.day)).toBe(true); // a Saturday
    expect(weekdayOf(s.save!.day)).toBe(5);
    // the night it starts has the event on the first post, and it starts once the intro is done
    const night = createNightStore(s.save!);
    expect(night.getState().night.locEvent).toEqual({ id: 'bathroom.knock', at: 0 });
    night.getState().introDone();
    expect(night.getState().event?.id).toBe('bathroom.knock');
    expect(writes).toHaveLength(0); // never saved
    // Play again: a fresh practice night, your run still kept aside
    s.practiceEvent('bathroom.knock');
    expect(useRunStore.getState().realSave).toBe(real);
    // Back to events: your run is back, and the menu opens the Events screen on that event
    useRunStore.getState().backToEvents();
    expect(useRunStore.getState().save).toBe(real);
    expect(useRunStore.getState().screen).toEqual({ name: 'menu', events: 'bathroom.knock' });
    expect(writes.every((w) => w === real)).toBe(true); // only your own run is ever written (unchanged)
    stop();
  });
});

describe('the practice shop (menu: Shop test)', () => {
  it('opens the shop on its Friends stage with 99999 clout; buying there never touches your run, and Night leaves it', () => {
    const real = ensureShop(makeSave({ day: 5, clout: 12, friends: ['pets.seen.4'], history: ['played', 'played', 'played', 'played'] }));
    useRunStore.setState({ save: real, realSave: null, screen: { name: 'menu' } });
    const writes: SaveData[] = [];
    const stop = persistRun((s) => writes.push(s));
    run().practiceShop();
    expect(run().screen.name).toBe('home');
    expect(run().save!.clout).toBe(99999);
    expect(run().save!.friends).toEqual([]);
    expect(run().save!.shop!.stage).toBe('friends');
    run().buyFriend(run().save!.shop!.friends![0].id);
    expect(run().save!.friends).toHaveLength(1);
    expect(writes).toHaveLength(0);
    run().toWeek();
    stop();
    expect(run().screen.name).toBe('menu');
    expect(run().save).toBe(real);
    expect(run().realSave).toBeNull();
  });
});
