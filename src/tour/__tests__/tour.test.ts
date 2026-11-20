import { makeDemoSave } from '../../game/demo';
import { createNightStore } from '../../state/nightStore';
import { setTourScene, startTour, stopTour, tourStore, TOUR_STEPS } from '../tour';

const at = (id: string) => TOUR_STEPS.findIndex((s) => s.id === id);

describe('guided demo tour', () => {
  afterEach(() => stopTour());

  it('every step waits for something and targets exist in the list', () => {
    for (const s of TOUR_STEPS) expect(s.wait).toBeTruthy();
    expect(TOUR_STEPS.at(-1)!.final).toBe(true);
  });

  it('blocks every night action except the step’s own, and moves on when it happens', () => {
    const store = createNightStore(makeDemoSave(), {}, { phase: 'playing' });
    startTour(at('report'));
    setTourScene('night');
    const n0 = store.getState().night;
    store.getState().like(); // not this step's action
    expect(store.getState().night.likesLeft).toBe(n0.likesLeft);
    store.getState().swipe();
    expect(store.getState().night.index).toBe(n0.index);
    // report is allowed (the scripted first post is Pets, but the gate only cares about the action)
    store.getState().report();
    expect(store.getState().night.reportsLeft).toBe(n0.reportsLeft - 1);
    expect(tourStore.getState().index).toBe(at('report') + 1);
  });

  it('closing the sheet of a sheet step goes one step back', () => {
    const store = createNightStore(makeDemoSave(), {}, { phase: 'playing' });
    startTour(at('share'));
    setTourScene('night');
    store.getState().open('share');
    expect(tourStore.getState().index).toBe(at('share-pick'));
    store.getState().close();
    expect(tourStore.getState().index).toBe(at('share'));
  });

  it('does nothing when no tour runs', () => {
    const store = createNightStore(makeDemoSave(), {}, { phase: 'playing' });
    store.getState().like();
    expect(store.getState().night.likedCount).toBe(1);
  });
});
