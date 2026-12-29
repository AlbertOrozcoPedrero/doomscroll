/** Achievements: one per character, from the same wins as the stars. */
import { ACHIEVEMENTS } from '../achievements';
import { canPlayAs, PLAYABLE, PREMIUM_COUNT } from '../characters';
import { collectionEntries } from '../collection';

it('32, one per character you can play as; winning as one gives only theirs', () => {
  expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(32);
  const got = collectionEntries(undefined, { haru: 1 }).filter((e) => e.tab === 'achievements');
  expect(got).toHaveLength(32);
  expect(got.filter((e) => e.got).map((e) => e.id)).toEqual(['win.haru']);
});

it('free: the first pair of each category; Premium: the other 24', () => {
  expect(PLAYABLE.filter((c) => canPlayAs(c.id, false)).map((c) => c.id)).toEqual(['freya', 'finn', 'hana', 'haru', 'mei', 'ming', 'marisol', 'mateo']);
  expect(PREMIUM_COUNT).toBe(24);
  expect(PLAYABLE.every((c) => canPlayAs(c.id, true))).toBe(true);
});
