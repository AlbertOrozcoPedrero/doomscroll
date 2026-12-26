/**
 * The shadow of something off the screen (held, or flying): a soft dark shape under it, offset down and to the right.
 * Render it first, behind. Everything that flies has one: what you drag, and what FxLayer moves.
 */
import { Animated } from 'react-native';
import { FRIEND_MAP } from '../game/friends';

/** how much of it shows: 0 on the screen, 1 up in the air (animated: it comes and goes as the thing lifts and lands) */
type Up = number | Animated.Value | Animated.AnimatedInterpolation<number>;

export function LiftShadow({ w, h, r, x = 0, y = 0, dx = 12, dy = 22, blur = 18, up = 1 }: { w: number; h: number; r: number; x?: number; y?: number; dx?: number; dy?: number; blur?: number; up?: Up }) {
  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: 'absolute', left: x + dx, top: y + dy, width: w, height: h, borderRadius: r, opacity: up, backgroundColor: 'rgba(0,0,0,0.5)', boxShadow: `0px 0px ${blur}px ${Math.round(blur * 0.44)}px rgba(0,0,0,0.45)` }}
      testID="lift-shadow"
    />
  );
}

/** Under a picture as in the store (ItemPic's StorePic, in a box of `size`): a friend's is round */
export function StoreShadow({ id, size, up }: { id: string; size: number; up?: Up }) {
  return FRIEND_MAP[id] ? <LiftShadow w={size} h={size} r={size / 2} up={up} /> : <LiftShadow w={size} h={size - 16} y={8} r={12} up={up} />;
}
