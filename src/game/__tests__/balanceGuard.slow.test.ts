/**
 * Balance guard rails: small bot simulations (src/game/sim) that fail when a change breaks the
 * game's basic shape. Thresholds are loose on purpose (few seeds); the full picture is the lab
 * (`npm run sim:lab`) and its dashboard.
 */
import { simulateRun } from '../sim/core';
import { BOT_MAP } from '../sim/bots';
import { seedsFrom, summarize, runMany } from '../sim/lab';
import { Difficulty } from '../balance';

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe('balance guard rails (bots)', () => {
  test('a simulated run is deterministic', () => {
    const a = simulateRun(42, BOT_MAP.planner, { maxNights: 4 });
    const b = simulateRun(42, BOT_MAP.planner, { maxNights: 4 });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  test.each(['easy', 'normal', 'hard'] as Difficulty[])('night 1 is always passable by a sensible player (%s)', (difficulty) => {
    const runs = runMany('planner', seedsFrom(1, 8), { difficulty, maxNights: 1 });
    expect(runs.every((r) => r.nights[0].passed)).toBe(true);
  });

  test('tapping at random never wins a Normal run, and dies in week 1', () => {
    const s = summarize(runMany('random', seedsFrom(100, 8)));
    expect(s.winRate).toBe(0);
    expect(s.survivedMean).toBeLessThan(8);
  });

  test('difficulties are ordered: Chill > Normal > Doomscroller (nights survived, careful)', () => {
    const surv = (difficulty: Difficulty) => mean(runMany('careful', seedsFrom(200, 24), { difficulty }).map((r) => r.survived));
    const [easy, normal, hard] = [surv('easy'), surv('normal'), surv('hard')];
    expect(easy).toBeGreaterThan(normal);
    expect(normal).toBeGreaterThan(hard);
  });

  test('playing well matters: planning beats tapping at random by several nights', () => {
    const seeds = seedsFrom(300, 4);
    const smart = mean(runMany('planner', seeds, { maxNights: 10 }).map((r) => r.survived));
    const rnd = mean(runMany('random', seeds, { maxNights: 10 }).map((r) => r.survived));
    expect(smart - rnd).toBeGreaterThanOrEqual(3);
  });

  test('the shop matters: without friends and objects a good player survives fewer nights', () => {
    const seeds = seedsFrom(400, 8);
    const all = mean(runMany('planner', seeds).map((r) => r.survived));
    const none = mean(runMany('planner', seeds, { off: ['friends', 'objects'] }).map((r) => r.survived));
    expect(all).toBeGreaterThan(none);
  });
});
