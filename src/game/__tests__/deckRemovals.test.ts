/**
 * Deck redesign: friends, items, upgrades and bosses that no longer make sense are gone (or not offered);
 * the category of the night is one of the 4 suits.
 * (Written with the deck redesign; not run yet: a test cleanup comes later.)
 */
import { FRIEND_MAP, FRIENDS } from '../friends';
import { allItemKeys } from '../items';
import { BASE } from '../balance';
import { offeredUpgrades, upgradeOffered } from '../economy';
import { BOSSES, bossOrderFor, OFF_BOSSES } from '../bosses';
import { nightCategory } from '../runInfo';
import { SUITS } from '../deck';
import { ensureVouchers } from '../shop';
import { makeSave } from '../../../test/fixtures';

const REMOVED_FRIENDS = ['mum', 'groupchat', 'hallmonitor', 'connector', 'zen', 'premium', 'therapist', 'reposter', 'simp', 'psychic', 'hater', 'screenshotter', 'reportsaver', 'sharesaver', 'bookworm'];

describe('friends', () => {
  it('those about shares, reports, saves, follows, category weights and removed categories are gone', () => {
    for (const id of REMOVED_FRIENDS) expect(FRIEND_MAP[id]).toBeUndefined();
    expect(FRIENDS.some((f) => f.role === 'pairAdd' || f.role === 'pairMult')).toBe(false);
    expect(FRIENDS.some((f) => f.id.endsWith('-share'))).toBe(false);
  });

  it('category friends only for the 4 suits, [see] and [like] (Fitness included)', () => {
    const cat = FRIENDS.filter((f) => f.role === 'catAdd');
    expect(cat.map((f) => f.id).sort()).toEqual(SUITS.flatMap((s) => [`${s}-see`, `${s}-like`]).sort());
    expect(FRIEND_MAP['fitness-see'].title).toBe('The Fitness Lurker');
    expect(FRIEND_MAP['fitness-like'].title).toBe('The Fitness Fan');
  });

  it('no friend mentions a category that left the deck', () => {
    const gone = ['memes', 'friends', 'drama', 'news', 'crypto', 'asmr', 'ex'];
    for (const f of FRIENDS) for (const t of gone) expect(f.description).not.toContain(`[type:${t}]`);
  });
});

describe('items', () => {
  it('Share Pass, Share Spree, Bookmark and Tune In are gone', () => {
    const keys = allItemKeys();
    for (const k of ['sharepass', 'sharespree', 'bookmark']) expect(keys).not.toContain(k);
    expect(keys.some((k) => k.startsWith('tunein-'))).toBe(false);
  });
});

describe('account upgrades', () => {
  it('Reports, Follows, Saves (features off), Algorithm Hack and Ad Blocker are not offered', () => {
    for (const id of ['reports', 'follows', 'saves', 'algorithm', 'adblock'] as const) expect(upgradeOffered(id, BASE)).toBe(false);
    expect(offeredUpgrades(BASE).map((u) => u.id).sort()).toEqual(['battery', 'coffee', 'foresee', 'likes']);
  });

  it('weekly vouchers only offer those', () => {
    const v = ensureVouchers(makeSave()).vouchers!;
    for (const o of v.offers) expect(['battery', 'coffee', 'foresee', 'likes']).toContain(o.key);
  });

  it('a feature turned back on offers its upgrade again', () => {
    expect(upgradeOffered('reports', { ...BASE, features: { ...BASE.features, report: true } })).toBe(true);
  });
});

describe('bosses', () => {
  it('Ad Break and Friends Busy are never rolled (still defined)', () => {
    expect(OFF_BOSSES).toEqual(['adbreak', 'quietchat']);
    for (const id of OFF_BOSSES) expect(BOSSES.some((b) => b.id === id)).toBe(true);
    for (let seed = 0; seed < 100; seed++) {
      const minor = bossOrderFor(seed, BASE.run.weeks, 'minor');
      expect(minor).toHaveLength(BASE.run.weeks);
      for (const id of OFF_BOSSES) expect(minor).not.toContain(id);
    }
  });
});

describe('category of the night', () => {
  it('is always one of the suits', () => {
    for (let d = 1; d < 60; d++) expect(SUITS).toContain(nightCategory(123, d));
  });
});
