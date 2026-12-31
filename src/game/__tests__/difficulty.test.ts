/** Difficulties: what each changes, on top of the ones before it, and how winning opens the next one for that character. */
import { BASE } from '../balance';
import { beatenAs, difficulties, difficultyRules, justOpened, openFor } from '../difficulty';
import { newRun, newSave, startAs, upgradeCost } from '../economy';
import { applyResult, ctxFromSave, finishNight, nightTarget, startNight } from '../engine';
import { friendCost, newSetCost, objectCost } from '../friendShop';
import { objectPackCost } from '../objectPack';
import { newRecord } from '../record';
import { totalNights } from '../run';
import { runBalance } from '../runBalance';
import { migrateSave } from '../storage';
import { SaveData } from '../types';

const on = (difficulty: number, o: Partial<SaveData> = {}): SaveData => ({ ...newSave(3), character: 'haru', difficulty, ...o });
const LAST = totalNights(newSave(3));
const win = (save: SaveData) => {
  const s = { ...save, day: LAST };
  const ctx = ctxFromSave(s);
  return applyResult(s, { ...finishNight(ctx, startNight(s, undefined, ctx)), passed: true });
};

it('the first is the game as it is', () => {
  expect(runBalance({ difficulty: 1 })).toBe(BASE);
  expect(runBalance({})).toBe(BASE);
  expect(difficultyRules(1)).toEqual([]);
});

it('each has everything the ones before it have, and something of its own', () => {
  for (let n = 2; n <= difficulties(); n++) {
    expect(Object.keys(BASE.difficulties[n - 1]).length).toBeGreaterThan(0);
    expect(difficultyRules(n).length).toBeGreaterThanOrEqual(difficultyRules(n - 1).length);
    const [a, b] = [runBalance({ difficulty: n - 1 }), runBalance({ difficulty: n })];
    expect(b).not.toEqual(a);
    b.target.nights.forEach((t, i) => expect(t).toBeGreaterThanOrEqual(a.target.nights[i]));
    expect(b.shop.more ?? 0).toBeGreaterThanOrEqual(a.shop.more ?? 0);
    expect(b.sleep.skips).toBeLessThanOrEqual(a.sleep.skips);
    expect(b.night.postSeconds ?? Infinity).toBeLessThanOrEqual(a.night.postSeconds ?? Infinity);
  }
  // (no clock on the first two)
  expect([1, 2, 3, 4].map((n) => runBalance({ difficulty: n }).night.postSeconds)).toEqual([undefined, undefined, 5, 3]);
});

it('targets go up in round numbers, never down from one to the next, also with who doubles them', () => {
  for (const character of ['freya', 'nia'])
    for (let n = 2; n <= difficulties(); n++) {
      const ts = Array.from({ length: LAST }, (_, i) => nightTarget({ character, difficulty: n }, i + 1));
      ts.forEach((t, i) => {
        expect(t).toBeGreaterThan(nightTarget({ character }, i + 1));
        if (i) expect(t).toBeGreaterThanOrEqual(ts[i - 1]);
        expect(String(t)).toMatch(/^\d{1,3}0*$/);
      });
    }
});

it('everything in the shop costs more, but what is free stays free', () => {
  const [a, b] = [on(2, { shop: { day: 1 } }), on(3, { shop: { day: 1 } })];
  const prices = (s: SaveData) => [friendCost(s, 'pets.seen.4'), objectCost(s, 'make.bw'), objectPackCost(s, '1of3'), newSetCost(s), upgradeCost('likes', 0, runBalance(s))];
  expect(prices(a).every((p) => p > 0)).toBe(true);
  expect(prices(b)).toEqual(prices(a).map((p) => p + BASE.difficulties[2].prices!));
  expect(prices({ ...b, test: true })).toEqual([0, 0, 0, 0, 0]);
  expect(newSetCost({ ...b, character: 'mei' })).toBe(0);
});

it("a character's ability and the difficulty add up", () => {
  const b = runBalance(startAs(on(4), 'sol'));
  expect(b.sleep.skips).toBe(BASE.sleep.skips - 3 - BASE.difficulties[3].fewerSkips!);
});

it('winning opens the next one, for that character only, and the next run stays on the one played', () => {
  let s = newSave(3);
  s = { ...s, character: 'haru' };
  for (let n = 1; n <= difficulties(); n++) {
    expect(openFor(s.meta, 'haru')).toBe(n);
    const won = win({ ...s, difficulty: n });
    expect(won.firstWin).toBe(true);
    expect(justOpened(won)).toBe(n < difficulties() ? n + 1 : null);
    expect(beatenAs(won.meta, 'haru')).toBe(n);
    expect(openFor(won.meta, 'hana')).toBe(1);
    s = newRun(won);
    expect(s.difficulty ?? 1).toBe(n);
    expect(s.firstWin).toBeUndefined();
  }
  expect(openFor(s.meta, 'haru')).toBe(difficulties());
  // (won again, or on an easier one: nothing new, nothing lost)
  const again = win({ ...s, difficulty: 2 });
  expect(again.firstWin).toBeUndefined();
  expect(again.meta.beaten).toEqual({ haru: difficulties() });
  expect(again.meta.wins.haru).toBe(difficulties() + 1);
});

it('Test mode has them all open, and opens none', () => {
  const won = win(on(1, { test: true }));
  expect(won.meta.beaten).toEqual({});
  expect(won.firstWin).toBeUndefined();
  expect(openFor(won.meta, 'haru', true)).toBe(difficulties());
});

it('a new run never starts on one that is not open for who plays', () => {
  const meta = { ...newSave(3).meta, wins: { haru: 1 }, beaten: { haru: 1 } };
  expect(newRun(on(4, { meta })).difficulty).toBe(2);
  expect(newRun({ ...on(2, { meta }), character: 'hana' }).difficulty).toBeUndefined();
});

it('a star from before there were difficulties counts as the first one beaten', () => {
  const { beaten: _, ...meta } = { ...newSave(3).meta, wins: { freya: 2 } };
  const s = migrateSave({ ...newSave(3), meta } as never);
  expect(openFor(s.meta, 'freya')).toBe(2);
  expect(openFor(s.meta, 'mei')).toBe(1);
});

it('it is kept with the save, and written in the record of the run', () => {
  expect(migrateSave(JSON.parse(JSON.stringify(on(3)))).difficulty).toBe(3);
  expect(newRecord(on(3)).difficulty).toBe(3);
  expect('difficulty' in newRecord(on(1))).toBe(false);
});
