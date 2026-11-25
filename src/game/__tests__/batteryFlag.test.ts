/**
 * Battery off (balance.features.battery = false): no battery at all. It never drains (the night only ends
 * by falling asleep), and everything about it is off: Power Bank / Fast Charger, Bigger Battery,
 * Low Power Mode / Dim Screen, the battery skip reward, battery rewards in minigames; location event
 * battery penalties become sleepiness. (No friend touches the battery; apps did, and apps are off.)
 * (Written with the deck redesign; not run yet: a test cleanup comes later.)
 */
import { BASE } from '../balance';
import { ctxFromSave, eventRoll, generatePost, nextPost, startNight } from '../engine';
import { applyAction } from '../events';
import { allItemKeys, itemKeysFor, offeredItemKeys, randomItemKey } from '../items';
import { offeredUpgrades, upgradeOffered } from '../economy';
import { BATTERY_BOSSES, bossOrderFor } from '../bosses';
import { bossFor } from '../run';
import { FRIENDS } from '../friends';
import { rngFor } from '../rng';
import { makeNight, makeSave } from '../../../test/fixtures';

const on = { ...BASE, features: { ...BASE.features, battery: true } };

describe('battery flag', () => {
  it('is off', () => {
    expect(BASE.features.battery).toBe(false);
  });

  it('swiping never drains it, so the phone never dies', () => {
    const save = makeSave();
    const ctx = ctxFromSave(save);
    let n = startNight(save, 4, ctx);
    const start = n.battery;
    for (let i = 0; i < 30 && !n.ended; i++) n = nextPost(ctx, { ...n, sleepiness: 0 });
    expect(n.battery).toBe(start);
    expect(n.ended).not.toBe('battery');
  });

  it('battery actions do nothing', () => {
    const save = makeSave();
    const ctx = ctxFromSave(save);
    const night = makeNight(save);
    expect(applyAction(ctx, night, { kind: 'battery', pct: -50 }, 'test').battery).toBe(night.battery);
  });

  it('battery items are not offered (they still exist)', () => {
    expect(allItemKeys()).toEqual(expect.arrayContaining(['powerbank', 'charger']));
    expect(offeredItemKeys()).not.toContain('powerbank');
    expect(offeredItemKeys()).not.toContain('charger');
    expect(itemKeysFor(makeSave())).not.toContain('powerbank');
    for (let i = 0; i < 300; i++) expect(['powerbank', 'charger']).not.toContain(randomItemKey(rngFor('b', i)));
    expect(offeredItemKeys(on)).toContain('powerbank');
  });

  it('Bigger Battery is not offered', () => {
    expect(upgradeOffered('battery', BASE)).toBe(false);
    expect(offeredUpgrades(BASE).map((u) => u.id)).not.toContain('battery');
    expect(upgradeOffered('battery', on)).toBe(true);
  });

  it('Low Power Mode and Dim Screen are never rolled; Saturdays still have a boss every week', () => {
    for (let seed = 0; seed < 100; seed++) {
      for (const tier of ['major', 'minor'] as const) for (const id of BATTERY_BOSSES) expect(bossOrderFor(seed, 3, tier)).not.toContain(id);
      const save = makeSave({ seed, bossOrder: bossOrderFor(seed) });
      for (const sat of [6, 13, 20]) expect(bossFor(save, sat)).toBeTruthy();
    }
  });

  it('location event battery penalties become sleepiness', () => {
    expect(eventRoll({ kind: 'battery', pct: -15 }, 100, BASE)).toEqual({ kind: 'sleep', amount: 15 });
    expect(eventRoll({ kind: 'battery', pct: -15 }, 100, on)).toEqual({ kind: 'battery', amount: -15 });
  });

  it('playable ads never roll a battery reward or penalty', () => {
    const save = makeSave();
    const ctx = ctxFromSave(save);
    const night = startNight(save, 9, ctx);
    // force playable slots everywhere
    const n = { ...night, playableSlots: Array.from({ length: 40 }, (_, i) => i + 2) };
    for (let j = 2; j < 42; j++) {
      const p = generatePost(ctx, n, j);
      if (p.playable) {
        expect(p.playable.play.kind).not.toBe('battery');
        expect(p.playable.lose.kind).not.toBe('battery');
      }
    }
  });

  it('no friend touches the battery', () => {
    for (const f of FRIENDS) expect(f.hooks.batteryMult).toBeUndefined();
  });
});

describe('what\'s off isn\'t shown anywhere', () => {
  const { collectionEntries } = require('../collection') as typeof import('../collection');
  const { migrateSave } = require('../storage') as typeof import('../storage');

  it('the collection lists no battery items, battery upgrade or retired / battery bosses', () => {
    const ids = collectionEntries().map((e) => `${e.tab}:${e.id}`);
    for (const id of ['items:powerbank', 'items:charger', 'upgrades:battery', 'upgrades:reports', 'upgrades:algorithm', 'bosses:lowpower', 'bosses:dimscreen', 'bosses:adbreak', 'bosses:quietchat']) expect(ids).not.toContain(id);
    expect(ids).toContain('items:espresso');
    expect(ids).toContain('bosses:burnout');
  });

  it('battery items leave your bag and the shop when a save loads (15 🧠 back each)', () => {
    const s = makeSave({ items: ['powerbank', 'espresso', 'charger'], dopamine: 0, shop: { day: 1, rerolls: 0, offers: [{ id: 'o', kind: 'items', key: 'powerbank', sold: false }], packs: [] } });
    const m = migrateSave(s);
    expect(m.items).toEqual(['espresso']);
    expect(m.dopamine).toBe(30);
    expect(m.shop!.offers).toEqual([]);
  });
});
