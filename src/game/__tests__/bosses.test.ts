import { BOSS_MAP } from '../bosses';
import { newSave } from '../economy';
import { ctxFromSave, nextPost, startNight, typeWeight } from '../engine';
import { bossFor, bossTier, isBossNight, skipNight } from '../run';

describe('weekend bosses', () => {
  const save = newSave(3);
  it('Saturday has a minor boss, Sunday the major one, every week', () => {
    for (const w of [0, 1, 2]) {
      const sat = 6 + w * 7;
      expect(bossTier(sat)).toBe('minor');
      expect(bossTier(sat + 1)).toBe('major');
      expect(BOSS_MAP[bossFor(save, sat)!].tier).toBe('minor');
      expect(BOSS_MAP[bossFor(save, sat + 1)!].tier).toBe('major');
      expect(bossFor(save, sat - 1)).toBeNull();
    }
    // no repeats until every boss of the tier has had its turn (2 Saturday bosses: week 3 brings back week 1's)
    const sats = [6, 13, 20].map((d) => bossFor(save, d));
    expect(new Set(sats.slice(0, 2)).size).toBe(2);
    expect(sats[2]).toBe(sats[0]);
    const suns = [7, 14, 21].map((d) => bossFor(save, d));
    expect(new Set(suns).size).toBe(3);
  });

  it("boss nights (both) can't be skipped", () => {
    expect(isBossNight(6) && isBossNight(7)).toBe(true);
    const sat = { ...save, day: 6 };
    expect(skipNight(sat)).toBe(sat);
  });

  it('minor bosses do what they say', () => {
    const at = (id: string) => {
      // find a seed whose first Saturday is this boss
      for (let s = 1; s < 500; s++) if (bossFor(newSave(s), 6) === id) return { ...newSave(s), day: 6 };
      throw new Error(id);
    };
    const sl = at('slump');
    let n = startNight(sl);
    const c = ctxFromSave(sl);
    for (let i = 0; i < 40; i++) n = nextPost(c, { ...n, sleepiness: 0 });
    expect(n.posts.some((p) => p.viewSteps.some((s) => s.source.includes('Slump')))).toBe(true);
  });
});

describe('bosses are data (bosses.ts → effect)', () => {
  const { BOSSES, bossEffect } = require('../bosses');
  const { BASE } = require('../balance');
  const { readFileSync } = require('fs');
  const { join } = require('path');

  it('the engine never checks a boss by id', () => {
    const src: string = readFileSync(join(__dirname, '..', 'engine.ts'), 'utf8');
    for (const b of BOSSES) expect(src).not.toContain(`'${b.id}'`);
  });

  it('every boss has an effect: hooks and / or rules', () => {
    for (const b of BOSSES) {
      const e = bossEffect(b.id, BASE, newSave(1));
      expect(!!e.hooks || e.friendsActive !== undefined).toBe(true);
    }
    expect(bossEffect(null, BASE, newSave(1))).toEqual({});
  });

  it('Muted: only the leftmost friends work; Late Shift: more sleepiness per post', () => {
    expect(bossEffect('muted', BASE, newSave(1)).friendsActive).toBe(BASE.bosses.mutedActive);
    expect(bossEffect('lateshift', BASE, newSave(1)).hooks.sleepFlat()).toBe(BASE.bosses.lateShiftSleep);
  });

  it('Burnout / Slump round down positive gains only', () => {
    const h = bossEffect('burnout', BASE, newSave(1)).hooks;
    expect(h.seen(9)).toBe(Math.floor(9 * BASE.bosses.burnoutMult));
    expect(h.like(-4)).toBe(-4);
  });
});
