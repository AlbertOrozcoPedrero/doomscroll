/**
 * One of an open pack's objects (ObjectPackScreen): tap it (what's inside handles that), or drag it onto the Use area
 * under the row. In your hand it's its picture in the store; let go anywhere else, it flies back.
 */
import { ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, View } from 'react-native';
import { useHeldPic } from './HeldPic';

/** a finger that moved less than this only tapped */
const TAP_SLOP = 6;

export function PackObject({ id, width, height, picSize, enabled, onHold, onDrop, testID, children }: {
  id: string;
  width: number;
  height: number;
  /** how big its picture is on its card */
  picSize: number;
  enabled: boolean;
  /** in your hand, this far down from its place */
  onHold: (dy: number) => void;
  /** let go there (null: the finger was taken away from it) */
  onDrop: (dy: number | null, dx?: number) => void;
  testID?: string;
  children: ReactNode;
}) {
  const cb = useRef({ enabled, onHold, onDrop });
  cb.current = { enabled, onHold, onDrop };
  const [lifted, setLifted] = useState(false);
  const at = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const wasLifted = useRef(false);
  useLayoutEffect(() => {
    if (wasLifted.current && !lifted) Animated.spring(at, { toValue: { x: 0, y: 0 }, speed: 22, bounciness: 6, useNativeDriver: false }).start();
    wasLifted.current = lifted;
  }, [lifted, at]);
  const pan = useRef(
    (() => {
      let holding = false;
      const drop = (dy: number | null, dx = 0) => {
        if (!holding) return;
        holding = false;
        setLifted(false);
        cb.current.onDrop(dy, dx);
      };
      return PanResponder.create({
        // (the card inside gets the touch first, so a tap is its; once it moves, it's a drag, and nothing else gets to steal the finger)
        onStartShouldSetPanResponder: () => cb.current.enabled,
        onMoveShouldSetPanResponderCapture: (_e, g) => cb.current.enabled && Math.hypot(g.dx, g.dy) > TAP_SLOP,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_e, g) => {
          if (!holding) {
            holding = true;
            setLifted(true);
          }
          at.setValue({ x: g.dx, y: g.dy });
          cb.current.onHold(g.dy);
        },
        onPanResponderRelease: (_e, g) => drop(g.dy, g.dx),
        onPanResponderTerminate: () => drop(null),
      });
    })(),
  ).current;
  const held = useHeldPic({ id, lifted, size: picSize, box: { width, height } });
  return (
    <View {...pan.panHandlers} style={[{ width, height, zIndex: held.out ? 2 : 1 }, styles.drag]} testID={testID}>
      <View style={held.out && styles.away}>{children}</View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: at.getTranslateTransform() }]}>
        {held.pic}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  away: { opacity: 0 },
  // (web: a finger on it drags it, not the page)
  drag: Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none' } as object) : {},
});
