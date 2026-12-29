/** Everything in the game has a name a player reads, in every language, never its id (names.ts) */
import { ES } from '../../i18n/es';
import { abilityOf } from '../abilities';
import { ACHIEVEMENTS } from '../achievements';
import { PLAYABLE } from '../characters';
import { collectionEntries } from '../collection';
import { FRIENDS, friendHandle } from '../friends';
import { ABILITY_NAMES, ACHIEVEMENT_NAMES, FRIEND_NAMES, OBJECT_NAMES } from '../names';
import { OBJECTS } from '../objects';

const LISTS = { FRIEND_NAMES, OBJECT_NAMES, ABILITY_NAMES, ACHIEVEMENT_NAMES };
const twice = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) !== i);

it('every friend, object, ability and achievement has its name, and no name is left over', () => {
  expect(Object.keys(FRIEND_NAMES).sort()).toEqual(FRIENDS.map((f) => f.id).sort());
  expect(Object.keys(OBJECT_NAMES).sort()).toEqual(OBJECTS.map((o) => o.id).sort());
  expect(Object.keys(ABILITY_NAMES).sort()).toEqual(PLAYABLE.filter((c) => c.who === 'girl').map((c) => c.id).sort());
  expect(Object.keys(ACHIEVEMENT_NAMES).sort()).toEqual(PLAYABLE.map((c) => c.id).sort());
  // (what the screens use)
  expect([...FRIENDS.map((f) => f.name), ...OBJECTS.map((o) => o.name), ...PLAYABLE.map((c) => abilityOf(c.id)!.name), ...ACHIEVEMENTS.map((a) => a.name)].filter((n) => !n)).toEqual([]);
});

it('no two of a kind are called the same, in any language', () => {
  for (const list of Object.values(LISTS)) {
    const names = Object.values(list);
    expect(twice(names)).toEqual([]);
    expect(twice(names.map((n) => ES[n]))).toEqual([]);
  }
});

it('an account looks like one in every language: no spaces, capitals or accents', () => {
  for (const n of Object.values(FRIEND_NAMES)) for (const x of [n, ES[n]]) expect(x).toMatch(/^[a-z0-9]+(\.[a-z0-9]+)*$/);
});

it('the Collection never shows an id', () => {
  const ids = new Set([...FRIENDS.map((f) => friendHandle({ ...f, name: undefined })), ...OBJECTS.map((o) => o.id)]);
  expect(collectionEntries().filter((e) => !e.name || ids.has(e.name))).toEqual([]);
});
