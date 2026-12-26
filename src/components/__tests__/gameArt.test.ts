import { BOSSES } from '../../game/bosses';
import { PLAYABLE } from '../../game/characters';
import { UPGRADES } from '../../game/economy';
import { OBJECT_PACK_KINDS } from '../../game/objectPack';
import { BOSS_ART, MORNING_ART, PACK_ART, VOUCHER_ART } from '../gameArt.generated';
import { roomOf, roomPhoneRest } from '../scenes/RoomScene';

describe('the bedrooms, bosses, vouchers and packs have their pictures (scripts/game-art.ts)', () => {
  it('every character you can play sleeps in their pair\'s room', () => {
    for (const c of PLAYABLE) expect([c.id, roomOf(c.id)]).toEqual([c.id, c.who === 'girl' ? c.id : c.pair]);
  });
  it('and wakes up in it', () => {
    expect(PLAYABLE.filter((c) => MORNING_ART[roomOf(c.id)!] === undefined).map((c) => c.id)).toEqual([]);
  });
  it('the phone lies on the screen in every room', () => {
    for (const c of PLAYABLE)
      for (const [W, H] of [[360, 640], [393, 852], [430, 932]]) {
        const at = roomPhoneRest(roomOf(c.id)!, W, H);
        expect(at.x).toBeGreaterThan(W * 0.5);
        expect(at.x).toBeLessThan(W);
        expect(at.y).toBeLessThan(H * 0.75);
      }
  });
  it('bosses, vouchers and packs', () => {
    expect(BOSSES.filter((b) => BOSS_ART[b.id] === undefined).map((b) => b.id)).toEqual([]);
    expect(UPGRADES.filter((u) => VOUCHER_ART[u.id] === undefined).map((u) => u.id)).toEqual([]);
    expect(OBJECT_PACK_KINDS.filter((k) => PACK_ART[k] === undefined)).toEqual([]);
  });
});
