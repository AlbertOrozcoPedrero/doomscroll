/** Winning a run: its length, and the star it gives whoever you play as (meta.wins), kept from run to run. */
import { newRun, newSave } from '../economy';
import { applyResult, ctxFromSave, finishNight, startNight } from '../engine';
import { totalNights } from '../run';
import { migrateSave } from '../storage';
import { SaveData } from '../types';

const at = (day: number, o: Partial<SaveData> = {}): SaveData => ({ ...newSave(3), day, character: 'haru', ...o });
const play = (save: SaveData, passed = true) => {
  const ctx = ctxFromSave(save);
  return applyResult(save, { ...finishNight(ctx, startNight(save, undefined, ctx)), passed });
};
const LAST = totalNights(newSave(3));

it('a run is 8 rounds of 3 targets, won on the last one', () => {
  expect(LAST).toBe(24);
  expect(play(at(21)).runWon).toBe(false);
  expect(play(at(LAST)).runWon).toBe(true);
});

it('a win counts for that character only, not their pair, and stays in the next runs', () => {
  const won = play(at(LAST));
  expect(won.meta.wins).toEqual({ haru: 1 });
  const next = newRun(won);
  expect(next.meta.wins).toEqual({ haru: 1 });
  expect(play({ ...next, day: LAST }).meta.wins).toEqual({ haru: 2 });
  expect(play({ ...next, day: LAST, character: 'hana' }).meta.wins).toEqual({ haru: 1, hana: 1 });
});

it('no star for a lost run, a target before the last, or Test mode', () => {
  expect(play(at(LAST), false).meta.wins).toEqual({});
  expect(play(at(LAST - 1)).meta.wins).toEqual({});
  const test = at(1, { test: true });
  const won = play({ ...test, day: totalNights(test) });
  expect(won.runWon).toBe(true);
  expect(won.meta.wins).toEqual({});
});

it('a save from before the stars has none, and keeps the rest', () => {
  const { wins: _, ...meta } = { ...newSave(3).meta, bestDay: 9 };
  expect(migrateSave({ ...newSave(3), meta } as never).meta).toEqual({ ...meta, wins: {} });
});
