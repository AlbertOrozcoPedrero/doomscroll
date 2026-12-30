/**
 * React Native's Pressable, with the game's vibration and sound: use this one, never React Native's (haptics.test.ts checks it).
 * A tap or a long press vibrates by itself, unless what it does already vibrated (a like, a pick).
 * `haptic`: another feel, or null for none (not a button: a post's whole picture, a box that only stops touches).
 * `sound`: another sound than a button's, or null for none. The same way: only if what it does didn't sound already.
 */
import { Ref } from 'react';
import { GestureResponderEvent, Pressable as RNPressable, PressableProps, View } from 'react-native';
import { haptic as vibrate, hapticCount, HapticKind } from '../haptics';
import { sound as play, soundCount, SoundName } from '../sound';

type Props = PressableProps & { haptic?: HapticKind | null; sound?: SoundName | null; ref?: Ref<React.ComponentRef<typeof View>> };
type Handler = ((e: GestureResponderEvent) => void) | null | undefined;

export function Pressable({ haptic = 'tap', sound = haptic && 'tap', onPress, onLongPress, ...rest }: Props) {
  const felt = (does: Handler) =>
    does && (haptic || sound)
      ? (e: GestureResponderEvent) => {
          const before = hapticCount();
          const heard = soundCount();
          does(e);
          if (haptic && hapticCount() === before) vibrate(haptic, null);
          if (sound && soundCount() === heard) play(sound);
        }
      : does;
  return <RNPressable {...rest} onPress={felt(onPress) ?? undefined} onLongPress={felt(onLongPress) ?? undefined} />;
}
