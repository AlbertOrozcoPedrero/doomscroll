/**
 * How a post's filter, rarity and hashtag look on its picture (the feed: PostCard, on posts with a picture;
 * the animation lab's Post page). Each one keeps to its own place:
 *   filter   changes the picture (FilterLayer, over the art; a small name badge top-left)
 *   rarity   changes the frame (RarityFrame, at the screen's edge: Hyped gold / Trending ice / Viral rainbow,
 *            and Viral's holo foil on the picture: ViralFoil, Skia)
 *   hashtag  lives in the caption (HashtagSticker) or as a stamp on the art (HashtagStamp)
 * Black & White uses blend modes (React Native 0.77+ / the web).
 */
import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, ImageSourcePropType, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { LinearGradient as LG } from 'expo-linear-gradient';
import Svg, { Defs, Line, Mask, RadialGradient, Rect, Stop, LinearGradient } from 'react-native-svg';
import { FILTERS, SEALS } from '../game/deck';
import { FilterId, Rarity, SealId } from '../game/types';
import { FONT } from './AnimeText';

const ANIMATE = process.env.NODE_ENV !== 'test';
const RAINBOW = ['#ff4d6d', '#ffb84d', '#ffe94d', '#5ee07a', '#4fd1ff', '#9b6bff', '#ff4dd2'] as const;

/** a looping 0 → 1 value (still in tests) */
function useLoop(ms: number, on = true) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on || !ANIMATE) return;
    const a = Animated.loop(
      Animated.timing(v, {
        toValue: 1,
        duration: ms,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    a.start();
    return () => a.stop();
  }, [v, ms, on]);
  return v;
}

/** a small sparkle that twinkles */
function Twinkle({ x, y, size, delay, period = 1600 }: { x: number; y: number; size: number; delay: number; period?: number }) {
  const v = useLoop(period);
  const phase = (delay % period) / period;
  const o = v.interpolate({ inputRange: [0, 1], outputRange: [phase, phase + 1] }).interpolate({
    inputRange: [0, 0.25, 0.5, 1, 1.25, 1.5, 2],
    outputRange: [0.3, 0.85, 0.3, 0.15, 0.85, 0.3, 0.15],
  });
  return (
    <Animated.Text
      style={[
        styles.twinkle,
        {
          left: x,
          top: y,
          fontSize: size,
          opacity: ANIMATE ? o : 0.9,
          transform: [
            {
              scale: ANIMATE
                ? o.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.6, 1.15],
                  })
                : 1,
            },
          ],
        },
      ]}
    >
      ✦
    </Animated.Text>
  );
}

/**
 * the Sparkle filter's field: [x, y (0..1), size, delay ms, period ms] (a fixed seed: the same on every post).
 * Few and small in the middle, where the face usually is; more and bigger towards the edges.
 */
const SPARKLE_FIELD: [number, number, number, number, number][] = (() => {
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const out: [number, number, number, number, number][] = [];
  // a jittered grid (7 × 10), each cell kept more often the further it is from the middle
  for (let row = 0; row < 10; row++)
    for (let col = 0; col < 7; col++) {
      const x = (col + 0.15 + r() * 0.7) / 7;
      const y = (row + 0.15 + r() * 0.7) / 11.5;
      // 0 in the middle → 1 at the edges
      const edge = Math.min(1, Math.hypot((x - 0.5) / 0.5, (y - 0.42) / 0.45));
      const keep = r() < 0.08 + 0.75 * edge * edge;
      const size = 8 + 12 * edge + r() * 4;
      const delay = r() * 3000;
      const period = 1300 + r() * 1900;
      if (keep) out.push([x, y, size, delay, period]);
    }
  return out;
})();

function Badge({ text, style }: { text: string; style?: ViewStyle }) {
  return (
    <View style={[styles.badge, style]}>
      <Text style={styles.badgeText}>{text}</Text>
    </View>
  );
}

