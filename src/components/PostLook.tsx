/**
 * How a post's filter, rarity and hashtag look on its picture (the feed: PostCard, on posts with a picture).
 * Each one keeps to its own place:
 *   filter   changes the picture (FilterLayer, over the art; a small name badge top-left)
 *   rarity   changes the frame (RarityFrame, at the screen's edge: Hyped gold / Trending ice / Viral rainbow,
 *            and Viral's holo foil on the picture: ViralFoil, Skia)
 *   hashtag  in the category row, after the category chip (HashtagSticker)
 * Black & White uses blend modes (React Native 0.77+ / the web).
 */
import { PopIn } from './RevealLayer';
import { Pic } from './Pic';
import { ReactNode, useEffect, useRef } from 'react';
import { Animated, Easing, ImageSourcePropType, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { LinearGradient as LG } from 'expo-linear-gradient';
import Svg, { Defs, RadialGradient, Rect, Stop, LinearGradient } from 'react-native-svg';
import { BadKind, FILTERS } from '../game/deck';
import { TAG_MAP, TYPE_MAP } from '../game/content';
import { DeckCard, FilterId, Rarity, SealId } from '../game/types';
import { FONT } from './AnimeText';
import { Doodles, Glitch, Instant } from './FilterArt';
import { FilterIcon } from './FilterIcon';
import { Icon, IconName, TypeIcon } from './Icons';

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
      const keep = r() < 0.04 + 0.42 * edge * edge;
      const size = 8 + 12 * edge + r() * 4;
      const delay = r() * 3000;
      const period = 1300 + r() * 1900;
      if (keep) out.push([x, y, size, delay, period]);
    }
  return out;
})();

function Badge({ filter, style }: { filter: FilterId; style?: ViewStyle }) {
  return (
    <View style={[styles.badge, { flexDirection: 'row', alignItems: 'center', gap: 4 }, style]}>
      <FilterIcon filter={filter} size={styles.badgeText.fontSize} style={styles.badgeText} />
      <Text style={styles.badgeText}>{FILTERS[filter].name}</Text>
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
  post = '',
  caption,
  foil,
  free,
}: {
  filter?: FilterId;
  art?: ImageSourcePropType;
  width: number;
  height: number;
  badge?: boolean;
  badgeTop?: number;
  /** whose look it is: its card in your feed (its own doodles, its own glitch: the same wherever it shows) */
  post?: string;
  /** what she wrote: on the Instant too */
  caption?: string;
  /** its rarity's foil, for the Instant's photo (it covers the picture's own) */
  foil?: 'viral' | 'trending';
  /** what's free of buttons and words, from the top (the feed; none: all of it) */
  free?: { top: number; bottom: number };
}) {
  if (!filter) return null;
  const self = (mode: ViewStyle['mixBlendMode'], opacity: number) =>
    art !== undefined ? (
      <View style={[StyleSheet.absoluteFill, { mixBlendMode: mode, opacity }]}>
        <Pic source={art} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} />
      </View>
    ) : null;
  const tone = (mode: ViewStyle['mixBlendMode'], color: string, opacity = 1) => <View style={[StyleSheet.absoluteFill, { backgroundColor: color, mixBlendMode: mode, opacity }]} />;
  let body: React.ReactNode = null;
  switch (filter) {
    case 'bw':
      // grey, more contrast (no lines)
      body = (
        <>
          {self('overlay', 0.35)}
          {tone('saturation', '#808080')}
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
    case 'doodles':
      body = <Doodles post={post} width={W} height={H} free={free} />;
      break;
    case 'glitch':
      body = <Glitch post={post} art={art} width={W} height={H} />;
      break;
    case 'instant':
      body = <Instant art={art} caption={caption} foil={foil} width={W} height={H} free={free} />;
      break;
  }
  // (no wrapper View: blend layers mix only with what's in their own stacking context, so they must sit
  // right next to the picture)
  return (
    <>
      <View style={styles.marker} pointerEvents="none" testID={`look-filter-${filter}`} />
      {body}
      {badge && <Badge filter={filter} style={{ left: 20, top: badgeTop }} />}
    </>
  );
}

export const FRAME: Record<Exclude<Rarity, 'common'>, { colors: string[]; badgeBg: string[]; ink: string }> = {
  rare: {
    colors: ['#fff6c4', '#d9a420', '#fff3b0', '#a87410', '#ffe58a', '#c08a14'],
    badgeBg: ['#f0c24a', '#c9900f'],
    ink: '#2a1a00',
  },
  trending: {
    colors: ['#bff4ff', '#4fd1ff', '#e6c4ff', '#4fd1ff', '#c4fff0', '#4fd1ff'],
    badgeBg: ['#7fe0ff', '#3ab8ea'],
    ink: '#00293a',
  },
  viral: {
    colors: [...RAINBOW, RAINBOW[0]],
    badgeBg: [...RAINBOW],
    // (dark: a white icon is lost on the rainbow)
    ink: '#1a1426',
  },
};

