/** A pot cashing out card by card: its dopamine flies into the line, then its streaks, layers and friends push the dopamine or the Rush. */
import { act, render, screen } from '@testing-library/react-native';
import { handDuration, HandScoreLayer } from '../HandScoreLayer';
import { CardStep, HandScore } from '../../game/hands';
import { useFriendPulse } from '../../state/friendPulse';

jest.useFakeTimers();

const seen = (v: number): CardStep => ({ to: 'chips', op: 'add', value: v, delta: v, by: { kind: 'seen' } });
const pets4: CardStep = { to: 'chips', op: 'add', value: 4, delta: 4, by: { kind: 'friend', hit: { id: 'pets.seen.4', emoji: '🐶', side: 'seen', delta: 4, add: 4 } } };
// card 1: 6 chips, then @pets.seen.4 +4 chips; card 2: 7 chips
const hand: HandScore = {
  by: 'like', types: ['pets'], postIds: ['p1', 'p2'], runSizes: [2], liked: [false, true],
  chips: 10, baseMult: 1, cards: [[seen(6), pets4], [seen(7)]],
  points: 27, mult: 1, total: 27, extra: 27, steps: [], at: 2,
};

/** the element reads `re` (now) */
function reads(id: string, re: RegExp) {
  try {
    expect(screen.getByTestId(id)).toHaveTextContent(re);
    return true;
  } catch {
    return false;
  }
}

/** steps time in small ticks (the timeline chains timers) until `done` */
async function until(done: () => boolean, max = 6000) {
  for (let t = 0; t < max && !done(); t += 40) await act(async () => void jest.advanceTimersByTime(40));
}

it('the line starts at the hand\'s chips; card 1\'s chips go in (+6), then @pets.seen.4 fires (its avatar pulses) and adds its +4', async () => {
  const fired = () => useFriendPulse.getState().count['pets.seen.4'] ?? 0;
  const before = fired();
  await render(<HandScoreLayer queue={[hand]} to={{ x: 0, y: 0 }} screenW={400} onHaptic={jest.fn()} onLand={jest.fn()} onNext={jest.fn()} />);
  await until(() => !!screen.queryByTestId('hand-score-chips-now'));
  expect(screen.getByTestId('hand-score-chips-now')).toHaveTextContent(/^10$/);
  expect(screen.getByTestId('hand-score-chip-0-seen')).toHaveTextContent(/^\+6$/);
  expect(screen.getByTestId('hand-score-chip-1-seen')).toHaveTextContent('+7');
  expect(fired()).toBe(before);
  await until(() => fired() > before);
  expect(fired()).toBe(before + 1);
  // the callout over the card: who (the friend's face and handle) and what
  expect(screen.getByTestId('hand-score-friend-0')).toHaveTextContent('🐶@pets.seen.4+4 dopamine');
  // the friends that fire, over the dim: this one lit
  expect(screen.getByTestId('hand-score-friends')).toBeTruthy();
  expect(screen.getByTestId('hand-score-friend-on')).toHaveTextContent('🐶');
  expect(screen.getByTestId('hand-score-chips-now')).toHaveTextContent(/^20$/);
  await until(() => reads('hand-score-chips-now', /^27$/));
  expect(screen.getByTestId('hand-score-total')).toHaveTextContent(/^27$/);
});

it('friends make the moment a bit longer (one beat each)', () => {
  expect(handDuration(hand)).toBeGreaterThan(handDuration({ ...hand, cards: [[seen(6)], [seen(7)]] }));
});

it('a layer has its own step: Viral\'s ×2 goes into the Rush, it shows inside the card', async () => {
  const viral: CardStep = { to: 'mult', op: 'x', value: 2, delta: 1, by: { kind: 'layer', part: { layer: 'rarity', id: 'viral' } } };
  const h: HandScore = { ...hand, cards: [[seen(6), viral], [seen(7)]], points: 23, mult: 2, total: 46, extra: 46 };
  await render(<HandScoreLayer queue={[h]} to={{ x: 0, y: 0 }} screenW={400} onHaptic={jest.fn()} onLand={jest.fn()} onNext={jest.fn()} />);
  await until(() => !!screen.queryByTestId('hand-score-mult'));
  expect(screen.getByTestId('hand-score-mult')).toHaveTextContent(/^1$/);
  // it rises into the spotlight with its dopamine number in its middle, the same as on its card in the row
  await until(() => !!screen.queryByTestId('hand-score-big-chip-0'));
  expect(screen.getByTestId('hand-score-big-chip-0')).toHaveTextContent('+6');
  expect(screen.getByTestId('hand-score-chip-0-seen')).toHaveTextContent('+6');
  // its "×2 Rush" pops out of its burning icon, inside the card (no callout over it) …
  await until(() => !!screen.queryByTestId('hand-score-layer-pop-0'));
  expect(screen.getByTestId('hand-score-layer-pop-0')).toHaveTextContent('×2Rush');
  expect(screen.queryByTestId('hand-score-friend-0')).toBeNull();
  expect(screen.getByTestId('hand-score-mult')).toHaveTextContent(/^1$/);
  // … then the "×2" flies into the Rush, which goes up as it lands
  await until(() => reads('hand-score-flying', /×2/));
  expect(screen.getByTestId('hand-score-mult')).toHaveTextContent(/^1$/);
  await until(() => reads('hand-score-mult', /^2$/));
  // no friend fires: no friends row
  expect(screen.queryByTestId('hand-score-friends')).toBeNull();
  expect(handDuration(h)).toBeGreaterThan(handDuration({ ...hand, cards: [[seen(6)], [seen(7)]] }));
});

it('a streak: its stack comes in first, its "+1 Rush" pops out of the stack (with "Streak ×2"), flies into the Rush, then the stack fans out', async () => {
  const streak: CardStep = { to: 'mult', op: 'add', value: 1, delta: 1, by: { kind: 'streak', length: 2 } };
  const h: HandScore = { ...hand, cards: [[streak, seen(6)], [seen(7)]], points: 23, mult: 2, total: 46, extra: 46 };
  await render(<HandScoreLayer queue={[h]} to={{ x: 0, y: 0 }} screenW={400} onHaptic={jest.fn()} onLand={jest.fn()} onNext={jest.fn()} />);
  // one stack of 2, with its count
  await until(() => !!screen.queryByTestId('hand-score-stack-0'));
  expect(screen.getByTestId('hand-score-stack-0')).toHaveTextContent('2');
  // the card behind is only its category's colour while it's in the stack
  expect(screen.getByTestId('hand-score-back-1')).toBeTruthy();
  expect(screen.queryByTestId('hand-score-back-0')).toBeNull();
  await until(() => !!screen.queryByTestId('hand-score-layer-pop-0'));
  // what made it: the streak, over its number; nothing's up in the spotlight yet
  expect(screen.getByTestId('hand-score-streak-tag-0')).toHaveTextContent('Streak ×2');
  expect(screen.getByTestId('hand-score-layer-pop-0')).toHaveTextContent('Streak ×2+1Rush');
  expect(screen.queryByTestId('hand-score-big')).toBeNull();
  // the Rush goes up before any card's dopamine flies
  await until(() => reads('hand-score-mult', /^2$/));
  expect(screen.getByTestId('hand-score-chip-0-seen')).toHaveTextContent('+6');
  await until(() => reads('hand-score-mult', /^2$/));
});

