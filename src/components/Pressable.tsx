/**
 * React Native's Pressable, with the game's vibration: use this one, never React Native's (haptics.test.ts checks it).
 * A tap or a long press vibrates by itself, unless what it does already vibrated (a like, a pick).
 * `haptic`: another feel, or null for none (not a button: a post's whole picture, a box that only stops touches).
 */
import { Ref } from 'react';
import { GestureResponderEvent, Pressable as RNPressable, PressableProps, View } from 'react-native';
import { haptic as vibrate, hapticCount, HapticKind } from '../haptics';

type Props = PressableProps & { haptic?: HapticKind | null; ref?: Ref<React.ComponentRef<typeof View>> };
type Handler = ((e: GestureResponderEvent) => void) | null | undefined;

export function Pressable({ haptic = 'tap', onPress, onLongPress, ...rest }: Props) {
  const felt = (does: Handler) =>
    does && haptic
      ? (e: GestureResponderEvent) => {
          const before = hapticCount();
          does(e);
          if (hapticCount() === before) vibrate(haptic);
        }
      : does;
  return <RNPressable {...rest} onPress={felt(onPress) ?? undefined} onLongPress={felt(onLongPress) ?? undefined} />;
}
