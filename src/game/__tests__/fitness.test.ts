/**
 * Fitness is back (deck redesign): a good category with its own content, tag, icon and channels.
 * (Written with the deck redesign; not run yet: a test cleanup comes later.)
 */
import { CHANNELS, channelsOfType, TAG_MAP, tagScope, tagsForType, TYPE_MAP } from '../content';
import { BASE } from '../balance';
import { TYPE_PATHS } from '../../components/iconPaths';
import { migrateSave } from '../storage';
import { newSave } from '../economy';

describe('Fitness category', () => {
  it('is a good category with content', () => {
    const t = TYPE_MAP.fitness;
    expect(t).toBeDefined();
    expect(t.positive).toBe(true);
    expect(t.label).toBe('Fitness');
    expect(t.templates.length).toBeGreaterThan(0);
    expect(t.emojis.length).toBeGreaterThan(0);
    expect(t.colors.length).toBeGreaterThan(0);
    expect(t.handleRoots.length).toBeGreaterThan(0);
  });

  it('has its own exclusive tag #gains', () => {
    expect(TAG_MAP.gains).toBeDefined();
    expect(tagScope('gains')).toEqual({ kind: 'own', type: 'fitness' });
    expect(tagsForType('fitness')).toContain('gains');
  });

  it('has channels, an icon and balance numbers', () => {
    expect(channelsOfType('fitness').length).toBe(TYPE_MAP.fitness.channelCount);
    expect(new Set(CHANNELS.map((c) => c.handle)).size).toBe(CHANNELS.length);
    expect(TYPE_PATHS.fitness).toBeTruthy();
    expect(BASE.categories.fitness).toEqual(BASE.categories.pets);
  });

  it('is no longer dropped from saves', () => {
    const s = newSave(1);
    const m = migrateSave({ ...s, catSeen: { ...s.catSeen, fitness: 2 } });
    expect(m.catSeen.fitness).toBe(2);
  });
});
