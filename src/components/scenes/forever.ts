/**
 * Endless scene animations that behave the same on iOS, Android and web.
 *
 * Why not Animated.loop: on web, a native-driver loop plays once and stops (the bus window froze), and a
 * loop that resumes half-way restarts each round from that half-way value, so a scrolling strip only
 * covers part of its length and visibly jumps. Here every round starts from `reset()` (the values back at
 * their start, which looks identical to the end), and the native driver is only used where it exists.
 * JS only runs once per round, never per frame.
 */
import { Animated, Platform } from 'react-native';

export const NATIVE = Platform.OS !== 'web';

export function forever(anim: Animated.CompositeAnimation, reset?: () => void): { start: () => void; stop: () => void } {
  let stopped = true;
  const go = () => {
    if (stopped) return;
    reset?.();
    anim.start(({ finished }) => finished && go());
  };
  return {
    start: () => {
      stopped = false;
      go();
    },
    stop: () => {
      stopped = true;
      anim.stop();
    },
  };
}
