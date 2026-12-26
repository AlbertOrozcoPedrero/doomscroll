/** Main menu: the animated card wall sits behind the menu, and stays still with Reduce Motion on. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { makeSave } from '../../../test/fixtures';
import { drawStickers, TAP_MOODS } from '../../components/MenuStickers';
import { CHARACTER_MAP, Feed } from '../../game/characters';
import { MenuScreen } from '../MenuScreen';
import { CollectionScreen } from '../CollectionScreen';
import { BASE } from '../../game/balance';
import { MenuWall, TILT_DEG, wallCardAt } from '../../components/MenuWall';
import WALL from '../../../assets/menu/wall.json';

const menu = () => <MenuScreen save={makeSave({ day: 2, history: ['played'] })} canContinue onContinue={() => {}} onNewRun={() => {}} onAbandon={() => {}} />;
// let the Reduce Motion lookup (a promise) settle
const flush = () => act(async () => {});

afterEach(() => jest.restoreAllMocks());

describe('menu stickers', () => {
  // which chibi of a sticker shows
  const shows = (id: string) => ['hello', 'bust', ...TAP_MOODS].filter((m) => !!screen.queryAllByTestId(`chibi-${id}-${m}`, { includeHiddenElements: false }).length && StyleSheet.flatten(screen.getByTestId(`chibi-${id}-${m}`).parent!.props.style).opacity === 1);
  const touch = (at: { x: number; y: number }, from = at) => {
    const t = { touchActive: true, startPageX: from.x, startPageY: from.y, startTimeStamp: 1, currentPageX: at.x, currentPageY: at.y, currentTimeStamp: 2, previousPageX: from.x, previousPageY: from.y, previousTimeStamp: 1 };
    return { nativeEvent: { touches: [] }, touchHistory: { touchBank: [t], numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: 2 }, persist: () => {} };
  };

  it('four at random of who is in your feed: girls, boys, or two of each', () => {
    const who = (feed: Feed) => drawStickers(feed).map((id) => CHARACTER_MAP[id].who).sort();
    for (let i = 0; i < 20; i++) {
      expect(new Set(drawStickers('both')).size).toBe(4);
      expect(who('girls')).toEqual(['girl', 'girl', 'girl', 'girl']);
      expect(who('boys')).toEqual(['boy', 'boy', 'boy', 'boy']);
      expect(who('both')).toEqual(['boy', 'boy', 'girl', 'girl']);
    }
    // everyone gets a turn
    expect(new Set(Array.from({ length: 300 }, () => drawStickers('girls')).flat()).size).toBe(16);
  });

  it('dragged onto another: she cries and takes its place, and is herself again once let go; tapped: a random other sticker', async () => {
    await render(menu());
    await flush();
    const [one, two, three] = screen.getAllByTestId(/^menu-sticker-/).map((el) => (el.props.testID as string).replace('menu-sticker-', ''));
    const sticker = (id: string) => screen.getByTestId(`menu-sticker-${id}`);
    const x = (id: string) => StyleSheet.flatten(sticker(id).props.style).transform.find((t: object) => 'translateX' in t).translateX as number;
    const wait = () => act(async () => { await new Promise((r) => setTimeout(r, 1500)); });
    const [first, second, third] = [one, two, three].map(x);
    expect(shows(one)).toEqual(['hello']);
    await fireEvent(sticker(one), 'responderGrant', touch({ x: 50, y: 50 }));
    await fireEvent(sticker(one), 'responderMove', touch({ x: 50 + second - first, y: 80 }, { x: 50, y: 50 }));
    expect(shows(one)).toEqual(['bust']);
    expect(x(two)).toBeGreaterThan(first); // she flies, she isn't there at once
    // she struggles: the phone vibrates tug after tug, until she's let go
    const tugs = () => jest.mocked(Haptics.impactAsync).mock.calls.length;
    const start = tugs();
    await act(async () => { await new Promise((r) => setTimeout(r, 200)); });
    expect(tugs()).toBeGreaterThan(start);
    await fireEvent(sticker(one), 'responderRelease', touch({ x: 50 + second - first, y: 80 }, { x: 50, y: 50 }));
    expect(shows(one)).toEqual(['hello']);
    const end = tugs();
    await wait();
    expect(tugs()).toBe(end);
    expect([x(two), x(one), x(three)].map(Math.round)).toEqual([first, second, third].map(Math.round));

    for (let i = 0; i < 8; i++) {
      const [before] = shows(three);
      await fireEvent(sticker(three), 'responderGrant', touch({ x: 90, y: 90 }));
      await fireEvent(sticker(three), 'responderRelease', touch({ x: 90, y: 90 }));
      const [now] = shows(three);
      expect(TAP_MOODS).toContain(now);
      expect(now).not.toBe(before);
    }
  });
});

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
  it('The minigames screen: pick a game (its frame behind), Play runs it with the same rules', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    await render(menu());
    await fireEvent.press(screen.getByTestId('menu-minigames'));
    await flush();
    expect(screen.getByTestId('minigames-screen')).toBeTruthy();
    expect(screen.getByTestId('preview-skipBeat')).toBeTruthy();
    for (const id of ['bath', 'orderUp', 'boarding']) {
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
  });
});

describe('practice events', () => {
  it('Events → pick one (its place behind) → Play starts the practice night', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const onPracticeEvent = jest.fn();
    await render(<MenuScreen save={makeSave({ day: 2, history: ['played'] })} canContinue onContinue={() => {}} onNewRun={() => {}} onAbandon={() => {}} onPracticeEvent={onPracticeEvent} openEvents="" />);
    await flush();
    // (the Events button is hidden for now: the menu opens on it as when coming back from a practice night)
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

describe('Collection screen', () => {
  it('opens from the menu, filters by group, switches tabs and folds sections', async () => {
    const onBack = jest.fn();
    await render(<CollectionScreen b={BASE} onBack={onBack} />);
    const count = () => Number(String(screen.getByTestId('col-shown').children.join('')).split(' ')[0]);
    expect(count()).toBeGreaterThan(0);
    expect(screen.getByTestId('col-entry-viral.seen.40')).toBeTruthy(); // opens on the friends
    await fireEvent.press(screen.getByTestId('col-tab-objects'));
    expect(screen.getByTestId('col-entry-make.viral')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('col-tab-bosses'));
    const all = count();
    await fireEvent.press(screen.getByTestId('col-group-minor'));
    expect(count()).toBeLessThan(all);
    await fireEvent.press(screen.getByTestId('col-clear'));
    expect(count()).toBe(all);
    expect(screen.getByTestId('col-entry-shadowban')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('col-section-major'));
    expect(screen.queryByTestId('col-entry-shadowban')).toBeNull();
    await fireEvent.press(screen.getByTestId('collection-back'));
    expect(onBack).toHaveBeenCalled();
  });
});
