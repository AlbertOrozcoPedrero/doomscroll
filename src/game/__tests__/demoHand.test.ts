import { randomHand } from '../demoHand';
import { BASE } from '../balance';
import { FRIENDS, isLayerFriend } from '../friends';
import { rngFor } from '../rng';

describe('random hand (the menu, to watch it cash out)', () => {
  it('is a real hand: 5 posts at most, its steps make its numbers, each card has a picture', () => {
    for (let i = 0; i < 40; i++) {
      const { hand, pics } = randomHand(rngFor(1, 'demo', String(i)));
      expect(hand.postIds.length).toBe(BASE.hand.size);
      hand.postIds.forEach((id) => expect(pics[id]).toBeTruthy());
      const steps = hand.cards.flat();
      expect(hand.points).toBe(hand.chips + steps.filter((s) => s.to === 'chips').reduce((a, s) => a + s.delta, 0));
      expect(hand.total).toBe(Math.round(hand.points * hand.mult));
      expect(hand.total).toBeGreaterThan(0);
      expect(hand.liked.at(-1)).toBe(true);
    }
  });

  it('its friends are in its bar (up to the slots), and fire on a post in the bar\'s order', () => {
    // (the ones that look at the whole hand come after its last post)
    const pool = FRIENDS.filter(isLayerFriend);
    for (let i = 0; i < 40; i++) {
      const { hand, friends } = randomHand(rngFor(3, 'demo', String(i)), pool);
      expect(friends.length).toBeLessThanOrEqual(BASE.friends.slots);
      for (const steps of hand.cards) {
        const at = steps.flatMap((s) => (s.by.kind === 'friend' ? [friends.indexOf(s.by.hit.id)] : []));
        expect(at.every((x) => x >= 0)).toBe(true);
        // (#relatable: all of them twice)
        const once = at.length && at.length % 2 === 0 && at.slice(0, at.length / 2).join() === at.slice(at.length / 2).join() ? at.slice(0, at.length / 2) : at;
        expect(once).toEqual([...once].sort((a, b) => a - b));
      }
    }
  });

  it('some have a kind, layers and friends', () => {
    const hands = Array.from({ length: 40 }, (_, i) => randomHand(rngFor(2, 'demo', String(i))).hand);
    expect(hands.some((h) => h.cards.flat().some((s) => s.by.kind === 'hand'))).toBe(true);
    expect(hands.some((h) => h.cards.flat().some((s) => s.by.kind === 'layer'))).toBe(true);
    expect(hands.some((h) => h.cards.flat().some((s) => s.by.kind === 'friend'))).toBe(true);
  });
});
