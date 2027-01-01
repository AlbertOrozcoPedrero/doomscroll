/** A subscription gives what it says, the same for everyone: whatever their character, friends or difficulty change. */
import { BASE } from '../balance';
import { PLAYABLE } from '../characters';
import { newSave, UPGRADES } from '../economy';
import { Ctx, ctxFromSave, foreseeCount, savesLeft, skipsLeft, startNight } from '../engine';
import { bossFor } from '../run';
import { runBalance } from '../runBalance';
import type { SaveData, UpgradeId } from '../types';

const run = (more: Partial<SaveData>, ups: Partial<SaveData['upgrades']> = {}): SaveData => {
  const s = { ...newSave(7), bossOrder: undefined, ...more } as SaveData;
  return { ...s, upgrades: { ...s.upgrades, ...ups } };
};
const has = (save: SaveData) => {
  const ctx: Ctx = ctxFromSave(save);
  const n = startNight(save);
  return { likes: n.likesLeft, coffee: skipsLeft(ctx, n), foresee: foreseeCount(ctx), saves: savesLeft(ctx, n) };
};
/** The number its text says */
const says = (id: UpgradeId, save: SaveData) => Number(UPGRADES.find((u) => u.id === id)!.describe(runBalance(save), 1).match(/\d+/)![0]);
const COUNTED = ['likes', 'coffee', 'foresee', 'saves'] as const;

describe.each([1, 2, 3, 4])('on difficulty %i', (difficulty) => {
  it.each(PLAYABLE.map((c) => c.id))('as %s, each one adds what it says, and nothing else', (character) => {
    for (const more of [{}, { friends: ['rule.skips.6'] }, { friends: ['rule.likes.5'] }, { extraSlots: 1 }]) {
      const save = run({ character, difficulty, ...more });
      const before = has(save);
      // (the friend for likes: you have no saves, whatever you add)
      for (const id of COUNTED.filter((x) => x !== 'saves' || !save.friends.includes('rule.likes.5')))
        for (const level of [1, 2]) expect(has(run({ character, difficulty, ...more }, { [id]: level }))).toEqual({ ...before, [id]: before[id] + level * says(id, save) });
    }
  });
});

it('the ones we start from: 20 likes, 20 skips and 5 saves, Freya 25 likes, Sol 17 skips', () => {
  expect(has(run({ character: 'bianca' }))).toMatchObject({ likes: 20, coffee: 20, saves: 5 });
  expect(has(run({ character: 'freya' }, { likes: 1 }))).toMatchObject({ likes: 30, coffee: 20 });
  expect(has(run({ character: 'sol' }, { coffee: 1 }))).toMatchObject({ likes: 20, coffee: 19 });
});

it('a friend gives the skips it says, with or without Night Mode', () => {
  for (const coffee of [0, 1, 2]) expect(has(run({ friends: ['rule.skips.6'] }, { coffee })).coffee - has(run({}, { coffee })).coffee).toBe(6);
});

it('Sore Thumb halves all your skips, the ones from Night Mode too', () => {
  // (the first boss is a minor one, drawn by the seed)
  const seed = Array.from({ length: 200 }, (_, i) => i + 1).find((x) => bossFor(run({ seed: x }), 3) === 'sorethumb')!;
  expect(seed).toBeDefined();
  for (const coffee of [0, 1, 2]) expect(has(run({ seed, day: 3 }, { coffee })).coffee).toBe(Math.ceil((BASE.sleep.skips + 2 * coffee) / 2));
});
