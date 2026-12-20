/**
 * Location events: boss nights only, each place its own; look up and act in time for the reward, or pay.
 */
import { makeNightStore, makeSave } from '../../../test/fixtures';
import { BASE, getBalance } from '../../game/balance';
import { startNight } from '../../game/engine';
import { eventsFor, LOCATION_EVENTS, rollLocationEvent } from '../../game/locationEvents';
import { isBossNight } from '../../game/run';

describe('when events happen', () => {
  it('with events switched off (for now), run nights have none', () => {
    expect(BASE.locationEvents.chance).toBe(0);
    for (let day = 1; day <= 14; day++) expect(startNight(makeSave({ day, location: 'bathroom' })).locEvent).toBeUndefined();
  });

  it('any night can have one (about every other night), only in places that have events', () => {
    const was = getBalance('normal').locationEvents.chance;
    getBalance('normal').locationEvents.chance = 0.5;
    let weekday = 0;
    let weekend = 0;
    let none = 0;
    for (let day = 1; day <= 42; day++) {
      const n = startNight(makeSave({ day, location: 'bathroom' }));
      if (n.locEvent) {
        expect(eventsFor('bathroom').map((e) => e.id)).toContain(n.locEvent.id);
        expect(n.locEvent.at).toBeGreaterThanOrEqual(BASE.locationEvents.slotMin);
        expect(n.locEvent.at).toBeLessThanOrEqual(BASE.locationEvents.slotMax);
        if (isBossNight(day)) weekend++;
        else weekday++;
      } else none++;
      expect(startNight(makeSave({ day, location: 'bed' })).locEvent).toBeUndefined();
    }
    expect(weekday).toBeGreaterThan(0);
    expect(weekend).toBeGreaterThan(0);
    expect(none).toBeGreaterThan(0); // not every night
    expect(rollLocationEvent(getBalance('normal'), 1, 'bus', true)).toBeNull();
    getBalance('normal').locationEvents.chance = was;
  });

  it('bossNightsOnly keeps them to Saturday / Sunday', () => {
    const b = { ...BASE, locationEvents: { ...BASE.locationEvents, chance: 1, bossNightsOnly: true } };
    expect(rollLocationEvent(b, 3, 'bathroom', false)).toBeNull();
    expect(rollLocationEvent(b, 3, 'bathroom', true)).not.toBeNull();
  });

  it('practice: the event is on the very first post, any night', () => {
    const n = startNight(makeSave({ day: 1, location: 'bathroom', practiceEvent: 'bathroom.legs' }));
    expect(n.locEvent).toEqual({ id: 'bathroom.legs', at: 0 });
  });

  it('every event has its numbers', () => {
    for (const e of LOCATION_EVENTS) expect(BASE.locationEvents.events[e.id]).toBeDefined();
  });
});

const practice = (id: string, o = {}) => {
  const save = makeSave({ location: 'bathroom', practiceEvent: id });
  return makeNightStore(save, { earned: 100, target: 200, ...o });
};

