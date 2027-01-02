/** Your bar (shop and night): friends then objects in one line; tap for what it does, drag to sort, drag down to sell. */
import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { barBig, barFit, dragTarget, isZoneDrop, LoadoutBar, MAX_FRIENDS, moved } from '../LoadoutBar';
import { RARITY } from '../../theme';
import { useFriendPulse } from '../../state/friendPulse';
import { dragBy as drag, hold, letGo } from '../../../test/gestures';

jest.useFakeTimers();
/** a tooltip opens once its item is measured */
const measured = () => act(async () => void jest.advanceTimersByTime(100));

it('friends, then objects, in one line: then each group\'s dashed empty slots', async () => {
  await render(<LoadoutBar friends={['viral.like.12', 'pets.seen.4', 'gone.seen.1']} objects={['make.viral', 'make.gone']} />);
  expect(MAX_FRIENDS).toBe(6);
  expect(screen.getByTestId('item-pic-viral.like.12')).toBeTruthy();
  expect(screen.getByLabelText('@walkies.wes')).toBeTruthy();
  expect(screen.queryByTestId('friend-gone.seen.1')).toBeNull();
  expect(screen.getAllByTestId(/^friend-slot-\d$/)).toHaveLength(4);
  expect(screen.getByTestId('item-pic-make.viral')).toBeTruthy();
  expect(screen.getAllByTestId(/^object-slot-\d$/)).toHaveLength(1);
});

it('tap one: its name and what it does, with its rarity; tap again to close, never by itself', async () => {
  await render(<LoadoutBar friends={['pets.seen.4', 'viral.like.12']} objects={['make.viral']} />);
  await fireEvent(screen.getByTestId('friend-pets.seen.4'), 'accessibilityTap');
  await measured();
  expect(screen.getByTestId('friend-info-pets.seen.4')).toHaveTextContent(/@walkies\.wes/);
  expect(screen.getByTestId('friend-info-pets.seen.4')).toHaveTextContent(/\+4/);
  // its rarity: in the tooltip and as its border
  expect(screen.getByTestId('friend-info-pets.seen.4')).toHaveTextContent(/Common/);
  expect(screen.getByTestId('friend-info-pets.seen.4')).not.toHaveTextContent(/Unfollow/);
  // another one: its tooltip instead (an object too)
  await fireEvent(screen.getByTestId('object-0'), 'accessibilityTap');
  await measured();
  expect(screen.queryByTestId('friend-info-pets.seen.4')).toBeNull();
  expect(screen.getByTestId('object-info-make.viral')).toHaveTextContent(/Viral/);
  // in the shop, no Use
  expect(screen.queryByTestId('use-object-0')).toBeNull();
  await fireEvent(screen.getByTestId('object-0'), 'accessibilityTap');
  await measured();
  expect(screen.queryByTestId('object-info-make.viral')).toBeNull();
  await fireEvent(screen.getByTestId('friend-viral.like.12'), 'accessibilityTap');
  await measured();
  await act(async () => void jest.advanceTimersByTime(60000));
  expect(screen.getByTestId('friend-info-viral.like.12')).toBeTruthy();
});

it('more places sit closer: every one keeps its size, and they still fit', () => {
  for (const W of [320, 360, 390, 430]) {
    const usual = barFit(W, 8);
    for (const n of [7, 9, 10, 11]) {
      const at = barFit(W, n);
      expect(at.size).toBe(usual.size);
      expect(n * (at.size + at.gap) + 1).toBeLessThanOrEqual(W - 32 + 0.001);
      if (n > 8) expect(at.gap).toBeLessThan(usual.gap);
    }
  }
});

it('a friend\'s border is its rarity\'s colour', async () => {
  await render(<LoadoutBar friends={['pets.seen.4', 'clout5.like.2', 'used.like.x0.2', 'rule.encore']} />);
  const border = (id: string) => StyleSheet.flatten(screen.getByTestId(`friend-${id}`).children.map((c) => (typeof c === 'string' ? {} : c.props.style))).borderColor;
  expect(['pets.seen.4', 'clout5.like.2', 'used.like.x0.2', 'rule.encore'].map(border)).toEqual([RARITY.common.color, RARITY.uncommon.color, RARITY.rare.color, RARITY.legend.color]);
});

