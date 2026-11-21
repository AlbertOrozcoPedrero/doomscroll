/**
 * Collection: every friend, app, item, upgrade and boss; grouped, filtered and sorted.
 */
import { APPS } from '../apps';
import { BOSSES } from '../bosses';
import { collectionEntries, GROUPS, viewCollection } from '../collection';
import { UPGRADES } from '../economy';
import { FRIENDS } from '../friends';
import { allItemKeys } from '../items';

const all = collectionEntries();
const base = { group: null, types: [], values: [], sort: 'group' as const };

describe('collection', () => {
  it('lists everything in the game', () => {
    expect(all.filter((e) => e.tab === 'friends')).toHaveLength(FRIENDS.length);
    expect(all.filter((e) => e.tab === 'apps')).toHaveLength(APPS.length);
    // Level Up items and category upgrades are off for now: not listed
    expect(all.filter((e) => e.tab === 'items')).toHaveLength(allItemKeys().filter((k) => !k.startsWith('levelup')).length);
    expect(all.filter((e) => e.tab === 'upgrades')).toHaveLength(UPGRADES.length);
    expect(all.filter((e) => e.tab === 'bosses')).toHaveLength(BOSSES.length);
  });

  it('every entry is in one of its tab\'s groups', () => {
    for (const e of all) expect(GROUPS[e.tab].map((g) => g.id)).toContain(e.group);
  });

  it('groups by what they do', () => {
    const g = (id: string) => all.find((e) => e.id === id)!.group;
    expect(g('pets-see')).toBe('dopamine');
    expect(g('plug')).toBe('charges');
    expect(g('zen')).toBe('feed');
    expect(g('mum')).toBe('special');
    expect(g('snappy')).toBe('dopamine');
    expect(g('mirror')).toBe('special');
    expect(g('espresso')).toBe('sleep');
  });

  it('filters by category: anything that mentions it (and friends who take shares of it)', () => {
    const v = viewCollection(all, { ...base, tab: 'friends', types: ['food'] }).flatMap((s) => s.entries.map((e) => e.id));
    expect(v).toContain('food-see'); // The Foodie Lurker
    expect(v).toContain('cozy-like'); // Food + ASMR
    expect(v).not.toContain('pets-see');
    const items = viewCollection(all, { ...base, tab: 'items', types: ['pets'] }).flatMap((s) => s.entries.map((e) => e.id));
    expect(items).toContain('viralpost:pets');
    expect(items.every((k) => k.endsWith(':pets'))).toBe(true);
  });

  it('filters by value (Seen / Like / Share)', () => {
    const like = viewCollection(all, { ...base, tab: 'apps', values: ['like'] }).flatMap((s) => s.entries.map((e) => e.id));
    expect(like).toContain('hypehouse');
    expect(like).not.toContain('snappy');
    const share = viewCollection(all, { ...base, tab: 'friends', values: ['share'] }).flatMap((s) => s.entries.map((e) => e.id));
    expect(share).toContain('connector');
    expect(share).toContain('pets-share');
    expect(share).not.toContain('pets-see');
  });

  it('sorts into group sections, rarity sections or one A–Z list', () => {
    const byGroup = viewCollection(all, { ...base, tab: 'items' });
    expect(byGroup.map((s) => s.key)).toEqual(GROUPS.items.map((g) => g.id).filter((id) => byGroup.some((s) => s.key === id)));
    const byRarity = viewCollection(all, { ...base, tab: 'friends', sort: 'rarity' });
    expect(byRarity[0].key).toBe('legend'); // your mum first
    const az = viewCollection(all, { ...base, tab: 'apps', sort: 'name' });
    expect(az).toHaveLength(1);
    const names = az[0].entries.map((e) => e.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });
});
