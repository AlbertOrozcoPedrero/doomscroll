/**
 * Save migration: a save from this version keeps everything (missing fields get defaults);
 * anything older starts a new run, keeping the meta stats.
 */
import { newSave } from '../economy';
import { migrateSave, SAVE_VERSION } from '../storage';

describe('save migration', () => {
  it('a save from this version is kept, with defaults for what it lacks', () => {
    const s = { ...newSave(3), clout: 42 };
    const { stats: _s, ...partial } = s;
    const m = migrateSave(partial);
    expect(m.version).toBe(SAVE_VERSION);
    expect(m.clout).toBe(42);
    expect(m.stats).toEqual(newSave().stats);
  });

  it('a save from when there were difficulties keeps its run on the only one; Test mode stays on', () => {
    const hard = migrateSave({ ...newSave(5), day: 4, difficulty: 'hard' } as never);
    expect(hard.day).toBe(4);
    expect(hard.test).toBeUndefined();
    expect('difficulty' in hard).toBe(false);
    expect(migrateSave({ ...newSave(5), difficulty: 'test' } as never).test).toBe(true);
  });

  it('an older save starts a new run, keeping meta', () => {
    const old = { ...newSave(5), version: 5, clout: 99, day: 9, difficulty: 'hard', location: 'bus', meta: { ...newSave().meta, bestDay: 7 }, apps: ['snappy'], batteryPct: 40 };
    const m = migrateSave(old as never);
    expect(m.version).toBe(SAVE_VERSION);
    expect(m.day).toBe(1);
    expect((m as unknown as Record<string, unknown>).difficulty).toBeUndefined();
    expect(m.meta.bestDay).toBe(7);
    expect((m as unknown as Record<string, unknown>).apps).toBeUndefined();
    expect((m as unknown as Record<string, unknown>).batteryPct).toBeUndefined();
  });

  it('a v7 save (with the old friends and items) starts a new run, without them', () => {
    const m = migrateSave({ ...newSave(5), version: 7, day: 9, friends: ['pets-see'], items: ['espresso'] } as never);
    expect(m.day).toBe(1);
    expect(m.friends).toEqual([]);
    expect((m as unknown as Record<string, unknown>).items).toBeUndefined();
  });

  it('packs the game doesn\'t have are dropped', () => {
    const s0 = newSave(3);
    const s = { ...s0, shop: { day: 1, rerolls: 0, offers: [], packs: [{ id: 'a', packId: 'category', sold: false }, { id: 'b', packId: 'friends', sold: false }] } };
    expect(migrateSave(s).shop!.packs.map((p) => p.id)).toEqual(['a']);
  });

  it('friends and objects named onrepeat / sponsored get their hashtag\'s name (relatable / motivation)', () => {
    const s = { ...newSave(3), friends: ['onrepeat.seen.10', 'sponsored.seen.x2'], objects: ['make.onrepeat', 'make.sponsored', 'make.duet'] };
    const m = migrateSave(s);
    expect(m.friends).toEqual(['relatable.seen.25', 'motivation.like.4']);
    expect(m.objects).toEqual(['make.relatable', 'make.motivation', 'make.duet']);
  });

  it('friends whose number changed keep their place under the new alias, from any earlier number', () => {
    const s = { ...newSave(3), friends: ['viral.seen.10', 'viral.like.6', 'hyped.seen.15', 'bw.like.2', 'pets.seen.4'] };
    expect(migrateSave(s).friends).toEqual(['viral.seen.40', 'viral.like.12', 'hyped.seen.20', 'bw.like.4', 'pets.seen.4']);
  });

  it('hands are hits: their friends and objects keep their place, what they grew and the last ones used too', () => {
    const s = {
      ...newSave(3), friends: ['full.like.4', 'five.like.x2', 'rule.hands.1', 'full.grow.like.1', 'full.grow.like.1~2'], objects: ['level.none', 'level.four'], lastObject: 'level.full',
      grown: { 'full.grow.like.1': 3, 'full.grow.like.1~2': 1 }, lastPayout: { night: 3, likes: 0, interest: 0, total: 3, found: { friend: 'four.like.x1.5' }, news: [{ friend: 'rule.fullpay.3', object: 'level.five' }] },
    };
    const m = migrateSave(s as never);
    expect(m.friends).toEqual(['tripledouble.like.4', 'penta.like.x3', 'rule.likes.5', 'tripledouble.grow.like.1', 'tripledouble.grow.like.1~2']);
    expect(m.objects).toEqual(['level.plain', 'level.quad']);
    expect(m.lastObject).toBe('level.tripledouble');
    expect(m.grown).toEqual({ 'tripledouble.grow.like.1': 3, 'tripledouble.grow.like.1~2': 1 });
    expect(m.lastPayout).toMatchObject({ found: { friend: 'quad.like.x1.5' }, news: [{ friend: 'rule.tripledoublepay.3', object: 'level.penta' }] });
  });

  it('…what they grew too; the Two pair grower is now the Full one, from 0', () => {
    const s = { ...newSave(3), friends: ['triple.grow.1', 'twopair.grow.2'], grown: { 'triple.grow.1': 5, 'twopair.grow.2': 9 }, nextNightBuffs: [{ friend: 'viral.like.8' }, { source: 'Skip', likes: 1 }] };
    const m = migrateSave(s as never);
    expect(m.friends).toEqual(['triple.grow.2', 'tripledouble.grow.like.1']);
    expect(m.grown).toEqual({ 'triple.grow.2': 5 });
    // (a gift from the old gift chat is gone; a skip's bonus stays)
    expect(m.nextNightBuffs).toEqual([{ source: 'Skip', likes: 1 }]);
    // every name a friend ever had leads to one the game has
    for (const id of ['clout.seen.2', 'twopair.like.2', 'noskips.like.4', 'saved.seen.20', 'rule.saves.1', 'rarity.like.x2', 'duet.like.4', 'goldhour.like.4']) expect(migrateSave({ ...newSave(3), friends: [id] } as never).friends).toHaveLength(1);
  });

  it('a save from when there were other places and their events loads without them', () => {
    const m = migrateSave({ ...newSave(), location: 'bus', practiceEvent: 'bus.stop' } as never);
    expect(m).not.toHaveProperty('location');
    expect(m).not.toHaveProperty('practiceEvent');
  });
});