describe('playing an event', () => {
  afterEach(() => jest.useRealTimers());

  it('knock: look up and tap the door in time → reward', () => {
    jest.useFakeTimers();
    const st = practice('bathroom.knock');
    st.getState().maybeStartEvent();
    expect(st.getState().event?.id).toBe('bathroom.knock');
    st.getState().eventTap(); // not looking yet: nothing
    expect(st.getState().event).not.toBeNull();
    st.getState().look('right');
    st.getState().eventTap();
    expect(st.getState().event).toBeNull();
    expect(st.getState().eventToast?.won).toBe(true);
    expect(st.getState().night.earned).toBe(100 + Math.round(200 * 0.12));
    expect(st.getState().night.locEvent?.result).toBe('won');
    // and maybe a gift: a free pack (it waits until you stop looking around)
    const gift = st.getState().night.locEvent?.gift ?? {};
    if (gift.pack) {
      expect(st.getState().night.pendingPacks?.map((p) => p.packId)).toEqual([gift.pack]);
      st.getState().close();
      expect(st.getState().overlay).toBe('prize');
      expect(st.getState().prize?.pack.name).toContain('Free');
    }
    st.getState().maybeStartEvent(); // once only
    expect(st.getState().event).toBeNull();
  });

  it('numb legs: needs many taps; time runs out → penalty', () => {
    jest.useFakeTimers();
    const st = practice('bathroom.legs');
    const sleepiness = st.getState().night.sleepiness;
    st.getState().maybeStartEvent();
    st.getState().look('left');
    for (let i = 0; i < 5; i++) st.getState().eventTap();
    expect(st.getState().event?.taps).toBe(5);
    jest.advanceTimersByTime(BASE.locationEvents.events['bathroom.legs'].seconds * 1000 + 50);
    st.getState().eventCheck();
    expect(st.getState().event).toBeNull();
    expect(st.getState().eventToast?.won).toBe(false);
    expect(st.getState().night.sleepiness).toBeGreaterThan(sleepiness);
    expect(st.getState().night.locEvent?.result).toBe('lost');
  });

  it('numb legs: enough taps in time → reward', () => {
    jest.useFakeTimers();
    const st = practice('bathroom.legs', { sleepiness: 40 });
    st.getState().maybeStartEvent();
    st.getState().look('left');
    for (let i = 0; i < BASE.locationEvents.events['bathroom.legs'].taps; i++) st.getState().eventTap();
    expect(st.getState().eventToast?.won).toBe(true);
    expect(st.getState().night.sleepiness).toBe(28);
    expect(st.getState().night.earned).toBeGreaterThan(0);
  });

  it('pet fight: a few taps split them up; the store remembers how it ended (for the scene)', () => {
    jest.useFakeTimers();
    const st = practice('couch.fight', { sleepiness: 40 });
    st.getState().maybeStartEvent();
    st.getState().look('right');
    const need = BASE.locationEvents.events['couch.fight'].taps;
    expect(need).toBeGreaterThan(1);
    for (let i = 0; i < need - 1; i++) st.getState().eventTap();
    expect(st.getState().event?.taps).toBe(need - 1);
    expect(st.getState().lastEvent).toBeNull();
    st.getState().eventTap();
    expect(st.getState().eventToast?.won).toBe(true);
    expect(st.getState().night.sleepiness).toBe(32);
    expect(st.getState().lastEvent).toMatchObject({ id: 'couch.fight', won: true });
  });

  it('boss incoming / still watching: lastEvent says won or lost', () => {
    jest.useFakeTimers();
    const st = practice('couch.still');
    st.getState().maybeStartEvent();
    jest.advanceTimersByTime(BASE.locationEvents.events['couch.still'].seconds * 1000 + 50);
    st.getState().eventCheck();
    expect(st.getState().lastEvent).toMatchObject({ id: 'couch.still', won: false });
    const st2 = practice('office.boss');
    st2.getState().maybeStartEvent();
    st2.getState().look('left');
    st2.getState().eventTap();
    expect(st2.getState().lastEvent).toMatchObject({ id: 'office.boss', won: true });
    expect(st2.getState().lastEvent?.at).toBeGreaterThan(0);
  });

  it('pet the dog: each scratch counts; lifting the finger starts again from 0', () => {
    jest.useFakeTimers();
    const st = practice('couch.pet');
    st.getState().maybeStartEvent();
    st.getState().look('left');
    const need = BASE.locationEvents.events['couch.pet'].taps;
    for (let i = 0; i < 5; i++) st.getState().eventTap();
    expect(st.getState().event?.taps).toBe(5);
    st.getState().eventLift();
    expect(st.getState().event?.taps).toBe(0);
    for (let i = 0; i < need; i++) st.getState().eventTap();
    expect(st.getState().eventToast?.won).toBe(true);
    expect(st.getState().lastEvent).toMatchObject({ id: 'couch.pet', won: true });
  });

  it('not before its post', () => {
    const save = makeSave({ location: 'bathroom' });
    const st = makeNightStore(save, { locEvent: { id: 'bathroom.knock', at: 5 } });
    st.getState().maybeStartEvent();
    expect(st.getState().event).toBeNull();
  });
});
