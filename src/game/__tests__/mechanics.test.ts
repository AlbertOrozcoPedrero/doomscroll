import { FRIENDS } from '../friends';
import { MECHANICS, mechanicsOf } from '../mechanics';

describe('friends by mechanic', () => {
  it('every friend is in at least one, and never twice in the same', () => {
    for (const f of FRIENDS) {
      const m = mechanicsOf(f);
      expect([f.id, m.length > 0 && m.every((x) => x in MECHANICS)]).toEqual([f.id, true]);
      expect(new Set(m).size).toBe(m.length);
    }
  });
});
