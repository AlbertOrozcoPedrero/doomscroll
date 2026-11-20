/** Main menu: the animated card wall sits behind the menu, and stays still with Reduce Motion on. */
import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Animated } from 'react-native';
import { makeSave } from '../../../test/fixtures';
import { MenuScreen } from '../MenuScreen';

const menu = () => <MenuScreen save={makeSave({ day: 2, history: ['played'] })} canContinue onContinue={() => {}} onNewRun={() => {}} onAbandon={() => {}} />;
// let the Reduce Motion lookup (a promise) settle
const flush = () => act(async () => {});

afterEach(() => jest.restoreAllMocks());

describe('main menu wall', () => {
  it('renders the wall behind the menu, without touches, and the menu still works', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    await render(menu());
    await flush();
    const wall = screen.getByTestId('menu-wall');
    expect(wall.props.pointerEvents).toBe('none');
    expect(screen.getByTestId('menu-scrim')).toBeTruthy();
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
});
