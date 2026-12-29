/** Run-level flows: loading, navigation, banking a night, saving. */
import { makeNightStore, makeSave } from '../../../test/fixtures';
import { ensureShop } from '../../game/shop';
import { SaveData } from '../../game/types';
import { persistRun, useRunStore } from '../runStore';

const run = () => useRunStore.getState();
const reset = (save: SaveData | null) => useRunStore.setState({ save, screen: { name: 'menu' } });

beforeEach(() => reset(null));

describe('loading and navigation', () => {
  it('a finished run starts fresh on load', () => {
    run().hydrate(makeSave({ runOver: true, day: 9, clout: 500 }));
    expect(run().save!.day).toBe(1);
    expect(run().canContinue()).toBe(false);
  });

  it('Continue: first night goes straight to the night, later days to the shop', () => {
    reset(makeSave({ day: 1, firstNightDone: false }));
    run().resume();
    expect(run().screen.name).toBe('night');
    reset(ensureShop(makeSave({ day: 3, history: ['played', 'played'] })));
    run().resume();
    expect(run().screen.name).toBe('home');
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
    expect(run().screen).toMatchObject({ name: 'payout' });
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

describe('persistence', () => {
  it('every save change is written once', () => {
    const writes: SaveData[] = [];
    const stop = persistRun((s) => writes.push(s));
    reset(makeSave());
    run().apply((s) => ({ ...s, clout: 77 }));
    run().apply((s) => s); // no change, no write
    stop();
    expect(writes.map((w) => w.clout)).toEqual([makeSave().clout, 77]);
  });
});