it('at night an object\'s tooltip has Use (it hands its index back), or why it can\'t be used', async () => {
  const onUse = jest.fn();
  await render(<LoadoutBar objects={['make.duet', 'make.viral']} objectWhy={(id) => (id === 'make.duet' ? 'Not on this post' : null)} onUseObject={onUse} />);
  await fireEvent(screen.getByTestId('object-1'), 'accessibilityTap');
  await measured();
  await fireEvent.press(screen.getByTestId('use-object-1'));
  expect(onUse).toHaveBeenCalledWith(1);
  expect(screen.queryByTestId('object-info-make.viral')).toBeNull();
  await fireEvent(screen.getByTestId('object-0'), 'accessibilityTap');
  await measured();
  expect(screen.getByTestId('object-why')).toHaveTextContent('Notonthispost');
  expect(screen.queryByTestId('use-object-0')).toBeNull();
});

it('dragging: one slot per item, clamped to its group; over the zone under the bar is a sell', () => {
  expect(dragTarget(0, 0, 4)).toBe(0);
  expect(dragTarget(0, 30, 4)).toBe(1); // past half a slot
  expect(dragTarget(0, 20, 4)).toBe(0);
  expect(dragTarget(1, 200, 4)).toBe(3);
  expect(dragTarget(2, -500, 4)).toBe(0);
  expect(moved(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
  expect(isZoneDrop(60)).toBe(true);
  expect(isZoneDrop(10)).toBe(false);
  expect(isZoneDrop(300)).toBe(false); // past the zone
});

it('drag one sideways: the new order; drag it down: sold (only where selling is allowed)', async () => {
  const onMoveFriend = jest.fn();
  const onMoveObject = jest.fn();
  const onSellObject = jest.fn();
  await render(<LoadoutBar friends={['pets.seen.4', 'viral.like.12']} objects={['make.viral', 'make.duet']} onMoveFriend={onMoveFriend} onMoveObject={onMoveObject} onSellObject={onSellObject} />);
  await drag(screen.getByTestId('friend-pets.seen.4'), 60, 0);
  expect(onMoveFriend).toHaveBeenCalledWith(0, 1);
  await drag(screen.getByTestId('object-1'), -60, 0);
  expect(onMoveObject).toHaveBeenCalledWith(1, 0);
  await drag(screen.getByTestId('object-0'), 0, 80);
  expect(onSellObject).toHaveBeenCalledWith(0);
  // friends can't be sold here: dragging one down does nothing
  onMoveFriend.mockClear();
  await drag(screen.getByTestId('friend-pets.seen.4'), 0, 80);
  expect(onMoveFriend).not.toHaveBeenCalled();
});

it('an object where it can be used: Sell on the left half, Use on the right; one that can\'t be used stays', async () => {
  const onSell = jest.fn();
  const onUse = jest.fn();
  await render(<LoadoutBar friends={['pets.seen.4']} objects={['make.viral', 'make.duet']} onSellObject={onSell} onUseObject={onUse} objectWhy={(id) => (id === 'make.duet' ? 'Not on this post' : null)} />);
  await drag(screen.getByTestId('object-0'), 0, 80);
  expect(onUse).toHaveBeenCalledWith(0);
  await drag(screen.getByTestId('object-1'), 0, 80);
  expect(onUse).toHaveBeenCalledTimes(1);
  expect(onSell).not.toHaveBeenCalled();
  await drag(screen.getByTestId('object-0'), -200, 80);
  expect(onSell).toHaveBeenCalledWith(0);
});

it('let go on a zone that does nothing, or gone from the bar while held: nothing stays under the finger', async () => {
  const at = (id: string) => {
    const t = StyleSheet.flatten(screen.getByTestId(id).props.style).transform as Record<string, number>[];
    return [t[0].translateX, t[1].translateY].map(Math.round);
  };
  const bar = (objects: string[]) => <LoadoutBar objects={objects} onSellObject={() => {}} onUseObject={() => {}} objectWhy={() => 'Not on this post'} />;
  await render(bar(['make.viral', 'make.duet']));
  await drag(screen.getByTestId('object-0'), 0, 80);
  await act(async () => void jest.advanceTimersByTime(3000));
  expect(at('object-0')).toEqual([0, 0]);
  await hold(screen.getByTestId('object-0'), 30, 10);
  expect(screen.queryByTestId('held-pic')).toBeNull(); // in the bar: as big as it is there
  await letGo(screen.getByTestId('object-0'), 30, 10);
  await hold(screen.getByTestId('object-0'), 0, 80);
  expect(at('object-0')).toEqual([0, 80]);
  expect(screen.getByTestId('held-pic')).toBeTruthy(); // as big as in the store
  expect(screen.getByTestId('sell-zone')).toBeTruthy();
  await screen.rerender(bar(['make.duet']));
  await act(async () => void jest.advanceTimersByTime(3000));
  expect(at('object-0')).toEqual([0, 0]);
  expect(screen.queryByTestId('sell-zone')).toBeNull();
  expect(screen.queryByTestId('held-pic')).toBeNull();
});

it('a friend firing bumps its pulse (the avatar bounces and glows)', async () => {
  await render(<LoadoutBar friends={['pets.seen.4']} />);
  const before = useFriendPulse.getState().count['pets.seen.4'] ?? 0;
  await act(async () => useFriendPulse.getState().fire('pets.seen.4'));
  expect(useFriendPulse.getState().count['pets.seen.4']).toBe(before + 1);
  expect(screen.getByTestId('friend-glow-0')).toBeTruthy();
});

it('enlarged: as big as fits, friends on one line and objects on the next, only the ones you have', async () => {
  const usual = barFit(393, 8).size;
  expect(barBig(393, 0, 0, 8)).toBeNull();
  for (const [f, o] of [[1, 0], [3, 2], [6, 2], [8, 3]]) {
    const b = barBig(393, f, o, 8)!;
    expect(b.size).toBeGreaterThan(usual - 1);
    expect(Math.max(f, o) * (b.size + b.gap)).toBeLessThanOrEqual(393 - 36);
    expect(b.extra).toBe(b.height - usual);
  }
  await render(<LoadoutBar big friends={['pets.seen.4', 'viral.like.12']} objects={['make.viral']} />);
  expect(screen.getByTestId('friend-pets.seen.4')).toBeTruthy();
  expect(screen.getByTestId('object-0')).toBeTruthy();
  expect(screen.queryAllByTestId(/^(friend|object)-slot-/)).toHaveLength(0);
});

it('a friend you can ask for something: a red badge with how many times more, and Ask, or why not now. Never greyed out', async () => {
  const onAsk = jest.fn();
  const bar = (left: number, why: string | null) => <LoadoutBar friends={['pets.seen.4', 'ask.swap.3']} asksLeft={(id) => (id === 'ask.swap.3' ? left : 0)} askWhy={() => why} onAsk={onAsk} />;
  const { rerender } = await render(bar(3, null));
  expect(screen.getByTestId('asks-ask.swap.3')).toHaveTextContent('3');
  expect(screen.queryByTestId('asks-pets.seen.4')).toBeNull();
  await fireEvent(screen.getByTestId('friend-ask.swap.3'), 'accessibilityTap');
  await measured();
  await fireEvent.press(screen.getByTestId('ask-friend-1'));
  expect(onAsk).toHaveBeenCalledWith(1);
  expect(screen.queryByTestId('friend-info-ask.swap.3')).toBeNull();
  // (none left: no badge, and it says why)
  await rerender(bar(0, 'You can ask me again on the next target'));
  expect(screen.queryByTestId('asks-ask.swap.3')).toBeNull();
  await fireEvent(screen.getByTestId('friend-ask.swap.3'), 'accessibilityTap');
  await measured();
  expect(screen.getByTestId('ask-why')).toHaveTextContent(/Youcanaskmeagain/);
  expect(screen.queryByTestId('ask-friend-1')).toBeNull();
  // one that does no favours has no Ask; nor has anyone in the shop
  await fireEvent(screen.getByTestId('friend-pets.seen.4'), 'accessibilityTap');
  await measured();
  expect(screen.queryByTestId('ask-friend-0')).toBeNull();
  await rerender(<LoadoutBar friends={['ask.swap.3']} />);
  expect(screen.queryByTestId('asks-ask.swap.3')).toBeNull();
});
