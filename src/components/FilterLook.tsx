/**
 * Filters on screen (Balatro's Enhancements, deck.ts → FILTERS): each filter has its own motif, so it reads at
 * a glance on any category (see the mock in the project doc):
 *   Black & White grey, nothing moving                     Gold Hour  golden, a halo around the icon, a shine sweeping across
 *   Sparkle       twinkling stars
 *   Doodles       marker drawings at the edges             Glitch     coloured bars out of place
 *   Instant      an instant photo's white frame
 * (Posts with a picture use PostLook's FilterLayer instead.) Only Gold Hour and Sparkle move: transform / opacity loops on the native driver; still with Reduce
 * Motion on, and always still on small tiles (`still`).
 */
import { ReactElement, useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { FilterId } from '../game/types';
import { FILTERS } from '../game/deck';
import { Doodles, Glitch, Instant } from './FilterArt';
import { FilterIcon } from './FilterIcon';
import { useReduceMotion } from './useReduceMotion';

/** A filter can replace the post's background colours (Black & White, Gold Hour) */
export function filterColors(filter: FilterId | undefined, colors: [string, string]): [string, string] {
  return (filter && FILTER_LOOK[filter].colors) || colors;
}

/** A looping 0 → 1 driver (native), or a fixed value when still */
function useLoop(still: boolean, duration: number, delay = 0, from = 0): Animated.Value {
  const t = useRef(new Animated.Value(from)).current;
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(Animated.sequence([Animated.delay(delay), Animated.timing(t, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true }), Animated.timing(t, { toValue: 0, duration: 0, useNativeDriver: true })]));
    loop.start();
    return () => loop.stop();
  }, [t, still, duration, delay]);
  return t;
}

/** A 4-point star path centred at (0, 0), radius r */
const starPath = (r: number) => `M0 ${-r}L${r * 0.28} ${-r * 0.28}L${r} 0L${r * 0.28} ${r * 0.28}L0 ${r}L${-r * 0.28} ${r * 0.28}L${-r} 0L${-r * 0.28} ${-r * 0.28}Z`;

function BlackWhite(_: { w: number; h: number }) {
  return null;
}

function GoldShine({ w, h, still }: { w: number; h: number; still: boolean }) {
  // a streak of light sweeping across every ~2.8 s
  const t = useLoop(still, 1300, 1500);
  if (still) return null;
  const sw = w * 0.35;
  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: 'absolute', top: -h * 0.2, height: h * 1.4, width: sw, left: 0, transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-sw * 1.6, w + sw] }) }, { skewX: '-18deg' }] }}
    >
      <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.6)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

/** Gold Hour's halo: drawn behind the post's big icon (bigger than any category icon), centred on it */
export function GoldHalo({ size }: { size: number }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', borderWidth: Math.max(2, size * 0.035), borderColor: 'rgba(255,255,255,0.85)' }}>
      <View style={{ width: size * 0.86, height: size * 0.86, borderRadius: size, backgroundColor: 'rgba(255,246,200,0.55)' }} />
    </View>
  );
}

const SPARKS: [number, number][] = [[0.18, 0.24], [0.74, 0.16], [0.82, 0.58], [0.26, 0.68], [0.58, 0.36], [0.4, 0.12]];
function Spark({ x, y, size, delay, still }: { x: number; y: number; size: number; delay: number; still: boolean }) {
  const t = useLoop(still, 1400, Math.round(delay * 1400));
  const opacity = still ? 0.8 : t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.15, 1, 0.15] });
  const scale = still ? 1 : t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.5, 1.15, 0.5] });
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, opacity, transform: [{ scale }] }}>
      <Svg width={size} height={size} viewBox="-12 -12 24 24">
        <Path d={starPath(11)} fill="#fff" />
      </Svg>
    </Animated.View>
  );
}
function Sparkle({ w, h, still }: { w: number; h: number; still: boolean }) {
  const size = Math.max(6, Math.min(w, h) * 0.075);
  return (
    <>
      {SPARKS.map(([x, y], k) => (
        <Spark key={k} x={x * w} y={y * h} size={size} delay={k / SPARKS.length} still={still} />
      ))}
    </>
  );
}

/** The filter's motif over the post's background (under the icon and the effects). `still`: no animation (tiles) */
export function FilterLook({ filter, width, height, still = false, post = '' }: { filter?: FilterId; width: number; height: number; still?: boolean; /** its card in your feed (its own drawing) */ post?: string }) {
  const reduce = useReduceMotion();
  if (!filter || width <= 0 || height <= 0) return null;
  const s = still || reduce;
  const w = width;
  const h = height;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} testID={`filter-${filter}`}>
      {(() => {
        const Motif = FILTER_LOOK[filter].Motif;
        return <Motif w={w} h={h} still={s} post={post} />;
      })()}
    </View>
  );
}

type MotifProps = { w: number; h: number; still: boolean; post: string };
/**
 * How each filter looks, in one place: its motif over the post, background colours (if it replaces them),
 * and a halo behind the big icon.
 */
export const FILTER_LOOK: Record<FilterId, { Motif: (p: MotifProps) => ReactElement | null; colors?: [string, string]; halo?: boolean }> = {
  bw: { Motif: BlackWhite, colors: ['#d9d9d9', '#5a5a5a'] },
  goldhour: { Motif: GoldShine, colors: ['#ffe08a', '#b8681a'], halo: true },
  sparkle: { Motif: Sparkle },
  doodles: { Motif: ({ w, h, post }) => <Doodles post={post} width={w} height={h} /> },
  glitch: { Motif: ({ w, h, post }) => <Glitch post={post} width={w} height={h} /> },
  instant: { Motif: ({ w, h }) => <Instant width={w} height={h} /> },
};

/** A filter's name chip (Instagram style): its glyph + name on a dark pill */
export function FilterChip({ filter, small }: { filter: FilterId; small?: boolean }) {
  const f = FILTERS[filter];
  return (
    <View style={[chip.wrap, small && chip.small]} testID={`filter-chip-${filter}`}>
      <FilterIcon filter={filter} size={(small ? chip.smallText : chip.text).fontSize} style={[chip.text, small && chip.smallText]} />
      <Text style={[chip.text, small && chip.smallText]}>{f.name}</Text>
    </View>
  );
}
const chip = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(14,12,24,0.8)', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 3, alignSelf: 'center' },
  small: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 },
  // a fixed line height: every filter's chip is the same height, whatever its glyph
  text: { color: '#fff', fontWeight: '800', fontSize: 13, lineHeight: 17, height: 17 },
  smallText: { fontSize: 11, lineHeight: 14, height: 14 },
});
