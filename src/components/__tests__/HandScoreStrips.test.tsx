/** The manga strips look: friends over posts; the ones a hand sets off in colour, the rest black and white. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useFriendPulse } from '../../state/friendPulse';
import { HandScoreLayer, holdScoring } from '../HandScoreLayer';
import { firingFriends, friendWidths, stripWidths } from '../HandScoreStrips';
import { CardStep, HandScore } from '../../game/hands';
import * as sounds from '../../sound';

jest.useFakeTimers();

const seen = (v: number): CardStep => ({ to: 'chips', op: 'add', value: v, delta: v, by: { kind: 'seen' } });
const pets4: CardStep = { to: 'chips', op: 'add', value: 4, delta: 4, by: { kind: 'friend', hit: { id: 'pets.seen.4', emoji: '🐶', side: 'seen', delta: 4, add: 4 } } };
const pair: CardStep = { to: 'mult', op: 'add', value: 1, delta: 1, by: { kind: 'hand', id: 'twoPair' } };
const hand: HandScore = {
  id: 'twoPair', types: ['pets'], postIds: ['p1', 'p2'], runSizes: [2], liked: [true, true], scored: [true, true],
  chips: 0, baseMult: 1, cards: [[pair, seen(6), pets4], [seen(7)]],
  points: 17, mult: 2, total: 34, extra: 34, steps: [], at: 2,
};

it('a strip always fills its width: one open, the others share the rest, the off ones stay small', () => {
  const sum = (ws: number[]) => ws.reduce((a, w) => a + w, 0) + 5 * (ws.length - 1);
  expect(sum(stripWidths(372, 5, null, 170))).toBeCloseTo(372);
  const open = stripWidths(372, 5, 1, 170);
  expect(open[1]).toBe(170);
  expect(sum(open)).toBeCloseTo(372);
  const mixed = stripWidths(372, 3, 0, 120, [false, true, false], 28);
  expect(mixed[1]).toBe(28);
  expect(sum(mixed)).toBeCloseTo(372);
  expect(sum(stripWidths(372, 1, 0, 120))).toBeCloseTo(372);
});

it('the friends\' strip keeps the empty places\' space, and no box is wider than its picture', () => {
  const on = (n: number) => Array.from({ length: n }, () => false);
  // one friend alone: as wide as when the bar is full; it still opens as it fires
  expect(friendWidths(372, on(1), null, 119, 158, 6)).toEqual(friendWidths(372, on(6), null, 119, 158, 6).slice(0, 1));
  expect(friendWidths(372, on(1), 0, 119, 158, 6)).toEqual([119]);
  // the off ones: slim in a full bar, wider with empty places, never as wide as the one that fires
  const full = friendWidths(372, [false, true, true, true, true, true], null, 119, 158, 6);
  const some = friendWidths(372, [false, true, true, true], null, 119, 158, 6);
  expect(some[1]).toBeGreaterThan(full[1] * 1.5);
  expect(some[1]).toBeLessThan(some[0]);
  // (one opening doesn't move them)
  expect(friendWidths(372, [false, true, true, true], 0, 119, 158, 6).slice(1)).toEqual(some.slice(1));
  for (let n = 1; n <= 6; n++) {
    for (let lit = 0; lit <= n; lit++) {
      const off = Array.from({ length: n }, (_, i) => i >= lit);
      for (const wide of [null, ...Array.from({ length: lit }, (_, i) => i)]) {
        const ws = friendWidths(372, off, wide, 119, 158, 6);
        expect(ws).toHaveLength(n);
        expect(Math.max(...ws)).toBeLessThanOrEqual(158);
        expect(Math.min(...ws)).toBeGreaterThanOrEqual(28);
        expect(ws.reduce((x, w) => x + w, 0) + 5 * (n - 1)).toBeLessThanOrEqual(372.01);
      }
    }
  }
});

it('plays the hand: the friends that fire in colour, the others off, to the total', async () => {
  expect([...firingFriends(hand)]).toEqual(['pets.seen.4']);
  const onLand = jest.fn();
  const onNext = jest.fn();
  const asked = useFriendPulse.getState().asked;
  await render(<HandScoreLayer friends={['pets.seen.4', 'food.seen.4']} queue={[hand]} to={{ x: 0, y: 0 }} screenW={400} onHaptic={jest.fn()} onLand={onLand} onNext={onNext} />);
  // the bar's avatars measure where they are now (it moves during a night's intro)
  expect(useFriendPulse.getState().asked).toBe(asked + 1);
  await act(async () => void jest.advanceTimersByTime(120));
  expect(screen.getByTestId('hand-score-friend-pets.seen.4-on')).toBeTruthy();
  expect(screen.getByTestId('hand-score-friend-food.seen.4-off')).toBeTruthy();
  const nums: string[] = [];
  let chips = '';
  let mult = '';
  let total = '';
  for (let t = 0; t < 20000 && !onNext.mock.calls.length; t += 40) {
    await act(async () => void jest.advanceTimersByTime(40));
    const read = (id: string) => screen.queryByTestId(id)?.props.children as string | undefined;
    chips = read('hand-score-chips-now') ?? chips;
    mult = read('hand-score-mult') ?? mult;
    total = read('hand-score-total') ?? total;
    const n = screen.queryByTestId('hand-score-num');
    const text = n ? ['+6', '+4', '+7'].find((x) => screen.queryByText(x)) : undefined;
    if (text && nums[nums.length - 1] !== text) nums.push(text);
  }
  expect(nums).toEqual(['+6', '+4', '+7']);
  expect([chips, mult, total]).toEqual(['17', '2', '34']);
  expect(onLand).toHaveBeenCalledTimes(1);
  expect(onNext).toHaveBeenCalledTimes(1);
});

it('speeds up as the combo grows; a finger held is flat and slow, letting go carries on at the speed earned by then', async () => {
  const big: HandScore = { ...hand, id: 'none', cards: [Array.from({ length: 24 }, () => seen(1)), []], points: 24, mult: 1, total: 24, extra: 24 };
  await render(<HandScoreLayer friends={[]} queue={[big]} to={{ x: 0, y: 0 }} screenW={400} onHaptic={jest.fn()} onLand={jest.fn()} onNext={jest.fn()} />);
  // how long from each number landing to the next
  const gaps: number[] = [];
  let landed = 0;
  let since = 0;
  for (let t = 0; t < 40000 && landed < 24; t += 16) {
    await act(async () => void jest.advanceTimersByTime(16));
    since += 16;
    const now = Number(screen.queryByTestId('hand-score-chips-now')?.props.children ?? 0);
    if (now > landed) {
      gaps[now] = since;
      since = 0;
      landed = now;
      if (now === 10) holdScoring(true);
      if (now === 14) holdScoring(false);
    }
  }
  holdScoring(false);
  expect(landed).toBe(24);
  // faster and faster
  expect(gaps[5]).toBeLessThan(gaps[2]);
  expect(gaps[10]).toBeLessThan(gaps[5]);
  // held: slower than the start, and the same for each
  expect(gaps[12]).toBeGreaterThan(gaps[2] * 2.5);
  expect(Math.abs(gaps[14] - gaps[12])).toBeLessThan(60);
  // let go: no reset, faster than when the finger went down
  expect(gaps[16]).toBeLessThan(gaps[10]);
});

it('the hand\'s girl is there from the start, and changes as the count gets to half the target and to all of it', async () => {
  const onLand = jest.fn();
  const viral: CardStep = { to: 'mult', op: 'x', value: 2, delta: 1, by: { kind: 'layer', part: { layer: 'rarity', id: 'viral' } } };
  const h: HandScore = { ...hand, id: 'none', cards: [[seen(6), viral], [seen(7)]], postLayers: [{ rarity: 'viral' }, {}], points: 13, mult: 2, total: 26, extra: 26 };
  await render(<HandScoreLayer queue={[h]} to={{ x: 0, y: 0 }} screenW={400} girlFor={(_, t) => ({ girl: 'freya', mood: t >= 26 ? 'jackpot' : t >= 10 ? 'win' : 'hello' })} onHaptic={jest.fn()} onLand={onLand} onNext={jest.fn()} />);
  const until = async (done: () => boolean) => {
    for (let t = 0; t < 20000 && !done(); t += 40) await act(async () => void jest.advanceTimersByTime(40));
  };
  await until(() => !!screen.queryByTestId('hand-score-speaker'));
  expect(screen.getByTestId('hand-score-chibi-freya-hello')).toBeTruthy();
  // still counting: she cheers already
  await until(() => !!screen.queryByTestId('hand-score-chibi-freya-win'));
  expect(screen.getByTestId('hand-score-chibi-freya-win')).toBeTruthy();
  expect(screen.queryByTestId('hand-score-total')).toBeNull();
  await until(() => !!screen.queryByTestId('hand-score-total'));
  expect(screen.getByTestId('hand-score-mult')).toHaveTextContent(/^2$/);
  expect(screen.getByTestId('hand-score-total')).toHaveTextContent(/^26$/);
  expect(screen.getByTestId('hand-score-chibi-freya-jackpot')).toBeTruthy();
  expect(onLand).not.toHaveBeenCalled();
  await until(() => onLand.mock.calls.length > 0);
  expect(onLand).toHaveBeenCalledTimes(1);
});

it('Skip jumps to the total: it is there at once, then it plays on and lands once', async () => {
  const onLand = jest.fn();
  const onNext = jest.fn();
  const view = await render(<HandScoreLayer queue={[hand]} to={{ x: 0, y: 0 }} screenW={390} onHaptic={() => {}} onLand={onLand} onNext={onNext} />);
  await act(async () => jest.advanceTimersByTime(100));
  await fireEvent.press(screen.getByTestId('hand-score-skip'));
  for (let t = 0; t < 400 && !screen.queryByTestId('hand-score-total'); t += 20) await act(async () => jest.advanceTimersByTime(20));
  expect(screen.getByTestId('hand-score-total')).toHaveTextContent(/^34$/);
  expect(screen.queryByTestId('hand-score-skip')).toBeNull();
  expect(onLand).not.toHaveBeenCalled();
  for (let i = 0; i < 40 && !onNext.mock.calls.length; i++) await act(async () => jest.advanceTimersByTime(250));
  expect(onLand).toHaveBeenCalledWith(hand);
  await view.rerender(<HandScoreLayer queue={[]} to={{ x: 0, y: 0 }} screenW={390} onHaptic={() => {}} onLand={onLand} onNext={onNext} />);
  for (let i = 0; i < 20; i++) await act(async () => jest.advanceTimersByTime(250));
  expect(onLand).toHaveBeenCalledTimes(1);
  expect(onNext).toHaveBeenCalledTimes(1);
});

it('a post that pays clout sends it off as it scores, before the total, skipped or not', async () => {
  for (const skip of [false, true]) {
    const onPay = jest.fn();
    const h: HandScore = { ...hand, clout: 2, pays: [{ card: 1, clout: 2 }] };
    const view = await render(<HandScoreLayer queue={[h]} to={{ x: 0, y: 0 }} screenW={390} onHaptic={() => {}} onLand={() => {}} onNext={() => {}} onPay={onPay} />);
    await act(async () => jest.advanceTimersByTime(100));
    if (skip) await fireEvent.press(screen.getByTestId('hand-score-skip'));
    for (let t = 0; t < 30000 && !screen.queryByTestId('hand-score-total'); t += 40) await act(async () => jest.advanceTimersByTime(40));
    expect(onPay).toHaveBeenCalledTimes(1);
    expect(onPay.mock.calls[0][0]).toBe(2);
    await view.unmount();
  }
});

it('a friend that pays clout is in colour and sends it off once, skipped or not', async () => {
  const h: HandScore = { ...hand, clout: 3, pays: [{ card: 1, clout: 3, friend: 'rule.tripledoublepay.3' }] };
  for (const skip of [false, true]) {
    const onPay = jest.fn();
    const view = await render(<HandScoreLayer friends={['food.seen.4', 'rule.tripledoublepay.3']} queue={[h]} to={{ x: 0, y: 0 }} screenW={390} onHaptic={() => {}} onLand={() => {}} onNext={() => {}} onPay={onPay} />);
    await act(async () => jest.advanceTimersByTime(120));
    expect(screen.getByTestId('hand-score-friend-rule.tripledoublepay.3-on')).toBeTruthy();
    if (skip) await fireEvent.press(screen.getByTestId('hand-score-skip'));
    for (let t = 0; t < 30000 && !screen.queryByTestId('hand-score-total'); t += 40) await act(async () => jest.advanceTimersByTime(40));
    expect(onPay.mock.calls.map((c) => c[0])).toEqual([3]);
    await view.unmount();
  }
});

it('a post that scores an extra time gives its own numbers again, and what makes it says Again!', async () => {
  const again: HandScore = { ...hand, cards: [[pair, seen(6)], [seen(7), { ...seen(7), again: { friend: 'rule.again' } }, { ...seen(7), again: { seal: 'relatable' } }]] };
  expect([...firingFriends(again)]).toEqual(['rule.again']);
  const onNext = jest.fn();
  await render(<HandScoreLayer friends={['rule.again', 'food.seen.4']} queue={[again]} to={{ x: 0, y: 0 }} screenW={400} onHaptic={jest.fn()} onLand={jest.fn()} onNext={onNext} />);
  await act(async () => void jest.advanceTimersByTime(120));
  expect(screen.getByTestId('hand-score-friend-rule.again-on')).toBeTruthy();
  let times = 0;
  let was = false;
  let withNumber = false;
  for (let t = 0; t < 20000 && !onNext.mock.calls.length; t += 20) {
    await act(async () => void jest.advanceTimersByTime(20));
    const now = !!screen.queryByTestId('hand-score-again');
    if (now && !was) times++;
    if (now && screen.queryByText('+7')) withNumber = true;
    was = now;
  }
  expect(times).toBeGreaterThanOrEqual(1);
  expect(withNumber).toBe(true);
  expect(screen.queryByTestId('hand-score-again')).toBeNull();
});

it('two of the same friend: each lights up in its own turn', async () => {
  const again = (friend: string): CardStep => ({ ...seen(7), again: { friend } });
  const twice: HandScore = { ...hand, cards: [[pair, seen(6)], [seen(7), again('rule.again'), again('rule.again~2')]] };
  const fired: string[] = [];
  const fire = useFriendPulse.getState().fire;
  useFriendPulse.setState({ fire: (id) => void fired.push(id) });
  const onNext = jest.fn();
  await render(<HandScoreLayer friends={['rule.again', 'rule.again~2']} queue={[twice]} to={{ x: 0, y: 0 }} screenW={400} onHaptic={jest.fn()} onLand={jest.fn()} onNext={onNext} />);
  await act(async () => void jest.advanceTimersByTime(120));
  expect(screen.getByTestId('hand-score-friend-rule.again-on')).toBeTruthy();
  expect(screen.getByTestId('hand-score-friend-rule.again~2-on')).toBeTruthy();
  for (let t = 0; t < 20000 && !onNext.mock.calls.length; t += 40) await act(async () => void jest.advanceTimersByTime(40));
  useFriendPulse.setState({ fire });
  expect(fired).toEqual(['rule.again', 'rule.again~2']);
});

it('sounds: its opening, each number by what it gives, the boss, the total; skipped: only the total', async () => {
  const said = jest.spyOn(sounds, 'sound').mockImplementation(() => {});
  const lands = jest.spyOn(sounds, 'scoreSound').mockImplementation(() => {});
  const boss: CardStep = { to: 'mult', op: 'x', value: 0.5, delta: -1, by: { kind: 'boss' } } as unknown as CardStep;
  const play = async (skip: boolean) => {
    said.mockClear();
    lands.mockClear();
    const onNext = jest.fn();
    const view = await render(<HandScoreLayer friends={['pets.seen.4']} queue={[{ ...hand, boss }]} to={{ x: 0, y: 0 }} screenW={400} onHaptic={jest.fn()} onLand={jest.fn()} onNext={onNext} />);
    if (skip) await fireEvent.press(screen.getByTestId('hand-score-skip'));
    for (let t = 0; t < 40000 && !onNext.mock.calls.length; t += 40) await act(async () => void jest.advanceTimersByTime(40));
    await view.unmount();
    return [said.mock.calls.map(([x]) => x).filter((x) => x !== 'tap'), lands.mock.calls.map(([k, n]) => `${k} ${n}`)];
  };
  expect(await play(false)).toEqual([['open', 'stamp', 'bossRush', 'total', 'landed'], ['rush 0', 'dopamine 1', 'dopamine 2', 'dopamine 3']]);
  expect(await play(true)).toEqual([['total', 'landed'], []]);
  said.mockRestore();
  lands.mockRestore();
});