/** The filter, over the art (and under the post's text). `art` is the picture (Sharpen / B&W blend a copy of it). */
export function FilterLayer({
  filter,
  art,
  width: W,
  height: H,
  badge = true,
  badgeTop = 20,
}: {
  filter?: FilterId;
  art?: ImageSourcePropType;
  width: number;
  height: number;
  badge?: boolean;
  badgeTop?: number;
}) {
  if (!filter) return null;
  const self = (mode: ViewStyle['mixBlendMode'], opacity: number) =>
    art !== undefined ? (
      <View style={[StyleSheet.absoluteFill, { mixBlendMode: mode, opacity }]}>
        <Image source={art} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} resizeMode="cover" />
      </View>
    ) : null;
  const tone = (mode: ViewStyle['mixBlendMode'], color: string, opacity = 1) => <View style={[StyleSheet.absoluteFill, { backgroundColor: color, mixBlendMode: mode, opacity }]} />;
  let body: React.ReactNode = null;
  switch (filter) {
    case 'bw':
      // a manga panel: grey, more contrast, speed lines
      body = (
        <>
          {self('overlay', 0.35)}
          {tone('saturation', '#808080')}
          <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Defs>
              <RadialGradient id="bwLinesFade" cx="50%" cy="40%" r="65%">
                <Stop offset="0.45" stopColor="#fff" stopOpacity={0} />
                <Stop offset="1" stopColor="#fff" stopOpacity={1} />
              </RadialGradient>
              <Mask id="bwLinesMask">
                <Rect width={W} height={H} fill="url(#bwLinesFade)" />
              </Mask>
            </Defs>
            {Array.from({ length: 64 }, (_, i) => {
              const a = (i / 64) * Math.PI * 2;
              const r = Math.hypot(W, H);
              return (
                <Line key={i} x1={W / 2} y1={H * 0.4} x2={W / 2 + Math.cos(a) * r} y2={H * 0.4 + Math.sin(a) * r} stroke="#fff" strokeWidth={i % 3 ? 1 : 2.2} opacity={0.35} mask="url(#bwLinesMask)" />
              );
            })}
          </Svg>
        </>
      );
      break;
    case 'goldhour':
      body = (
        <>
          {tone('color', '#d08a2a', 0.28)}
          <View style={[StyleSheet.absoluteFill, { mixBlendMode: 'soft-light' }]}>
            <LG colors={['#ffb84dcc', '#ff7a1a55', '#5a1e00aa']} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
          </View>
          <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Defs>
              <RadialGradient id="sun" cx="85%" cy="8%" r="50%">
                <Stop offset="0" stopColor="#ffd27a" stopOpacity={0.75} />
                <Stop offset="1" stopColor="#ffd27a" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect width={W} height={H} fill="url(#sun)" />
          </Svg>
        </>
      );
      break;
    case 'sparkle':
      // lots of sparkles, each on its own beat (its own speed and start), so they never flash together
      body = (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {SPARKLE_FIELD.map(([x, y, s, d, period], i) => (
            <Twinkle key={i} x={x * W} y={y * H} size={s} delay={d} period={period} />
          ))}
        </View>
      );
      break;
  }
  // (no wrapper View: blend layers mix only with what's in their own stacking context, so they must sit
  // right next to the picture)
  return (
    <>
      <View style={styles.marker} pointerEvents="none" testID={`look-filter-${filter}`} />
      {body}
      {badge && <Badge text={`${FILTERS[filter].glyph} ${FILTERS[filter].name}`} style={{ left: 20, top: badgeTop }} />}
    </>
  );
}

const FRAME: Record<Exclude<Rarity, 'common'>, { colors: string[]; badge: string; badgeBg: string[]; ink: string }> = {
  rare: {
    colors: ['#fff6c4', '#d9a420', '#fff3b0', '#a87410', '#ffe58a', '#c08a14'],
    badge: 'HYPED',
    badgeBg: ['#f0c24a', '#c9900f'],
    ink: '#2a1a00',
  },
  trending: {
    colors: ['#bff4ff', '#4fd1ff', '#e6c4ff', '#4fd1ff', '#c4fff0', '#4fd1ff'],
    badge: 'TRENDING',
    badgeBg: ['#7fe0ff', '#3ab8ea'],
    ink: '#00293a',
  },
  viral: {
    colors: [...RAINBOW, RAINBOW[0]],
    badge: 'VIRAL',
    badgeBg: [...RAINBOW],
    ink: '#fff',
  },
};

