/** Main menu: the animated card wall sits behind the menu, and stays still with Reduce Motion on. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Animated } from 'react-native';
import { makeSave } from '../../../test/fixtures';
import { MenuScreen } from '../MenuScreen';
import { NumbersScreen } from '../NumbersScreen';
import { CollectionScreen } from '../CollectionScreen';
import { BASE } from '../../game/balance';
import { MenuWall, TILT_DEG, wallCardAt } from '../../components/MenuWall';
import WALL from '../../../assets/menu/wall.json';

const menu = () => <MenuScreen save={makeSave({ day: 2, history: ['played'] })} canContinue onContinue={() => {}} onNewRun={() => {}} onAbandon={() => {}} />;
// let the Reduce Motion lookup (a promise) settle
const flush = () => act(async () => {});

afterEach(() => jest.restoreAllMocks());

describe('main menu wall', () => {
  it('renders the wall behind the menu, and the menu still works', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    await render(menu());
    await flush();
    expect(screen.getByTestId('menu-wall').props.pointerEvents).toBe('none'); // not interactive on the menu
    expect(screen.getByTestId('menu-scrim').props.pointerEvents).toBe('none');
    // first child: everything else is drawn on top of it
    expect(screen.getByTestId('menu-continue')).toBeTruthy();
    expect(screen.getByTestId('menu-new-run')).toBeTruthy();
  });

  it('starts the scroll animation when Reduce Motion is off', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    const timing = jest.spyOn(Animated, 'timing');
    await render(menu());
    await flush();
    expect(timing).toHaveBeenCalled();
  });

  it('with Reduce Motion on, no animation starts (the wall is shown still)', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const timing = jest.spyOn(Animated, 'timing');
    const loop = jest.spyOn(Animated, 'loop');
    await render(menu());
    await flush();
    expect(screen.getByTestId('menu-wall')).toBeTruthy();
    expect(timing).not.toHaveBeenCalled();
    expect(loop).not.toHaveBeenCalled();
  });

  it('maps a screen point back to the card under it (tilt + scroll), for every post card', () => {
    const W = 393, H = 852, tileW = W, tileH = Math.round((W * WALL.height) / WALL.width), k = WALL.width / tileW;
    const side = Math.ceil(Math.hypot(W, H)) + tileW, a = (TILT_DEG * Math.PI) / 180;
    for (const progress of [0, 0.37]) {
      for (const card of WALL.cards.filter((c) => c.kind === 'post' && c.y > 0 && c.y + c.h < WALL.height)) {
        // card centre in the layer (tile column 1, the tile whose top is at 0), then forward: scroll, rotate
        const lx = tileW * 2 + (card.x + card.w / 2) / k, ly = (card.y + card.h / 2) / k - progress * tileH;
        const ux = lx - side / 2, uy = ly - side / 2;
        const x = W / 2 + Math.cos(a) * ux - Math.sin(a) * uy, y = H / 2 + Math.sin(a) * ux + Math.cos(a) * uy;
        const hit = wallCardAt(x, y, W, H, progress);
        expect(hit).not.toBeNull();
        expect(Math.abs(hit!.left - lx)).toBeLessThan(1);
      }
    }
    // a friend card doesn't react
    const friend = WALL.cards.find((c) => c.kind === 'friend' && c.y > 0)!;
    const lx = tileW * 2 + (friend.x + friend.w / 2) / k, ly = (friend.y + friend.h / 2) / k;
    const ux = lx - side / 2, uy = ly - side / 2;
    expect(wallCardAt(W / 2 + Math.cos(a) * ux - Math.sin(a) * uy, H / 2 + Math.sin(a) * ux + Math.cos(a) * uy, W, H, 0)).toBeNull();
  });

  it('interactive wall (kept for the ads minigame idea): tapping a post pops a heart on it', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true); // still wall: position is known
    await render(<MenuWall interactive />);
    await flush();
    const { width: W, height: H } = require('react-native').Dimensions.get('window');
    let pt: [number, number] | null = null;
    for (let y = 40; y < H && !pt; y += 23) for (let x = 20; x < W && !pt; x += 23) if (wallCardAt(x, y, W, H, 0)) pt = [x, y];
    expect(pt).not.toBeNull();
    expect(screen.queryAllByTestId('wall-heart')).toHaveLength(0);
    await fireEvent.press(screen.getByTestId('menu-wall'), { nativeEvent: { pageX: pt![0], pageY: pt![1] } });
    expect(screen.getAllByTestId('wall-heart').length).toBeGreaterThan(0);
  });
});

describe('practice minigames', () => {
  it('Play a minigame → a New-run-like screen: pick a game (its frame behind), Play runs it with the same rules', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    await render(menu());
    await flush();
    await fireEvent.press(screen.getByTestId('menu-minigames'));
    expect(screen.getByTestId('minigames-screen')).toBeTruthy();
    expect(screen.getByTestId('preview-likeRush')).toBeTruthy();
    for (const id of ['feedNinja', 'frogHop']) {
      await fireEvent.press(screen.getByTestId(`minigame-${id}`));
      await act(async () => {
        await new Promise((r) => setTimeout(r, 450)); // fade to black, swap, fade in
      });
      expect(screen.getByTestId(`preview-${id}`)).toBeTruthy();
    }
    await fireEvent.press(screen.getByTestId('play-minigame'));
    expect(screen.getByTestId('minigame')).toBeTruthy();
    expect(screen.getByText(/nothing at stake/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('game-cancel'));
    expect(screen.queryByTestId('minigame')).toBeNull();
    await fireEvent.press(screen.getByTestId('minigames-back'));
    expect(screen.queryByTestId('minigames-screen')).toBeNull();
  });
});

describe('practice events', () => {
  it('Events → pick one (its place behind) → Play starts the practice night', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const onPracticeEvent = jest.fn();
    await render(<MenuScreen save={makeSave({ day: 2, history: ['played'] })} canContinue onContinue={() => {}} onNewRun={() => {}} onAbandon={() => {}} onPracticeEvent={onPracticeEvent} />);
    await flush();
    await fireEvent.press(screen.getByTestId('menu-events'));
    expect(screen.getByTestId('events-screen')).toBeTruthy();
    expect(screen.getByTestId('scene-bathroom')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('event-bathroom.legs'));
    await fireEvent.press(screen.getByTestId('play-event'));
    expect(onPracticeEvent).toHaveBeenCalledWith('bathroom.legs');
  });
});

describe('back from a practice night', () => {
  it('opens straight on the Events screen, on that event', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    await render(<MenuScreen save={makeSave()} canContinue={false} onContinue={() => {}} onNewRun={() => {}} onAbandon={() => {}} openEvents="bathroom.legs" />);
    await flush();
    expect(screen.getByTestId('events-screen')).toBeTruthy();
    expect(screen.getByTestId('play-event')).toHaveTextContent(/Numb legs/);
  });
});

describe('The numbers', () => {
  it('lists the categories, odds and targets from the balance', async () => {
    const onBack = jest.fn();
    await render(<NumbersScreen b={BASE} label="Normal · Bed" onBack={onBack} />);
    expect(screen.getByText('The numbers')).toBeTruthy();
    expect(screen.getByText('Categories')).toBeTruthy();
    expect(screen.getAllByText('Items').length).toBeGreaterThan(0);
    expect(screen.getByText('Location events')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('numbers-back'));
    expect(onBack).toHaveBeenCalled();
  });
});

describe('Collection screen', () => {
  it('opens from the menu, filters by group and category, and folds sections', async () => {
    const onBack = jest.fn();
    await render(<CollectionScreen b={BASE} onBack={onBack} />);
    const count = () => Number(String(screen.getByTestId('col-shown').children.join('')).split(' ')[0]);
    const all = count();
    expect(all).toBeGreaterThan(10);
    await fireEvent.press(screen.getByTestId('col-group-charges'));
    expect(count()).toBeLessThan(all);
    await fireEvent.press(screen.getByTestId('col-clear'));
    expect(count()).toBe(all);
    await fireEvent.press(screen.getByTestId('col-type-pets'));
    expect(screen.getByTestId('col-entry-pets-see')).toBeTruthy();
    expect(screen.queryByTestId('col-entry-food-see')).toBeNull();
    await fireEvent.press(screen.getByTestId('col-tab-items'));
    expect(screen.getByTestId('col-entry-glowup')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('col-section-post'));
    expect(screen.queryByTestId('col-entry-glowup')).toBeNull();
    await fireEvent.press(screen.getByTestId('collection-back'));
    expect(onBack).toHaveBeenCalled();
  });
});
