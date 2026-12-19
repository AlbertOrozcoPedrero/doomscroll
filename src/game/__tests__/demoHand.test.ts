import { randomHand } from '../demoHand';
import { BASE } from '../balance';
import { rngFor } from '../rng';

describe('random hand (the menu, to watch its scoring)', () => {
  it('is a real hand: its parts are in its numbers, its friends fit its cards, each card has a picture', () => {
    for (let i = 0; i < 40; i++) {
      const { hand, pics } = randomHand(rngFor(1, 'demo', String(i)));
      expect(hand.postIds.length).toBeGreaterThanOrEqual(2);
      hand.postIds.forEach((id, k) => {
        expect(pics[id]).toBeTruthy();
        const parts = (hand.postParts?.[k] ?? []).reduce((a, p) => a + p.seen, 0);
        const friends = hand.postFriends[k].reduce((a, f) => a + f.delta, 0);
        expect(parts + friends).toBeLessThanOrEqual(hand.postSeen[k]);
      });
      expect(hand.total).toBeGreaterThan(0);
    }
  });

  it('its friends are in its bar (up to the slots), and fire in the bar\'s order', () => {
    for (let i = 0; i < 40; i++) {
      const { hand, friends } = randomHand(rngFor(3, 'demo', String(i)));
      expect(friends.length).toBeLessThanOrEqual(BASE.friends.slots);
      for (const hits of hand.postFriends) {
        const at = hits.map((h) => friends.indexOf(h.id));
        expect(at.every((x) => x >= 0)).toBe(true);
        expect(at).toEqual([...at].sort((a, b) => a - b));
      }
    }
  });

  it('some hands have layers and friends', () => {
    const hands = Array.from({ length: 40 }, (_, i) => randomHand(rngFor(2, 'demo', String(i))).hand);
    expect(hands.some((h) => h.postParts?.some((p) => p.length))).toBe(true);
    expect(hands.some((h) => h.postFriends.some((f) => f.length))).toBe(true);
  });
});
