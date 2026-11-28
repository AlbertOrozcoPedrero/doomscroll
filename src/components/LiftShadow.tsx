/**
 * The shadow of something you're holding: a soft dark shape under it, offset down and to the right, so it
 * looks lifted off the screen and flying (drag ghost, a post or an avatar being moved). Render it first, behind.
 */
import { View } from 'react-native';

export function LiftShadow({ w, h, r, dx = 12, dy = 22 }: { w: number; h: number; r: number; dx?: number; dy?: number }) {
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: dx, top: dy, width: w, height: h, borderRadius: r, backgroundColor: 'rgba(0,0,0,0.5)', boxShadow: '0px 0px 18px 8px rgba(0,0,0,0.45)' }}
      testID="lift-shadow"
    />
  );
}
