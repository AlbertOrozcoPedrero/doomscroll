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
    const a = simulateRun(42, BOT_MAP.greedy, { maxNights: 4 });
    const b = simulateRun(42, BOT_MAP.greedy, { maxNights: 4 });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  test.each(['easy', 'normal', 'hard'] as Difficulty[])('night 1 is always passable by a sensible player (%s)', (difficulty) => {
    const runs = runMany('greedy', seedsFrom(1, 8), { difficulty, maxNights: 1 });
    expect(runs.every((r) => r.nights[0].passed)).toBe(true);
  });

  // KNOWN BALANCE GAP (Dec 2026): Seen hands (hands.ts) add a lot of 🧠 before any retune, so random
  // tapping now survives ~10 nights (still never wins). Targets are NOT retuned until Albert decides:
  // test.failing keeps it visible; it turns red once it passes again (flip it back to test then).
  test.failing('tapping at random never wins a Normal run, and dies in week 1', () => {
    const s = summarize(runMany('random', seedsFrom(100, 8)));
    expect(s.winRate).toBe(0);
    expect(s.survivedMean).toBeLessThan(8);
  });

  test('difficulties are ordered: Chill > Normal > Doomscroller (nights survived, greedy)', () => {
    const surv = (difficulty: Difficulty) => mean(runMany('greedy', seedsFrom(200, 6), { difficulty }).map((r) => r.survived));
    const [easy, normal, hard] = [surv('easy'), surv('normal'), surv('hard')];
    expect(easy).toBeGreaterThan(normal);
    expect(normal).toBeGreaterThan(hard);
  });

  // KNOWN BALANCE GAP (Nov 2026): after the feed/deck redesign the lookahead bot only beats
  // random tapping by ~1 night (was >= 3). Kept as test.failing so it stays visible and turns
  // red (= "now passing, flip it back to test") once the sim is re-tuned.
  test.failing('playing well matters: planning beats tapping at random by several nights', () => {
    const seeds = seedsFrom(300, 4);
    const smart = mean(runMany('lookahead', seeds, { maxNights: 10 }).map((r) => r.survived));
    const rnd = mean(runMany('random', seeds, { maxNights: 10 }).map((r) => r.survived));
    expect(smart - rnd).toBeGreaterThanOrEqual(3);
  });

  test('the shop matters: without friends, boosts and packs a good player survives fewer nights', () => {
    const seeds = seedsFrom(400, 4);
    const all = mean(runMany('greedy', seeds, { maxNights: 12 }).map((r) => r.survived));
    const none = mean(runMany('greedy', seeds, { maxNights: 12, off: ['friends', 'boosts', 'packs'] }).map((r) => r.survived));
    expect(all).toBeGreaterThan(none);
  });
});
