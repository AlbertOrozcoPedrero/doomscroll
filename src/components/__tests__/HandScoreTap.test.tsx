/** A tap on the scoring moment speeds it up right away to 3× (no gears, no need to hold). */
import { renderHook } from '@testing-library/react-native';
import { speedUpScoring, useFastHold } from '../HandScoreLayer';

describe('a tap on the scoring moment', () => {
  it('jumps straight to 3× its pace and stays there, even after letting go', async () => {
    const speed = { current: 0.5 };
    const { result } = await renderHook(() => useFastHold(speed, 0.5));
    result.current.onPressIn();
    expect(speed.current).toBe(1.5);
    // nothing to let go of: it stays fast
    expect('onPressOut' in result.current).toBe(false);
  });

  it('never slows a moment that already runs faster (a rush)', async () => {
    const speed = { current: 5 };
    const { result } = await renderHook(() => useFastHold(speed, 1));
    result.current.onPressIn();
    expect(speed.current).toBe(5);
  });

  it('a tap anywhere on the screen does the same; once the moment is over, it does nothing', async () => {
    const speed = { current: 1 };
    const { unmount } = await renderHook(() => useFastHold(speed, 1));
    speedUpScoring();
    expect(speed.current).toBe(3);
    await unmount();
    speed.current = 1;
    speedUpScoring();
    expect(speed.current).toBe(1);
  });
});
