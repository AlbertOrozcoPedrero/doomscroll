/**
 * Collection: every upgrade and boss; grouped, filtered and sorted.
 */
import { BOSSES } from '../bosses';
import { collectionEntries, GROUPS, viewCollection } from '../collection';
import { UPGRADES } from '../economy';

const all = collectionEntries();
const base = { group: null, types: [], values: [], sort: 'group' as const };

describe('collection', () => {
  it('lists everything in the game', () => {
    // category upgrades are off for now: not listed
    expect(all.filter((e) => e.tab === 'upgrades')).toHaveLength(UPGRADES.length);
    expect(all.filter((e) => e.tab === 'bosses')).toHaveLength(BOSSES.length);
  });

  it('every entry is in one of its tab\'s groups', () => {
    for (const e of all) expect(GROUPS[e.tab].map((g) => g.id)).toContain(e.group);
  });

  it('bosses: Saturday bosses, then Sunday bosses', () => {
    expect(viewCollection(all, { ...base, tab: 'bosses' }).map((s) => s.key)).toEqual(['minor', 'major']);
  });

  it('one A–Z list', () => {
    const az = viewCollection(all, { ...base, tab: 'bosses', sort: 'name' });
    expect(az).toHaveLength(1);
    const names = az[0].entries.map((e) => e.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });
});
