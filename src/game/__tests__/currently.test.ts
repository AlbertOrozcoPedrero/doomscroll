/** "(currently +6)": what the friends and objects that depend on your run are worth right now. */
import { makeSave } from '../../../test/fixtures';
import { friendNow, friendTextNow, morningFacts, objectNow, withObjectNow } from '../currently';
import { ctxFromSave, handFacts, skipsLeft, startNight } from '../engine';
import { FRIEND_MAP, FRIENDS, friendText } from '../friends';
import { OBJECT_MAP, OBJECTS, objectText } from '../objects';
import { startingDeck } from '../deck';
import { SaveData } from '../types';

const run = (extra: Partial<SaveData> = {}): SaveData => makeSave({ day: 3, clout: 17, friends: ['pets.seen.4', 'triple.like.2'], used: 4, made: { triple: 3, twoPair: 1 }, handLevels: { full: 2 }, deck: startingDeck(1), ...extra });
const says = (id: string, save: SaveData, offer = true) => friendTextNow(FRIEND_MAP[id], morningFacts(save), { offer, last: save.lastObject });

it('a friend on offer says what it would give now', () => {
  const s = run();
  const more = { ...s, deck: [...s.deck!, { ...s.deck![0], id: 'x1' }, { ...s.deck![0], id: 'x2' }] };
  expect(says('joined.like.2', more)).toBe('For each post your feed has gained since the start: +2 Rush (currently +4)');
  expect(says('joined.like.2', s)).toContain('(currently +0)');
  expect(says('thin.like.1', { ...s, deck: s.deck!.slice(3) })).toContain('(currently +3)');
  expect(says('clout.seen.3', s)).toContain('(currently +51)');
  expect(says('used.seen.1', s)).toContain('(currently +4)');
  expect(says('levels.seen.3', s)).toContain('(currently +6)');
  // (this hand counts too: a 4th Triple)
  expect(says('made.seen.3', s)).toContain('(currently +12 for Triple)');
  expect(says('made.seen.3', run({ made: {} }))).toContain('(currently +3)');
  expect(says('layered.like.x1.5', s)).toContain('(currently 0 of 10)');
  // it counts itself, bought or not
  expect(says('friends.seen.3', s)).toContain('(currently +9)');
  expect(says('friends.seen.3', { ...s, friends: [...s.friends, 'friends.seen.3'] }, false)).toContain('(currently +9)');
  expect(says('uncommon.like.x1.1', s)).toContain('(currently ×1.1)');
  expect(says('uncommon.like.x1.1', run({ friends: [] }))).toContain('(currently ×1)');
  // the ones that grow, not bought yet
  expect(says('triple.grow.2', s)).toContain('(currently +0)');
  expect(says('melt.seen.40', s)).toContain('(currently +40)');
  // nothing to say
  expect(says('pets.seen.4', s)).toBe(friendText(FRIEND_MAP['pets.seen.4']));
});

it('every friend that counts something says it', () => {
  const facts = morningFacts(run());
  for (const f of FRIENDS.filter((x) => x.target.kind === 'night' && x.target.id !== 'grown')) expect([f.id, friendNow(f, facts, true)]).toEqual([f.id, expect.stringMatching(/^[+×]\d/)]);
});

it('skips: the ones the next night starts with; bad posts and Fulls are counted only at night', () => {
  const s = run({ friends: ['bad.seen.3', 'rule.badpay.1', 'rule.fullpay.3'] });
  const ctx = ctxFromSave(s);
  const night = startNight(s);
  expect(morningFacts(s).skips).toBe(skipsLeft(ctx, night));
  for (const id of s.friends) expect(says(id, s, false)).not.toContain('currently');
  const facts = { ...handFacts(ctx, night), bad: 2, tonight: ['full', 'triple', 'full'] };
  expect(s.friends.map((id) => friendNow(FRIEND_MAP[id], facts, true))).toEqual(['+6', '+2', '+6']);
});

it('objects: clout they would pay, the kind of hand and the object they mean', () => {
  const s = run({ lastObject: 'make.viral', clout: 7 });
  const text = (id: string, save = s) => withObjectNow(OBJECT_MAP[id], save, objectText(OBJECT_MAP[id]));
  expect(text('double.clout')).toBe('Doubles your 👑 clout (up to +10, currently +7)');
  expect(text('double.clout', run({ clout: 40 }))).toContain('currently +10)');
  expect(text('cash.friends')).toMatch(/\(up to \+12, currently \+[1-9]\d*\)/);
  expect(text('level.most')).toContain('(currently Triple)');
  expect(text('copy.last')).toContain('(currently make.viral)');
  expect(text('copy.last', run())).toContain('(currently none)');
  expect(OBJECTS.filter((o) => objectNow(o, s)).map((o) => o.id).sort()).toEqual(['cash.friends', 'copy.last', 'double.clout', 'level.most']);
});
