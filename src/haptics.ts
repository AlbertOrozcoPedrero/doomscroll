/**
 * Every vibration of the game. What an interaction feels like is decided here, once: change a line of FEEL and it changes
 * everywhere. Buttons need nothing (components/Pressable.tsx vibrates by itself); a drag says `lift`, `over` and `drop`.
 */
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const impact = (style: Haptics.ImpactFeedbackStyle) => () => Haptics.impactAsync(style);
const notify = (type: Haptics.NotificationFeedbackType) => () => Haptics.notificationAsync(type);
const { Light, Medium, Heavy } = Haptics.ImpactFeedbackStyle;
const { Success, Warning, Error } = Haptics.NotificationFeedbackType;

const FEEL = {
  // ---- what your finger does ----
  /** a button, a card, anything tapped */
  tap: impact(Light),
  /** something comes up into your hand */
  lift: impact(Medium),
  /** what's in your hand goes over a new place, or a place it can go */
  over: () => Haptics.selectionAsync(),
  /** let go */
  drop: impact(Light),
  // ---- what happens in the game ----
  select: () => Haptics.selectionAsync(),
  light: impact(Light),
  medium: impact(Medium),
  heavy: impact(Heavy),
  success: notify(Success),
  warning: notify(Warning),
  error: notify(Error),
};
export type HapticKind = keyof typeof FEEL;

let count = 0;
/** how many so far (a button whose action already vibrated doesn't add its own) */
export const hapticCount = () => count;

export function haptic(kind: HapticKind) {
  count++;
  if (Platform.OS === 'web') return;
  FEEL[kind]().catch(() => {});
}
