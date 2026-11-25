/**
 * Streak badges beside the post's big icon (Balatro's flaming score, kept light):
 *   left   the Seen streak: an eye and how many of this category in a row
 *   right  the Like streak: a heart and the streak liking it makes (dim until you like it)
 * From 2 in a row a fire burns behind the badge, bigger and hotter with each step of the streak.
 * Cheap on purpose: a few flame shapes looping transform / opacity on the native driver, nothing
 * re-renders while it burns; no fire when the system's Reduce Motion is on.
 */
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Icon, IconName } from './Icons';

/** Fire colours by heat (1 = a 2-streak … 5 = maxed): orange → red → pink → violet, like Balatro's fire turning blue */
const HEAT = ['#ffb020', '#ff7a1a', '#ff4d2e', '#ff2e8a', '#9b5cff'];

function useReduceMotion(): boolean {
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

/** One flame tongue: rises, shrinks and fades, again and again (offset by `delay`) */
function Tongue({ size, color, delay, x, rise }: { size: number; color: string; delay: number; x: number; rise: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: 700, delay, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [t, delay]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: x - size / 2,
        bottom: 0,
        opacity: t.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.95, 0] }),
        transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -rise] }) }, { scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, 0.45] }) }],
      }}
    >
      {/* the dark outline keeps it readable on orange / red posts */}
      <Icon name="flame" size={size} color={color} fill={color} />
    </Animated.View>
  );
}

/** The fire behind a badge: heat 1..5 (more tongues, taller, hotter) */
function Fire({ heat, width }: { heat: number; width: number }) {
  const n = 2 + heat; // 3..7 tongues
  const size = 18 + heat * 5;
  const rise = 16 + heat * 9;
  const colors = HEAT.slice(0, heat);
  return (
    <View pointerEvents="none" style={[styles.fire, { width, height: rise + size }]} testID={`streak-fire-${heat}`}>
      {Array.from({ length: n }, (_, k) => (
        <Tongue key={k} size={size * (k % 2 ? 0.8 : 1)} color={colors[k % colors.length]} delay={(k * 700) / n} x={width / 2 + ((k / (n - 1 || 1)) - 0.5) * width * 0.7} rise={rise} />
      ))}
    </View>
  );
}

/**
 * A streak badge: icon + count; on fire from 2 in a row (`lit`). Not lit (a like streak you haven't
 * made yet): dim, no fire. `max` = the streak's cap (balance), for the heat.
 */
export function StreakBadge({ icon, count, color, lit, maxHeat = 5, testID }: { icon: IconName; count: number; color: string; lit: boolean; maxHeat?: number; testID?: string }) {
  const still = useReduceMotion();
  if (count < 2) return null;
  const heat = Math.max(1, Math.min(maxHeat, count - 1, HEAT.length));
  return (
    <View style={[styles.wrap, !lit && styles.dim]} testID={testID} accessibilityLabel={`${icon === 'eye' ? 'Seen' : 'Like'} streak ${count}`}>
      {lit && !still && <Fire heat={heat} width={64} />}
      <View style={[styles.badge, { borderColor: lit ? HEAT[heat - 1] : 'rgba(255,255,255,0.35)' }]}>
        <Icon name={icon} size={18} color={color} fill={icon === 'heart' && lit ? color : undefined} shadow={false} />
        <Text style={styles.count}>{count}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: 64, alignItems: 'center', justifyContent: 'flex-end' },
  dim: { opacity: 0.55 },
  fire: { position: 'absolute', bottom: 18, alignSelf: 'center' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(14,12,24,0.8)', borderWidth: 2, borderRadius: 14, paddingHorizontal: 8, paddingVertical: 4 },
  count: { color: '#fff', fontWeight: '900', fontSize: 16, fontVariant: ['tabular-nums'] },
});
