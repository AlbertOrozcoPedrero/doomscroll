/**
 * Every vibration of the game. What an interaction feels like is decided here, once: change a line of FEEL and it changes
 * everywhere. Buttons need nothing (components/Pressable.tsx vibrates by itself); a drag says `lift`, `over` and `drop`.
 * What your finger does also sounds (src/sound.ts); what happens in the game says its own sound.
 */
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { sound, SoundName } from './sound';
import { useFeel } from './state/feel';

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

const SOUND: Partial<Record<HapticKind, SoundName>> = { tap: 'tap', lift: 'lift', over: 'over', drop: 'drop' };

/** `says`: another sound with it, or null for none */
export function haptic(kind: HapticKind, says: SoundName | null = SOUND[kind] ?? null) {
  count++;
  if (says) sound(says);
  if (Platform.OS === 'web' || !useFeel.getState().vibration) return;
  FEEL[kind]().catch(() => {});
}
