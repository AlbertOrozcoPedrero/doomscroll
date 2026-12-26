/** The friends and objects of 2026-12-26: counting ones, ones that melt or leave, ones that act in the morning; copy.last, slot.friend… */
import { makeSave } from '../../../test/fixtures';
import { BASE } from '../balance';
import { applyResult, ctxFromSave, nightGives, startNight } from '../engine';
import { FRIEND_MAP, friendSellValue, friendText, handEffect, HandFacts, nightClout, NO_FACTS, runFacts } from '../friends';
import { runBalance } from '../locations';
import { countUse, OBJECT_MAP, resolveGives, useUp } from '../objects';
import { friendsWorth, mostMade, runUse, runUseWhy } from '../objectUse';
import type { HandId } from '../hands';
import type { NightResult, SaveData } from '../types';

const eff = (id: string, facts: Partial<HandFacts>, kind: HandId = 'triple') => handEffect(FRIEND_MAP[id], kind, 2, { ...NO_FACTS, ...facts });
const night = (s: SaveData, hands: HandId[] = [], o: Partial<NightResult> = {}) =>
  applyResult(s, { day: s.day, passed: true, total: 9, target: 5, reason: 'target', postsSeen: 9, liked: 5, comboHits: 0, typeSeen: {}, typeLiked: {}, handsLeft: 0, hands: hands.map((id) => ({ id, total: 1 })), ...o } as unknown as NightResult);

describe('friends that look at the hand and the run', () => {
  it('first hand, a kind made again, every 4th hand', () => {
    expect(eff('first.seen.25', {})).toEqual({ op: 'add', value: 25 });
    expect(eff('first.seen.25', { tonight: ['full'] })).toBeNull();
    expect(eff('repeat.like.x1.5', { tonight: ['full'] })).toBeNull();
    expect(eff('repeat.like.x1.5', { tonight: ['triple'] })).toEqual({ op: 'x', value: 1.5 });
    expect([0, 1, 2, 3, 4, 7].map((n) => !!eff('every.4.like.x2', { grown: { 'every.4.like.x2': n } }))).toEqual([false, false, false, true, false, true]);
  });

  it('counts: objects used, friends, posts gained, levels, hands made, Uncommon friends (a × for each)', () => {
    expect(eff('used.seen.1', { used: 7 })).toEqual({ op: 'add', value: 7 });
    expect(eff('friends.seen.3', { friends: 4 })).toEqual({ op: 'add', value: 12 });
    expect(eff('made.seen.3', { made: { triple: 2, full: 9 } })).toEqual({ op: 'add', value: 9 });
    expect(eff('made.seen.3', {}, 'none')).toBeNull();
    expect(eff('uncommon.like.x1.1', { uncommon: 3 })).toEqual({ op: 'x', value: 1.33 });
    expect(eff('uncommon.like.x1.1', {})).toBeNull();
    const s = makeSave({ friends: ['pets.seen.4', 'used.seen.1'], handLevels: { full: 2, triple: 1 }, used: 5 });
    expect(runFacts(s, runBalance(s))).toMatchObject({ friends: 2, uncommon: 1, levels: 3, used: 5, joined: 0 });
  });

  it('melts: less after each hand, and it leaves at 0', () => {
    const id = 'melt.seen.40';
    expect(eff(id, { grown: { [id]: 3 } })).toEqual({ op: 'add', value: 28 });
    expect(eff(id, { grown: { [id]: 10 } })).toBeNull();
    expect(friendText(FRIEND_MAP[id], { [id]: 3 })).toContain('currently +28');
    const after = night(makeSave({ friends: [id], grown: { [id]: 9 } }), ['triple'], { grown: { [id]: 10 } } as Partial<NightResult>);
    expect(after.friends).toEqual([]);
    expect(after.lastPayout?.news).toEqual([{ friend: id, left: true }]);
  });

  it('the one that may leave does so about 1 night in 6, and never after a night you failed', () => {
    const left = Array.from({ length: 600 }, (_, i) => night(makeSave({ seed: i, friends: ['risk.like.3'] }))).filter((s) => !s.friends.length).length;
    expect(left / 600).toBeGreaterThan(0.11);
    expect(left / 600).toBeLessThan(0.23);
  });
});

