/**
 * Collection: every upgrade and boss; grouped, filtered and sorted.
 */
import { BOSSES } from '../bosses';
import { collectionEntries, CollectionTab, GROUPS, hasRarity, viewCollection } from '../collection';
import { PLAYABLE } from '../characters';
import { BAD_KINDS, BAD_POSTS, FILTER_IDS, SEAL_IDS } from '../deck';
import { STEPS, UPGRADES } from '../economy';
import { HAND_IDS, HAND_NAMES } from '../hands';
import { OBJECT_PACK_KINDS } from '../objectPack';

const all = collectionEntries();
const base = { group: null, types: [], values: [], sort: 'group' as const };

describe('collection', () => {
  it('lists everything in the game', () => {
    // category upgrades are off for now: not listed
    expect(all.filter((e) => e.tab === 'upgrades')).toHaveLength(UPGRADES.length * STEPS);
    expect(all.filter((e) => e.tab === 'bosses')).toHaveLength(BOSSES.length);
    expect(all.filter((e) => e.tab === 'packs')).toHaveLength(OBJECT_PACK_KINDS.length);
    expect(all.filter((e) => e.tab === 'hands').map((e) => e.name)).toEqual(HAND_IDS.map((id) => HAND_NAMES[id]));
    expect(all.filter((e) => e.tab === 'abilities')).toHaveLength(PLAYABLE.length / 2);
    expect(new Set(all.map((e) => `${e.tab}/${e.id}`)).size).toBe(all.length);
  });

  it('no text says "pack": in the shop they are a parcel, a chat, faces…', () => {
    for (const e of all) expect([e.name, e.description, ...(e.lines ?? []).map((l) => l.label ?? '')].join(' ')).not.toMatch(/\bpacks?\b/i);
    for (const g of Object.values(GROUPS).flat()) expect(g.label).not.toMatch(/\bpacks?\b/i);
  });

  it('every entry is in one of its tab\'s groups', () => {
    for (const e of all) expect(GROUPS[e.tab].map((g) => g.id)).toContain(e.group);
  });

  it('posts: the 3 rarities, every filter, every hashtag and every bad post, each saying what it does', () => {
    const layers = viewCollection(all, { ...base, tab: 'layers' });
    expect(layers.map((s) => s.key)).toEqual(['rarity', 'filter', 'seal', 'bad']);
    expect(layers[0].entries.map((e) => e.name).sort()).toEqual(['Hyped', 'Trending', 'Viral']);
    expect(layers[1].entries).toHaveLength(FILTER_IDS.length);
    expect(layers[2].entries.map((e) => e.name).sort()).toEqual(SEAL_IDS.map((id) => `#${id}`).sort());
    expect(layers[3].entries.map((e) => e.name)).toEqual(BAD_KINDS.map((k) => BAD_POSTS[k].name));
    for (const s of layers) for (const e of s.entries) expect(e.description.length).toBeGreaterThan(0);
  });

  it('bosses: Saturday bosses, then Sunday bosses', () => {
    expect(viewCollection(all, { ...base, tab: 'bosses' }).map((s) => s.key)).toEqual(['minor', 'major', 'final']);
  });

  it('only friends and objects have a rarity to sort by', () => {
    expect((Object.keys(GROUPS) as CollectionTab[]).filter((t) => hasRarity(all, t))).toEqual(['friends', 'objects']);
  });

  it('a tab with one group has no title', () => {
    expect(viewCollection(all, { ...base, tab: 'hands' }).map((s) => s.title)).toEqual([null]);
  });

  it('one A–Z list', () => {
    const az = viewCollection(all, { ...base, tab: 'bosses', sort: 'name' });
    expect(az).toHaveLength(1);
    const names = az[0].entries.map((e) => e.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });
});
