/** The scoring moment runs fast; a finger held anywhere slows it down to its own pace, for as long as it's down. */
import { renderHook } from '@testing-library/react-native';
import { FAST, holdScoring, useScoringSpeed, useSlowHold } from '../HandScoreLayer';

afterEach(() => holdScoring(false));

describe('the scoring moment\'s speed', () => {
  it(`runs at ${FAST}× its pace; held down, at its pace; let go, fast again`, async () => {
    const { result } = await renderHook(() => useScoringSpeed(0.5));
    expect(result.current.current).toBe(0.5 * FAST);
    holdScoring(true);
    expect(result.current.current).toBe(0.5);
    holdScoring(false);
    expect(result.current.current).toBe(0.5 * FAST);
  });

  it('pressing the moment itself does the same', async () => {
    const { result: speed } = await renderHook(() => useScoringSpeed(1));
    const { result: hold } = await renderHook(() => useSlowHold());
    hold.current.onPressIn();
    expect(speed.current.current).toBe(1);
    hold.current.onPressOut();
    expect(speed.current.current).toBe(FAST);
  });
});
