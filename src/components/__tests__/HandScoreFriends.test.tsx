/** A hand scoring with friends: each card's number starts without them, then each friend fires (left to right) and it goes up. */
import { act, render, screen } from '@testing-library/react-native';
import { handDuration, HandScoreLayer } from '../HandScoreLayer';
import { HandScore } from '../../game/hands';
import { useFriendPulse } from '../../state/friendPulse';

jest.useFakeTimers();

const hand: HandScore = {
  id: 'double', types: ['pets'], postIds: ['p1', 'p2'], runSizes: [2],
  // card 1: Seen 10 = 6 of its own + 4 from @pets.seen.4; card 2: Seen 7, no friend
  postSeen: [10, 7], postLike: [0, 0], postPoints: [10, 7],
  postFriends: [[{ id: 'pets.seen.4', emoji: '🐶', side: 'seen', delta: 4, add: 4 }], []],
  liked: [false, false], likeBonus: [0, 0], base: 10, points: 27, mult: 1, total: 27, extra: 27, steps: [], at: 2,
};

/** steps time in small ticks (the timeline chains timers) until `done` */
async function until(done: () => boolean, max = 6000) {
  for (let t = 0; t < max && !done(); t += 40) await act(async () => void jest.advanceTimersByTime(40));
}

it('the card shows its own +6 first; @pets.seen.4 fires (its avatar pulses) and the card reads +10; then it scores', async () => {
  const fired = () => useFriendPulse.getState().count['pets.seen.4'] ?? 0;
  const before = fired();
  await render(<HandScoreLayer queue={[hand]} to={{ x: 0, y: 0 }} screenW={400} look="burst" onHaptic={jest.fn()} onLand={jest.fn()} onNext={jest.fn()} />);
  // the cards are in and the line is up, before any card scores
  await until(() => !!screen.queryByTestId('hand-score-chip-0-seen'));
  expect(screen.getByTestId('hand-score-chip-0-seen')).toHaveTextContent(/^\+6$/);
  expect(screen.getByTestId('hand-score-chip-1-seen')).toHaveTextContent('+7');
  expect(fired()).toBe(before);
  // the moment card 1's turn comes, its friend fires
  await until(() => fired() > before);
  expect(fired()).toBe(before + 1);
  expect(screen.getByTestId('hand-score-chip-0-seen')).toHaveTextContent(/^\+10/);
  expect(screen.getByTestId('hand-score-friend-0')).toHaveTextContent('+4');
});

it('friends make the moment a bit longer (one beat each)', () => {
  expect(handDuration(hand)).toBeGreaterThan(handDuration({ ...hand, postFriends: [[], []] }));
});
