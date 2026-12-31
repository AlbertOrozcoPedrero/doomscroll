import { BOSSES } from '../../game/bosses';
import { PLAYABLE } from '../../game/characters';
import { UPGRADES } from '../../game/economy';
import { OBJECT_PACK_KINDS } from '../../game/objectPack';
import { BOSS_ART, PACK_ART, ROOM_ART, VOUCHER_ART } from '../gameArt.generated';
import { roomOf, roomPhoneRest } from '../scenes/RoomScene';

describe('the bedrooms, bosses, vouchers and packs have their pictures (scripts/game-art.ts)', () => {
  it('every character you can play sleeps in their pair\'s room', () => {
    for (const c of PLAYABLE) expect([c.id, ROOM_ART[roomOf(c.id)] !== undefined]).toEqual([c.id, true]);
  });
  it('the phone lies on the screen in every room', () => {
    for (const c of PLAYABLE)
      for (const [W, H] of [[360, 640], [393, 852], [430, 932]]) {
        const at = roomPhoneRest(roomOf(c.id), W, H);
        expect(at.x).toBeGreaterThan(W * 0.5);
        expect(at.x).toBeLessThan(W);
        expect(at.y).toBeLessThan(H * 0.75);
      }
  });
  it('bosses, vouchers and packs', () => {
    // (still to be drawn too: until then they show their emoji)
    const bossesToDraw = ['echochamber', 'standards', 'butterfingers'];
    expect(BOSSES.filter((b) => BOSS_ART[b.id] === undefined && !bossesToDraw.includes(b.id)).map((b) => b.id)).toEqual([]);
    // (these are still to be drawn: docs/subscription-art.md; until then they show their emoji)
    const toDraw = ['saves', 'cards', 'promo', 'wifi', 'wallet', 'adfree', 'analytics', 'block'];
    expect(UPGRADES.filter((u) => VOUCHER_ART[u.id] === undefined && !toDraw.includes(u.id)).map((u) => u.id)).toEqual([]);
    expect(OBJECT_PACK_KINDS.filter((k) => PACK_ART[k] === undefined)).toEqual([]);
  });
});
