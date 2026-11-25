/**
 * Filters on screen (Balatro's Enhancements, deck.ts → FILTERS): each filter has its own motif, so it reads at
 * a glance on any category (see the mock in the project doc):
 *   Sharpen       camera focus brackets in the corners      Saturate   pop-art dots
 *   Crossover     stripes in the 4 suit colours (+ a 4-colour star instead of the category icon, in PostCard)
 *   Flash         rays, and a soft glow that pops now and then (not a full white flash)
 *   Spotlight     a dark stage with a beam from above
 *   Black & White grey with still scanlines               Gold Hour  golden, a halo around the icon, a shine sweeping across
 *   Sparkle       twinkling stars
 * Only Flash, Gold Hour and Sparkle move: transform / opacity loops on the native driver; still with Reduce
 * Motion on, and always still on small tiles (`still`).
 */
import { ReactElement, useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, G, LinearGradient as SvgLinear, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';
import { FilterId } from '../game/types';
import { FILTERS } from '../game/deck';
import { useReduceMotion } from './StreakFire';

/** The suits' colours (Crossover's stripes and star): Pets, Fitness, Food, Travel */
const SUIT_COLORS = ['#ffa24d', '#5ee07a', '#ff6b8a', '#5aa9ff'];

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

function Sharpen({ w, h }: { w: number; h: number }) {
  const m = Math.min(w, h);
  const inset = m * 0.07;
  const len = m * 0.13;
  const sw = Math.max(1.5, m * 0.013);
  const d = `M${inset} ${inset + len}V${inset}H${inset + len}M${w - inset - len} ${inset}H${w - inset}V${inset + len}M${w - inset} ${h - inset - len}V${h - inset}H${w - inset - len}M${inset + len} ${h - inset}H${inset}V${h - inset - len}`;
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
      <Path d={d} stroke="#fff" strokeWidth={sw} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

function Saturate({ w, h }: { w: number; h: number }) {
  const step = Math.max(4, Math.min(w, h) * 0.055);
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
      <Defs>
        <Pattern id="dots" width={step} height={step} patternUnits="userSpaceOnUse">
          <Circle cx={step / 2} cy={step / 2} r={step * 0.22} fill="rgba(255,255,255,0.5)" />
        </Pattern>
      </Defs>
      <Rect width={w} height={h} fill="url(#dots)" />
    </Svg>
  );
}

function Crossover({ w, h }: { w: number; h: number }) {
  const band = Math.max(5, Math.min(w, h) * 0.13);
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
      <Defs>
        <Pattern id="stripes" width={band * 4} height={band * 4} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          {SUIT_COLORS.map((c, k) => (
            <Rect key={c} x={k * band} y={0} width={band} height={band * 4} fill={c} />
          ))}
        </Pattern>
      </Defs>
      <Rect width={w} height={h} fill="url(#stripes)" />
      {/* paler, so the star reads */}
      <Rect width={w} height={h} fill="rgba(255,255,255,0.35)" />
    </Svg>
  );
}

function Flash({ w, h, still }: { w: number; h: number; still: boolean }) {
  const cx = w / 2;
  const cy = h * 0.45;
  const R = Math.hypot(w, h);
  const rays = 14;
  const wedges = Array.from({ length: rays }, (_, k) => {
    const a = (k / rays) * Math.PI * 2;
    const da = (Math.PI / rays) * 0.35;
    return `M${cx} ${cy}L${cx + R * Math.cos(a - da)} ${cy + R * Math.sin(a - da)}L${cx + R * Math.cos(a + da)} ${cy + R * Math.sin(a + da)}Z`;
  }).join('');
  // the pop: a soft glow from the centre, at most ~60%, every ~2.5 s
  const t = useLoop(still, 2500);
  const opacity = t.interpolate({ inputRange: [0, 0.78, 0.83, 1], outputRange: [0, 0, 0.6, 0] });
  return (
    <>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Path d={wedges} fill="rgba(255,255,255,0.33)" />
      </Svg>
      {!still && (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity }]}>
          <Svg width={w} height={h}>
            <Defs>
              <RadialGradient id="pop" cx={cx} cy={cy} r={Math.max(w, h) * 0.6} gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#fff" stopOpacity={0.9} />
                <Stop offset="0.45" stopColor="#fff" stopOpacity={0.3} />
                <Stop offset="1" stopColor="#fff" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect width={w} height={h} fill="url(#pop)" />
          </Svg>
        </Animated.View>
      )}
    </>
  );
}