/** a rarity's icon (the same as the night's eye shows) */
export const RARITY_ICON: Record<Exclude<Rarity, 'common'>, IconName> = { rare: 'sparkle', trending: 'bolt', viral: 'flame' };

/** A rarity as an icon: a round tag in its frame's colours (Viral: the rainbow) with its icon */
export function RarityIcon({ rarity, size = 26, style, testID }: { rarity: Exclude<Rarity, 'common'>; size?: number; style?: ViewStyle; testID?: string }) {
  const f = FRAME[rarity];
  return (
    <View style={[styles.rarityIcon, { width: size, height: size, borderRadius: size / 2, borderWidth: size >= 22 ? 2 : 1.5 }, style]} pointerEvents="none" testID={testID}>
      <LG colors={f.badgeBg as [string, string, ...string[]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {/* (over the gradient: on the web an absolute fill paints over what isn't positioned) */}
      <View style={{ zIndex: 1 }}>
        <Icon name={RARITY_ICON[rarity]} size={Math.round(size * 0.58)} color={f.ink} strokeWidth={2.8} shadow={false} />
      </View>
    </View>
  );
}

/** One layer's mark (on a post too small for its picture: MiniLayers): its rarity's icon, its filter's glyph, its hashtag's # */
export function LayerMark({ layer, id, size = 20 }: { layer: 'rarity' | 'filter' | 'seal'; id: string; size?: number }) {
  const dot = { width: size, height: size, borderRadius: size / 2 };
  const glyph = Math.round(size * 0.58);
  if (layer === 'rarity') return id in RARITY_ICON ? <RarityIcon rarity={id as Exclude<Rarity, 'common'>} size={size} /> : null;
  if (layer === 'filter')
    return id in FILTERS ? (
      <View style={[styles.layerDot, dot]}>
        <FilterIcon filter={id as FilterId} size={glyph} style={[styles.layerGlyph, { lineHeight: size }]} />
      </View>
    ) : null;
  return id in SEAL_COLOR ? (
    <View style={[styles.layerDot, dot, { backgroundColor: SEAL_COLOR[id as SealId].bg }]}>
      <Icon name="hash" size={glyph} color={SEAL_COLOR[id as SealId].ink} strokeWidth={3} shadow={false} />
    </View>
  ) : null;
}

/**
 * A post too small for its picture (your hand, what's coming): its rarity's frame, and its filter's and hashtag's marks
 * at the bottom. `over`: the marks sit over its bottom edge (what's coming: its icon fills the cell)
 */
export function MiniLayers({ card, width, height, radius, mark, over = 0 }: { card: { rarity?: Rarity; filter?: FilterId; seal?: SealId }; width: number; height: number; radius: number; mark: number; over?: number }) {
  return (
    <View style={[StyleSheet.absoluteFill, { width, height }]} pointerEvents="none">
      <RarityFrame rarity={card.rarity ?? 'common'} width={width} height={height} radius={radius} stroke={3} badge={false} />
      <View style={[styles.miniMarks, { bottom: over ? -over : 5 }]}>
        {card.filter && <View testID={`mini-filter-${card.filter}`}><LayerMark layer="filter" id={card.filter} size={mark} /></View>}
        {card.seal && <View testID={`mini-seal-${card.seal}`}><LayerMark layer="seal" id={card.seal} size={mark} /></View>}
      </View>
    </View>
  );
}

/**
 * A small post's layers as one line of icons, in this order: its category (an empty badge on a Black & White post:
 * it has none), its rarity, its filter, its hashtag. Tap the post for what they do. `popSeal`: the hashtag pops on after
 * that many ms (an object just gave it). `top`: at the top left (the scoring's cards: their numbers are at the
 * bottom). `column`: one under another (the scoring's cards get too narrow for a line). `testID`: the post's (the line is `<testID>-layers`).
 */
type Layer = 'rarity' | 'filter' | 'seal';
export function LayerIcons({ card, size = 22, popSeal, top, column, shake, testID }: { card: Pick<DeckCard, 'type' | 'rarity' | 'filter' | 'seal'> & { bad?: BadKind }; size?: number; popSeal?: number; top?: boolean; column?: boolean; shake?: { layer: Layer; v: Animated.Value }; testID?: string }) {
  const dot = { width: size, height: size, borderRadius: size / 2 };
  // a layer's icon; `shake`: the one scoring now pops and wobbles (0 → 1)
  const fx = (l: Layer, child: ReactNode) =>
    shake?.layer === l ? (
      <Animated.View testID={testID && `${testID}-shake-${l}`} style={{ zIndex: 2, transform: [{ scale: shake.v.interpolate({ inputRange: [0, 0.25, 1], outputRange: [1, 1.6, 1] }) }, { rotate: shake.v.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: ['0deg', '-14deg', '10deg', '-5deg', '0deg'] }) }] }}>
        {child}
      </Animated.View>
    ) : (
      child
    );
  const glyph = Math.round(size * 0.58);
  return (
    <View style={[styles.layers, column && { flexDirection: 'column' }, { left: size * 0.3, [top ? 'top' : 'bottom']: size * 0.3, gap: Math.round(size * 0.18) }]} pointerEvents="none" testID={testID && `${testID}-layers`}>
      <View style={[styles.layerDot, dot]} testID={testID && `${testID}-type`}>
        {card.filter !== 'bw' && <TypeIcon type={card.type} bad={card.bad} size={glyph} strokeWidth={2.6} color={TYPE_MAP[card.type].colors[0][0]} />}
      </View>
      {card.rarity !== 'common' && fx('rarity', <RarityIcon rarity={card.rarity} size={size} testID={testID && `${testID}-edition-${card.rarity}`} />)}
      {card.filter &&
        fx(
          'filter',
          <View style={[styles.layerDot, dot]} testID={testID && `${testID}-filter-${card.filter}`}>
            <FilterIcon filter={card.filter} size={glyph} style={[styles.layerGlyph, { lineHeight: size }]} />
          </View>,
        )}
      {card.seal &&
        fx(
          'seal',
          <PopIn delay={popSeal} style={[styles.layerDot, dot, { backgroundColor: SEAL_COLOR[card.seal].bg }]}>
            <View testID={testID && `${testID}-seal-${card.seal}`}>
              <Icon name="hash" size={glyph} color={SEAL_COLOR[card.seal].ink} strokeWidth={3} shadow={false} />
            </View>
          </PopIn>,
        )}
    </View>
  );
}