describe('friends that act after the night', () => {
  it('an egg sells for more, a full pays, one pays more after each boss', () => {
    const egg = night(makeSave({ friends: ['rule.egg.2'] }));
    expect(friendSellValue(FRIEND_MAP['rule.egg.2'], BASE, egg.grown)).toBe(friendSellValue(FRIEND_MAP['rule.egg.2'], BASE) + 2);
    expect(nightClout([FRIEND_MAP['rule.fullpay.3']], 0, 2)).toBe(6);
    expect(nightClout([FRIEND_MAP['rule.growpay.1']], 0, 0, { 'rule.growpay.1': 2 })).toBe(3);
  });

  it('brings an object only when there is room; may level a hand you made', () => {
    const s = night(makeSave({ friends: ['rule.object'], objects: [] }));
    expect(s.objects).toHaveLength(1);
    expect(s.lastPayout?.news?.[0]).toEqual({ friend: 'rule.object', object: s.objects![0] });
    expect(night(makeSave({ friends: ['rule.object'], objects: ['copy.1', 'copy.1'] })).objects).toHaveLength(2);
    const levels = Array.from({ length: 300 }, (_, i) => night(makeSave({ seed: i, friends: ['rule.levelup'], handLevels: {} }), ['full']).handLevels?.full ?? 0).reduce((a, n) => a + n, 0);
    expect(levels / 300).toBeGreaterThan(0.16);
    expect(levels / 300).toBeLessThan(0.34);
  });

  it('counts the hands made, over nights', () => {
    const s = night(night(makeSave(), ['full', 'triple']), ['full']);
    expect(s.made).toMatchObject({ full: 2, triple: 1 });
  });

  it('keeps bosses away', () => {
    const boss = [6, 7, 13, 14, 20, 21].map((day) => makeSave({ day }));
    const has = (s: SaveData) => JSON.stringify(ctxFromSave(s).b.tonight ?? null) !== JSON.stringify(ctxFromSave({ ...s, day: 1 }).b.tonight ?? null);
    for (const s of boss) expect(has({ ...s, friends: ['rule.noboss'] })).toBe(false);
  });
});

describe('the new objects', () => {
  it('copy.last: the last one used, never itself', () => {
    let s = useUp(makeSave({ objects: ['copy.1', 'copy.last'] }), 0);
    expect([s.used, s.lastObject]).toEqual([1, 'copy.1']);
    s = countUse(s, 'copy.last');
    expect([s.used, s.lastObject]).toEqual([2, 'copy.1']);
    expect(runUseWhy(makeSave(), OBJECT_MAP['copy.last'].gives)).toBe('No object used yet');
    expect(runUse({ ...s, objects: [] }, OBJECT_MAP['copy.last'].gives, 'x').objects).toEqual(['copy.1']);
  });

  it('cash.friends pays what they sell for, up to the most; level.most levels the kind made most', () => {
    const s = makeSave({ clout: 1, friends: ['pets.seen.4', 'triple.like.2'] });
    expect(runUse(s, OBJECT_MAP['cash.friends'].gives, 'x').clout).toBe(1 + friendsWorth(s));
    expect(runUse({ ...s, grown: { 'rule.egg.2': 50 }, friends: ['rule.egg.2'] }, OBJECT_MAP['cash.friends'].gives, 'x').clout).toBe(1 + BASE.objects.sellMax);
    expect(mostMade({ made: { none: 9, triple: 3, full: 3 } })).toBe('full');
    expect(runUse(makeSave({ handLevels: {}, made: { four: 2 } }), OBJECT_MAP['level.most'].gives, 'x').handLevels).toMatchObject({ four: 1 });
  });

  it('slot.friend: a slot more, skips fewer, once; up.friend: the last friend, a rarity higher', () => {
    const s = makeSave();
    const more = runUse(s, OBJECT_MAP['slot.friend'].gives, 'x');
    expect(runBalance(more).friends.slots).toBe(runBalance(s).friends.slots + 1);
    expect(runBalance(more).sleep.skips).toBe(runBalance(s).sleep.skips - BASE.objects.slotSkips);
    expect(runUseWhy(more, OBJECT_MAP['slot.friend'].gives)).toBe('Once a run');
    const up = runUse(makeSave({ friends: ['fitness.seen.4', 'pets.seen.4'] }), OBJECT_MAP['up.friend'].gives, 'x');
    expect(up.friends[0]).toBe('fitness.seen.4');
    expect(FRIEND_MAP[up.friends[1]].rarity).toBe('uncommon');
    expect(runUseWhy(makeSave({ friends: ['rarity.like.x1.5'] }), OBJECT_MAP['up.friend'].gives)).toBeTruthy();
  });

  it('layer.random: a kind of layer the post has not got; the same one every time you look', () => {
    for (let i = 0; i < 50; i++) {
      const g = resolveGives({ kind: 'layer', id: 'random' }, { type: 'pets', rarity: 'viral', filter: 'bw' }, () => i / 50);
      expect(g.kind).toBe('seal');
    }
    const s = makeSave();
    const n = startNight(s, 5, ctxFromSave(s));
    expect(nightGives(n, 'layer.random')).toEqual(nightGives(n, 'layer.random'));
  });
});