function Spotlight({ w, h }: { w: number; h: number }) {
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id="stage" cx={w / 2} cy={h * 0.47} rx={w * 0.55} ry={h * 0.42} gradientUnits="userSpaceOnUse">
          <Stop offset="0.5" stopColor="#000" stopOpacity={0} />
          <Stop offset="1" stopColor="#000" stopOpacity={0.78} />
        </RadialGradient>
        <SvgLinear id="beam" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#ffffdc" stopOpacity={0.42} />
          <Stop offset="1" stopColor="#ffffdc" stopOpacity={0.04} />
        </SvgLinear>
      </Defs>
      <Rect width={w} height={h} fill="url(#stage)" />
      <Path d={`M${w * 0.44} 0H${w * 0.56}L${w * 0.86} ${h * 0.72}H${w * 0.14}Z`} fill="url(#beam)" />
    </Svg>
  );
}

function BlackWhite({ w, h }: { w: number; h: number }) {
  const step = Math.max(3, Math.min(w, h) * 0.025);
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
      <Defs>
        <Pattern id="scan" width={w} height={step} patternUnits="userSpaceOnUse">
          <Rect width={w} height={step * 0.4} fill="rgba(0,0,0,0.28)" />
        </Pattern>
      </Defs>
      <Rect width={w} height={h} fill="url(#scan)" />
    </Svg>
  );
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
export function FilterLook({ filter, width, height, still = false }: { filter?: FilterId; width: number; height: number; still?: boolean }) {
  const reduce = useReduceMotion();
  if (!filter || width <= 0 || height <= 0) return null;
  const s = still || reduce;
  const w = width;
  const h = height;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} testID={`filter-${filter}`}>
      {(() => {
        const Motif = FILTER_LOOK[filter].Motif;
        return <Motif w={w} h={h} still={s} />;
      })()}
    </View>
  );
}

type MotifProps = { w: number; h: number; still: boolean };
/**
 * How each filter looks, in one place: its motif over the post, background colours (if it replaces them),
 * a halo behind the big icon, and whether the icon becomes the 4-suit star (it counts as every category).
 */
export const FILTER_LOOK: Record<FilterId, { Motif: (p: MotifProps) => ReactElement | null; colors?: [string, string]; halo?: boolean; star?: boolean }> = {
  sharpen: { Motif: Sharpen },
  saturate: { Motif: Saturate },
  crossover: { Motif: Crossover, star: true },
  flash: { Motif: Flash },
  spotlight: { Motif: Spotlight },
  bw: { Motif: BlackWhite, colors: ['#d9d9d9', '#5a5a5a'] },
  goldhour: { Motif: GoldShine, colors: ['#ffe08a', '#b8681a'], halo: true },
  sparkle: { Motif: Sparkle },
};

/** Crossover's icon: a 4-point star, one point per suit colour, instead of the category icon */
export function CrossoverStar({ size }: { size: number }) {
  const c = 50;
  const R = 46;
  const r = 13;
  const P = (a: number, d: number) => `${c + d * Math.sin((a * Math.PI) / 180)} ${c - d * Math.cos((a * Math.PI) / 180)}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" testID="crossover-star">
      <G>
        {[0, 90, 180, 270].map((a, k) => (
          <Path key={a} d={`M${c} ${c}L${P(a - 45, r)}L${P(a, R)}L${P(a + 45, r)}Z`} fill={SUIT_COLORS[k]} stroke="#fff" strokeWidth={3} strokeLinejoin="round" />
        ))}
        <Circle cx={c} cy={c} r={7} fill="#fff" />
      </G>
    </Svg>
  );
}

/** A filter's name chip (Instagram style): its glyph + name on a dark pill */
export function FilterChip({ filter, small }: { filter: FilterId; small?: boolean }) {
  const f = FILTERS[filter];
  return (
    <View style={[chip.wrap, small && chip.small]} testID={`filter-chip-${filter}`}>
      <Text style={[chip.text, small && chip.smallText]}>
        {f.glyph} {f.name}
      </Text>
    </View>
  );
}
const chip = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(14,12,24,0.8)', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 3, alignSelf: 'center' },
  small: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 },
  text: { color: '#fff', fontWeight: '800', fontSize: 13 },
  smallText: { fontSize: 11 },
});
