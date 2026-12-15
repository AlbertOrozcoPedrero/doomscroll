/** Scrolling fast onto a playable ad: swiping holds for a moment so the game isn't skipped by mistake. */
import { BASE, getBalance } from '../../game/balance';
import { newSave } from '../../game/economy';
import { startNight } from '../../game/engine';
import { SaveData } from '../../game/types';
import { createNightStore } from '../nightStore';

/** A save whose first night has a game post early on */
function saveWithGame(): { save: SaveData; slot: number } {
  for (let seed = 1; seed < 500; seed++) {
    const save: SaveData = { ...newSave(seed), firstNightDone: true };
    const n = startNight(save);
    const slot = n.playableSlots?.[0];
    if (slot && slot <= 8) return { save, slot };
  }
  throw new Error('no seed with an early game post');
}

describe('fast swipe onto a game post', () => {
  // the feature is behind a flag (off by default): these tests switch it on
  beforeEach(() => {
    jest.useFakeTimers();
    getBalance('normal').playables.swipeLock = true;
    getBalance('normal').playables.on = true; // game posts are switched off for now
  });
  afterEach(() => {
    jest.useRealTimers();
    getBalance('normal').playables.swipeLock = BASE.playables.swipeLock;
    getBalance('normal').playables.on = BASE.playables.on;
  });
  const { fastSwipeMs, swipeLockMs } = BASE.playables;

  it('locks swiping for a moment, then lets go', () => {
    const { save, slot } = saveWithGame();
    let t = 10_000;
    const store = createNightStore(save, { now: () => t }, { phase: 'playing' });
    // fast swipes (well under the threshold) up to the game post
    while (store.getState().night.index < slot) {
      t += fastSwipeMs / 3;
      expect(store.getState().swipe()).toBe(true);
    }
    expect(store.getState().night.posts[slot].playable).toBeTruthy();
    expect(store.getState().swipeLock).not.toBeNull();
    // a swipe right away bounces
    t += 100;
    expect(store.getState().swipe()).toBe(false);
    expect(store.getState().night.index).toBe(slot);
    // after the lock it goes through
    t += swipeLockMs;
    jest.advanceTimersByTime(swipeLockMs);
    expect(store.getState().swipeLock).toBeNull();
    expect(store.getState().swipe()).toBe(true);
  });

  it('slow scrolling never locks', () => {
    const { save, slot } = saveWithGame();
    let t = 10_000;
    const store = createNightStore(save, { now: () => t }, { phase: 'playing' });
    while (store.getState().night.index < slot) {
      t += fastSwipeMs * 2;
      expect(store.getState().swipe()).toBe(true);
    }
    expect(store.getState().swipeLock).toBeNull();
    t += fastSwipeMs * 2;
    expect(store.getState().swipe()).toBe(true);
  });

  it('with the flag off (the default), fast scrolling never locks', () => {
    getBalance('normal').playables.swipeLock = false;
    const { save, slot } = saveWithGame();
    let t = 10_000;
    const store = createNightStore(save, { now: () => t }, { phase: 'playing' });
    while (store.getState().night.index < slot) {
      t += fastSwipeMs / 3;
      expect(store.getState().swipe()).toBe(true);
    }
    expect(store.getState().swipeLock).toBeNull();
    t += 100;
    expect(store.getState().swipe()).toBe(true);
  });
});
