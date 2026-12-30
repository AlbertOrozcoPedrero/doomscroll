/**
 * How a run ends (game over, or won): the title slams in, the screen shakes, and who you play as drops in from above. Won:
 * confetti too.
 */
import { ReactNode, useEffect, useMemo } from 'react';
import { Animated, Easing, StyleProp, StyleSheet, useWindowDimensions, View, ViewStyle } from 'react-native';
import { haptic } from '../haptics';
import type { SoundName } from '../sound';

const ANIMATE = process.env.NODE_ENV !== 'test';

/** The three, on native values: `title` and `drop` go 0 → 1, `shake` too. `says`: its sound, as the title lands */
export function useVerdict(says: SoundName | null) {
  const [title, drop, shake] = useMemo(() => [0, 0, 0].map((v) => new Animated.Value(ANIMATE ? v : 1)), []);
  useEffect(() => {
    if (!ANIMATE) return;
    const all = Animated.sequence([
      // (the screen wipe is still going off)
      Animated.delay(320),
      Animated.timing(title, { toValue: 1, duration: 240, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      Animated.parallel([
        Animated.timing(shake, { toValue: 1, duration: 480, easing: Easing.linear, useNativeDriver: true }),
        Animated.sequence([Animated.delay(260), Animated.timing(drop, { toValue: 1, duration: 720, easing: Easing.bounce, useNativeDriver: true })]),
      ]),
    ]);
    all.start();
    const t = setTimeout(() => haptic('heavy', says), 560);
    return () => {
      all.stop();
      clearTimeout(t);
    };
  }, [title, drop, shake]); // eslint-disable-line react-hooks/exhaustive-deps
  return { title, drop, shake };
}
type V = ReturnType<typeof useVerdict>;

export const Slam = ({ v, children }: { v: V; children: ReactNode }) => (
  <Animated.View style={{ opacity: v.title.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }), transform: [{ scale: v.title.interpolate({ inputRange: [0, 1], outputRange: [4, 1] }) }, { rotate: v.title.interpolate({ inputRange: [0, 1], outputRange: ['-12deg', '0deg'] }) }] }} testID="verdict-title">
    {children}
  </Animated.View>
);
export const Shaken = ({ v, style, children }: { v: V; style?: StyleProp<ViewStyle>; children: ReactNode }) => (
  <Animated.View
    style={[style, {
      transform: [
        { translateX: v.shake.interpolate({ inputRange: [0, 0.12, 0.3, 0.48, 0.66, 0.84, 1], outputRange: [0, -13, 11, -8, 6, -3, 0] }) },
        { translateY: v.shake.interpolate({ inputRange: [0, 0.12, 0.3, 0.48, 0.66, 0.84, 1], outputRange: [0, 9, -7, 5, -4, 2, 0] }) },
      ],
    }]}
  >
    {children}
  </Animated.View>
);
export function DropIn({ v, children }: { v: V; children: ReactNode }) {
  const { height: H } = useWindowDimensions();
  return <Animated.View style={{ opacity: v.drop.interpolate({ inputRange: [0, 0.02, 1], outputRange: [0, 1, 1] }), transform: [{ translateY: v.drop.interpolate({ inputRange: [0, 1], outputRange: [-H, 0] }) }] }}>{children}</Animated.View>;
}

const COLORS = ['#ff3d7f', '#ffd23f', '#a855f7', '#3ddc84', '#6ab7ff', '#fff'];
/** Confetti falling over the whole screen, twice */
export function Confetti() {
  const { width: W, height: H } = useWindowDimensions();
  const bits = useMemo(
    () => Array.from({ length: 54 }, (_, i) => ({ k: new Animated.Value(0), x: Math.random() * W, drift: (Math.random() - 0.5) * 120, turn: (Math.random() - 0.5) * 1400, w: 7 + Math.random() * 6, h: 9 + Math.random() * 8, ms: 2300 + Math.random() * 1700, wait: 650 + Math.random() * 900, color: COLORS[i % COLORS.length] })),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );
  useEffect(() => {
    if (!ANIMATE) return;
    const falls = bits.map((b) => Animated.sequence([Animated.delay(b.wait), Animated.loop(Animated.timing(b.k, { toValue: 1, duration: b.ms, easing: Easing.linear, useNativeDriver: true }), { iterations: 2 })]));
    falls.forEach((f) => f.start());
    return () => falls.forEach((f) => f.stop());
  }, [bits]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="confetti">
      {bits.map((b, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute', left: b.x, top: -30, width: b.w, height: b.h, borderRadius: 2, backgroundColor: b.color,
            opacity: b.k.interpolate({ inputRange: [0, 0.02, 0.9, 1], outputRange: [0, 1, 1, 0] }),
            transform: [{ translateY: b.k.interpolate({ inputRange: [0, 1], outputRange: [0, H + 40] }) }, { translateX: b.k.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, b.drift, 0] }) }, { rotate: b.k.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${b.turn}deg`] }) }],
          }}
        />
      ))}
    </View>
  );
}
