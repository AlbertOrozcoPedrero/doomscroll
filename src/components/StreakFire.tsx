/**
 * Streak badges beside the post's big icon (Balatro's flaming score, kept light):
 *   left   the Seen streak: a big eye with ×N in its iris, "STREAK" under it
 *   right  the Like streak: a big heart with ×N inside, "STREAK" under it (the streak liking it
 *          makes: dim and unlit until you like it)
 * From 2 in a row a blaze burns behind the icon, non-stop: one flame shape (two layers) flickering in
 * place, taller and hotter with each step (orange → red → pink → violet).
 * Cheap on purpose: two shapes looping scale / rotate on the native driver, nothing re-renders while it
 * burns; with the system's Reduce Motion on the blaze stays still.
 */
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

/** Blaze colours by heat (1 = a 2-streak … 5 = maxed) */
const HEAT = ['#ffb020', '#ff7a1a', '#ff3d2e', '#ff2e8a', '#9b5cff'];
const EYE = 'M1.8 12S5.5 5.2 12 5.2 22.2 12 22.2 12 18.5 18.8 12 18.8 1.8 12 1.8 12z';
const HEART = 'M12 20.5s-7.6-4.6-9.6-9.3C1 7.9 3.1 4.4 6.7 4.4c2.2 0 3.7 1.2 5.3 3.1 1.6-1.9 3.1-3.1 5.3-3.1 3.6 0 5.7 3.5 4.3 6.8-2 4.7-9.6 9.3-9.6 9.3z';
/** a solid flame silhouette (no inner cut-out), base at the bottom */
const FLAME = 'M12 23c-4.6 0-8-3.2-8-7.6 0-3.6 2.1-5.8 3.9-8 .5 1.6 1.4 2.8 2.8 3.4-.3-3.7 1.2-7.2 4.3-9.8.3 3.4 1.7 5.5 3.5 7.5 1.6 1.9 2.9 4 2.9 7 0 4.4-4 7.5-9.4 7.5z';
const ICON = 52;
const SLOT = 76;

/** The system's Reduce Motion setting (live) */
export function useReduceMotion(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => alive && setOn(!!v)).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v: boolean) => setOn(!!v));
    return () => {
      alive = false;
      sub?.remove?.();
    };
  }, []);
  return on;
}

/** One flame layer flickering in place (stretch up and lean, back and forth) */
function FlameLayer({ size, color, period, phase, scale = 1, still }: { size: number; color: string; period: number; phase: number; scale?: number; still: boolean }) {
  const t = useRef(new Animated.Value(phase)).current;
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: period, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(t, { toValue: 0, duration: period, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [t, period, still]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          alignItems: 'center',
          justifyContent: 'flex-end',
          transform: [
            // stretch from the base: shift down by half the growth so the bottom stays put
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, (-size * scale * 0.12) / 2] }) },
            { scaleX: t.interpolate({ inputRange: [0, 1], outputRange: [scale, scale * 1.05] }) },
            { scaleY: t.interpolate({ inputRange: [0, 1], outputRange: [scale, scale * 1.12] }) },
            { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['-3deg', '3deg'] }) },
          ],
        },
      ]}
    >
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d={FLAME} fill={color} />
      </Svg>
    </Animated.View>
  );
}

/** The blaze behind an icon: heat 1..5 (taller, hotter); an outer layer and a hotter inner one */
function Blaze({ heat, still }: { heat: number; still: boolean }) {
  const size = 50 + heat * 12;
  return (
    <View pointerEvents="none" style={[styles.blaze, { width: size, height: size, marginLeft: -size / 2, bottom: ICON * 0.18 + 14 }]} testID={`streak-blaze-${heat}`}>
      <FlameLayer size={size} color={HEAT[Math.max(0, heat - 2)]} period={450} phase={0} still={still} />
      <FlameLayer size={size} color={HEAT[heat - 1]} period={600} phase={0.6} scale={0.7} still={still} />
    </View>
  );
}

/** The big icon with ×N inside: an eye (count in its white iris) or a heart (count in white) */
function StreakIcon({ kind, count, lit }: { kind: 'seen' | 'like'; count: number; lit: boolean }) {
  const eye = kind === 'seen';
  return (
    <View style={styles.icon}>
      <Svg width={ICON} height={ICON} viewBox="0 0 24 24" style={StyleSheet.absoluteFill}>
        {eye ? (
          <>
            <Path d={EYE} fill="#8ab4ff" stroke="#1a1426" strokeWidth={1.2} strokeLinejoin="round" />
            <Circle cx={12} cy={12} r={5.2} fill="#fff" />
          </>
        ) : (
          <Path d={HEART} fill={lit ? '#ff3b5c' : 'rgba(255,59,92,0.35)'} stroke={lit ? '#1a1426' : '#fff'} strokeWidth={1.2} strokeLinejoin="round" />
        )}
      </Svg>
      <Text style={[styles.num, eye ? styles.numEye : styles.numHeart]}>×{count}</Text>
    </View>
  );
}

/**
 * A streak badge: from 2 in a row. `lit`: burning (a like streak you haven't made yet is dim, no blaze).
 * `maxHeat`: the streak's cap (balance), for how hot it gets.
 */
export function StreakBadge({ kind, count, lit, maxHeat = 5, testID }: { kind: 'seen' | 'like'; count: number; lit: boolean; maxHeat?: number; testID?: string }) {
  const still = useReduceMotion();
  if (count < 2) return null;
  const heat = Math.max(1, Math.min(maxHeat, count - 1, HEAT.length));
  return (
    <View style={[styles.slot, !lit && styles.dim]} testID={testID} accessibilityLabel={`${kind === 'seen' ? 'Seen' : 'Like'} streak ${count}`}>
      {lit && <Blaze heat={heat} still={still} />}
      <StreakIcon kind={kind} count={count} lit={lit} />
      <Text style={[styles.label, { color: lit ? HEAT[heat - 1] : '#fff' }]}>STREAK</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { width: SLOT, alignItems: 'center' },
  dim: { opacity: 0.5 },
  blaze: { position: 'absolute', left: '50%' },
  icon: { width: ICON, height: ICON, alignItems: 'center', justifyContent: 'center' },
  num: { fontWeight: '900', fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
  numEye: { color: '#1a1426', fontSize: 13 },
  numHeart: { color: '#fff', fontSize: 16, marginTop: -3 },
  label: { marginTop: 2, fontSize: 9, fontWeight: '900', letterSpacing: 1.4, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 6, backgroundColor: 'rgba(14,12,24,0.75)', overflow: 'hidden' },
});