/** The rarity frame, over everything on the post's art (inset / radius: the card's) */
export function RarityFrame({
  rarity,
  width: W,
  height: H,
  inset = 0,
  radius = 46,
  badge = true,
  badgeTop = 0,
}: {
  rarity: Rarity;
  width: number;
  height: number;
  inset?: number;
  radius?: number;
  badge?: boolean;
  badgeTop?: number;
}) {
  if (rarity === 'common') return null;
  const f = FRAME[rarity];
  const bw = rarity === 'viral' ? 7 : 6;
  const w = W - inset * 2;
  const h = H - inset * 2;
  // (Viral's holo foil is on the picture itself: ViralFoil)
  return (
    <>
      <View style={styles.marker} pointerEvents="none" testID={`look-rarity-${rarity}`} />
      <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id={`frame-${rarity}`} x1="0" y1="0" x2="1" y2="1">
            {f.colors.map((c, i) => (
              <Stop key={i} offset={i / (f.colors.length - 1)} stopColor={c} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect x={inset + bw / 2} y={inset + bw / 2} width={w - bw} height={h - bw} rx={radius - bw / 2} fill="none" stroke={`url(#frame-${rarity})`} strokeWidth={bw} />
        <Rect x={inset + bw} y={inset + bw} width={w - bw * 2} height={h - bw * 2} rx={radius - bw} fill="none" stroke="#0006" strokeWidth={1} />
      </Svg>
      {badge && (
        <View style={[styles.rarityBadge, { top: inset + 14 + badgeTop, right: inset + 16 }]}>
          <LG colors={f.badgeBg as [string, string, ...string[]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          <Text style={[styles.rarityText, { color: f.ink }]}>{f.badge}</Text>
        </View>
      )}
    </>
  );
}

/** a hashtag's colour (Balatro's seal colours) */
export const SEAL_COLOR: Record<SealId, { bg: string; ink: string }> = {
  relatable: { bg: '#ff4d5e', ink: '#fff' },
  motivation: { bg: '#f2b51a', ink: '#2a1a00' },
  duet: { bg: '#3d7bff', ink: '#fff' },
  chaos: { bg: '#9b5cff', ink: '#fff' },
};
export const hashtag = (s: SealId) => `#${SEALS[s].name.replace(/[^A-Za-z0-9]/g, '')}`;

/** A: the hashtag as a sticker in the caption */
export function HashtagSticker({ seal }: { seal: SealId }) {
  const c = SEAL_COLOR[seal];
  return (
    <View style={[styles.sticker, { backgroundColor: c.bg }]} testID={`look-hashtag-${seal}`}>
      <Text style={[styles.stickerText, { color: c.ink }]}>{hashtag(seal)}</Text>
    </View>
  );
}

/** B: the hashtag as an ink stamp on the art */
export function HashtagStamp({ seal, style }: { seal: SealId; style?: ViewStyle }) {
  const c = SEAL_COLOR[seal].bg;
  const words = SEALS[seal].name.toUpperCase().split(' ');
  return (
    <View style={[styles.stamp, { borderColor: c }, style]} pointerEvents="none" testID={`look-stamp-${seal}`}>
      <View style={[styles.stampInner, { borderColor: c }]}>
        {words.map((w, i) => (
          <Text key={i} style={[styles.stampText, { color: c }]} numberOfLines={1} adjustsFontSizeToFit>
            {i === 0 ? `#${w}` : w}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  marker: { position: 'absolute', width: 0, height: 0 },
  twinkle: {
    position: 'absolute',
    color: '#fff',
    textShadowColor: '#ffe37a',
    textShadowRadius: 8,
    textShadowOffset: { width: 0, height: 0 },
    fontWeight: '900',
  },
  badge: {
    position: 'absolute',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.55)',
  },
  // a fixed line height: every filter's badge is the same height, whatever its glyph
  badgeText: { color: '#fff', fontFamily: FONT.heavy, fontSize: 12, lineHeight: 16, height: 16 },
  rarityBadge: {
    position: 'absolute',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#fff',
    overflow: 'hidden',
    transform: [{ rotate: '4deg' }],
  },
  rarityText: { fontFamily: FONT.black, fontSize: 12, letterSpacing: 0.5 },
  sticker: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 2.5,
    borderColor: '#fff',
    transform: [{ rotate: '-3deg' }],
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  stickerText: { fontFamily: FONT.black, fontSize: 14 },
  stamp: {
    position: 'absolute',
    width: 86,
    height: 86,
    borderRadius: 43,
    borderWidth: 3.5,
    padding: 4,
    transform: [{ rotate: '-14deg' }],
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  stampInner: {
    flex: 1,
    borderRadius: 40,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  stampText: { fontFamily: FONT.black, fontSize: 11, lineHeight: 13 },
});