/** The rarity frame, over everything on the post's art (inset / radius: the card's); `badge`: its icon at the middle
 *  of the right side (where the night shows it, on the rail), `badgeSize` big */
export function RarityFrame({
  rarity,
  width: W,
  height: H,
  inset = 0,
  radius = 46,
  stroke,
  badge = true,
  badgeSize = 26,
  badgeTestID,
}: {
  rarity: Rarity;
  width: number;
  height: number;
  inset?: number;
  radius?: number;
  /** the frame's width (default: 6, Viral 7) */
  stroke?: number;
  badge?: boolean;
  badgeSize?: number;
  badgeTestID?: string;
}) {
  if (rarity === 'common') return null;
  const f = FRAME[rarity];
  const bw = stroke ?? (rarity === 'viral' ? 7 : 6);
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
      {badge && <RarityIcon rarity={rarity} size={badgeSize} style={{ position: 'absolute', top: H / 2 - badgeSize / 2, right: inset + bw + 3 }} testID={badgeTestID} />}
    </>
  );
}

/** a hashtag's colour (Balatro's seal colours) */
export const SEAL_COLOR: Record<SealId, { bg: string; ink: string }> = {
  relatable: { bg: '#ff4d5e', ink: '#fff' },
  motivation: { bg: '#f2b51a', ink: '#2a1a00' },
  duet: { bg: '#9a4dff', ink: '#fff' },
};
/** its name on screen, the same everywhere (content.ts: #relatable, #motivation, #duet) */
export const hashtag = (s: SealId) => TAG_MAP[s].label;

/** A: the hashtag as a sticker in the caption */
export function HashtagSticker({ seal, height, pop = false }: { seal: SealId; height?: number; pop?: boolean }) {
  const c = SEAL_COLOR[seal];
  return (
    // in a row of chips: straight, as tall as they are (`height`). `pop`: it just went on (an object): it pops in
    <PopIn delay={pop ? 0 : undefined}>
    <View style={[styles.sticker, { backgroundColor: c.bg }, height !== undefined && { height, paddingVertical: 0, borderWidth: 2, borderRadius: 9, justifyContent: 'center', transform: [], alignSelf: 'center' }]} testID={`look-hashtag-${seal}`}>
      <Text style={[styles.stickerText, { color: c.ink }]}>{hashtag(seal)}</Text>
    </View>
    </PopIn>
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
  rarityIcon: { borderColor: '#fff', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  layers: { position: 'absolute', flexDirection: 'row', alignItems: 'center' },
  miniMarks: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 2 },
  layerDot: { backgroundColor: 'rgba(15,11,25,0.85)', alignItems: 'center', justifyContent: 'center' },
  layerGlyph: { color: '#fff', fontWeight: '900', textAlign: 'center' },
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
});
