import { APP_MAP, appMaxLevel, appValue, resolveApps, applySeen } from '../apps';
import { BASE } from '../balance';
import { newSave } from '../economy';
import { ctxFromSave, generatePost, startNight, useItem } from '../engine';
import { installApp, sellValue, uninstallApp } from '../shop';
import { defaultTypeRecord } from '../economy';

describe('app levels', () => {
  it('installing an app you have levels it up, up to the max', () => {
    let s = installApp(newSave(1), 'snappy');
    expect(s.apps).toEqual(['snappy']);
    for (let i = 2; i <= BASE.apps.maxLevel; i++) {
      s = installApp(s, 'snappy');
      expect(s.appLevels?.snappy).toBe(i);
    }
    expect(installApp(s, 'snappy')).toBe(s); // maxed
    expect(s.apps).toEqual(['snappy']);
  });

  it('levels make the effect stronger and show in the label', () => {
    const post = { ...startNight(newSave(1)).posts[0], type: 'travel' as const };
    const st = { seenCount: 0, likedCount: 0, activeCombos: [], firstOfType: false };
    expect(applySeen(resolveApps(['snappy'], { snappy: 3 }), 0, post, st)).toBe(appValue('snappy', 3));
    expect(resolveApps(['snappy'], { snappy: 3 })[0].label).toContain('Lvl 3');
    expect(APP_MAP.snappy.at(3).description).toContain(`+${appValue('snappy', 3)}`);
  });

  it("apps that don't scale stay at level 1", () => {
    expect(appMaxLevel('mirror')).toBe(1);
    expect(appMaxLevel('exblocker')).toBe(1);
    const s = installApp(newSave(1), 'exblocker');
    expect(installApp(s, 'exblocker')).toBe(s);
  });

  it('uninstalling gives rarity value × level and forgets the level', () => {
    const s = { ...installApp(installApp(newSave(1), 'snappy'), 'snappy'), dopamine: 0 };
    expect(sellValue(s, 'snappy')).toBe(BASE.apps.sellValue.common * 2);
    const u = uninstallApp(s, 'snappy');
    expect(u.dopamine).toBe(BASE.apps.sellValue.common * 2);
    expect(u.appLevels?.snappy).toBeUndefined();
  });

  it('promoted posts can offer apps you have (to level them up), never maxed ones', () => {
    const all = Object.keys(APP_MAP);
    const save = { ...newSave(3), apps: all, appLevels: Object.fromEntries(all.map((id) => [id, appMaxLevel(id)])) };
    const ctx = ctxFromSave(save);
    const feed = { seed: 9, reportWeights: defaultTypeRecord(1), followed: [], appAdSlots: [5] };
    expect(generatePost(ctx, feed, 5).appAd).toBeUndefined(); // everything maxed: a normal post
    const one = { ...save, appLevels: { ...save.appLevels, snappy: 1 } };
    expect(generatePost(ctxFromSave(one), feed, 5).appAd).toBe('snappy');
  });
});

describe('Double Down', () => {
  it('doubles tonight’s 🧠, capped', () => {
    const save = newSave(5);
    const ctx = ctxFromSave(save);
    const n = { ...startNight(save), earned: 30, items: ['doubledown'] };
    expect(useItem(ctx, n, 0).earned).toBe(60);
    expect(useItem(ctx, { ...n, earned: 200 }, 0).earned).toBe(200 + BASE.items.doubleDownMax);
    expect(useItem(ctx, { ...n, earned: -5 }, 0).earned).toBe(-5);
  });
});
