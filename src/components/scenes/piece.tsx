/**
 * A moving part of a scene (a dog's tail, a cat breathing, steam…): an Animated.View placed over the
 * scene's box `box` (scene coordinates), drawing its SVG children in scene coordinates too, so a part is
 * drawn exactly where it would be in the static scene and can then rotate / scale / move.
 *
 * `pivot` (scene coordinates) is the point it rotates and scales around (default: the box's centre).
 */
import type { ReactNode } from 'react';
import { Animated, StyleSheet } from 'react-native';
import Svg from 'react-native-svg';
import { sceneToScreen } from '../BedroomScene';

type T = Record<string, Animated.AnimatedInterpolation<string | number> | Animated.Value | number | string>;

interface Props {
  W: number;
  H: number;
  box: { x: number; y: number; w: number; h: number };
  pivot?: { x: number; y: number };
  /** transforms applied around the pivot, e.g. [{ rotate: spin }] or [{ scaleY: breathe }] */
  transform?: T[];
  /** moves in scene units (applied before the pivot transforms) */
  shift?: { x?: Animated.AnimatedInterpolation<number>; y?: Animated.AnimatedInterpolation<number> };
  opacity?: Animated.AnimatedInterpolation<number> | Animated.Value | number;
  children: ReactNode;
}

export function Piece({ W, H, box, pivot, transform = [], shift, opacity, children }: Props) {
  const p = sceneToScreen(W, H, box.x, box.y);
  const s = p.s;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const px = ((pivot?.x ?? cx) - cx) * s;
  const py = ((pivot?.y ?? cy) - cy) * s;
  const moves: T[] = [];
  if (shift?.x) moves.push({ translateX: Animated.multiply(shift.x, s) as unknown as Animated.Value });
  if (shift?.y) moves.push({ translateY: Animated.multiply(shift.y, s) as unknown as Animated.Value });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.piece,
        {
          left: p.x,
          top: p.y,
          width: box.w * s,
          height: box.h * s,
          opacity: opacity ?? 1,
          transform: [...moves, { translateX: px }, { translateY: py }, ...transform, { translateX: -px }, { translateY: -py }] as never,
        },
      ]}
    >
      <Svg width={box.w * s} height={box.h * s} viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}>
        {children}
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ piece: { position: 'absolute' } });
