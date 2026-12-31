/**
 * What's coming: the post on screen with an arrow pointing at it, and the next ones under it, as small category icons, each with its rarity's frame and its filter's and hashtag's marks (`layers` false, balance.foresee.layers: only its category). Playable ads show a gamepad. How many: foreseeCount (balance.start.foresee and the Reveal upgrade).
 */
import { memo, useMemo, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { INK } from './AnimeText';
import { TYPE_MAP } from '../game/content';
import { Post } from '../game/types';
import { isWild } from '../game/deck';
import { Icon, TypeIcon } from './Icons';
import { MiniLayers } from './PostLook';

function Cell({ p, size, layers }: { p: Post; size: number; layers: boolean }) {
  const layered = layers && !p.playable && !p.bad;
  // (smaller and up a little when it has marks under it)
  const marked = layered && !!(p.filter || p.seal);
  const inner = size * (marked ? 0.5 : 0.62);
  const r = size * 0.28;
  // (a Black & White post is white, as in your hand)
  const bw = layers && isWild(p.filter);
  return (
    <View style={{ width: size, height: size }} testID="upcoming-cell">
      <View style={[styles.cell, { width: size, height: size, borderRadius: r, backgroundColor: p.playable ? '#3b2a6b' : p.bad ? p.colors[1] : bw ? '#f2f2f2' : TYPE_MAP[p.type].colors[0][1] }, marked && { paddingBottom: 6 }]}>
        {p.playable ? <Icon name="gamepad" size={inner} color="#fff" strokeWidth={2.2} shadow={false} /> : <TypeIcon type={p.type} bad={p.bad} size={inner} strokeWidth={2.2} color={bw ? '#1a1030' : undefined} />}
      </View>
      {layered && <MiniLayers card={p} width={size} height={size} radius={r} mark={13} over={6} />}
    </View>
  );
}

/** how tall a column gets before a second one starts (on its left) */
const PER_COLUMN = 9;
const CELL = 28;
/** from one to the next (room for the marks over a cell's bottom edge), and from one column to the next (room for the arrow) */
const STEP = CELL + 8;
const COLUMN = CELL + 20;
const ARROW_W = 9;
const ARROW_H = 14;
/** where the k-th one is, from the top right corner (-1: gone, over the first) */
const placeOf = (k: number) => (k < 0 ? { x: 0, y: -STEP } : { x: -Math.floor(k / PER_COLUMN) * COLUMN, y: (k % PER_COLUMN) * STEP });

/**
 * It stays put while the posts scroll. `at`: which post is on top, moved on by the screen the moment you decide to go to the
 * next one (a like, a swipe let go): everything goes up one, the one before fades out and a new one comes in at the bottom.
 * One put back from your saves (`coming`) does the same backwards: everything goes down one and it comes in on top.
 * The arrow points at the post the feed is on (`scroll`, `-index * height` at rest): it follows your finger to the next one.
 * `posts`: the next ones, and one more: the one that comes in. `index`: the current one's place in this column, counted as `at`
 * is; `back`: how far behind the feed's own count that is (each one put back goes one back here, not in the feed).
 */
export const UpcomingStrip = memo(function UpcomingStrip({ current, index, back, coming, posts, scroll, height, at, layers = true }: { current: Post; index: number; back: Animated.Value; coming?: Post; posts: Post[]; scroll: Animated.Value; height: number; at: Animated.Value; layers?: boolean }) {
  // (the one before, while it may still be on its way out)
  const was = useRef<{ at: number; now: Post; gone: Post | null }>({ at: index, now: current, gone: null });
  if (was.current.at !== index) was.current = { at: index, now: current, gone: was.current.at === index - 1 ? was.current.now : null };
  else was.current.now = current;
  // (made once: a phone moves it by itself, and one swapped for another keeps showing where the old one was)
  const arrowY = useMemo(
    () => Animated.subtract(Animated.subtract(Animated.multiply(scroll, -1 / height), back), at).interpolate({ inputRange: [0, 1], outputRange: [0, STEP], extrapolate: 'clamp' }),
    [scroll, at, height, back],
  );
  if (posts.length < 2) return null;
  const over = coming ?? was.current.gone; // (over the first: on its way in, or out)
  const last = posts.length; // the place just past the end: the one that comes in
  // each one's place as `at` moves on: from past the end (unseen), up to gone over the first (unseen)
  const ks = Array.from({ length: last + 2 }, (_, i) => last - i);
  const cell = (p: Post, place: number) => {
    const to = (f: (k: number) => number) => at.interpolate({ inputRange: ks.map((k) => place - k), outputRange: ks.map(f), extrapolate: 'clamp' });
    return (
      <Animated.View key={place} style={[styles.place, { opacity: to((k) => (k < 0 || k === last ? 0 : 1)), transform: [{ translateX: to((k) => placeOf(k).x) }, { translateY: to((k) => placeOf(k).y) }] }]}>
        <Cell p={p} size={CELL} layers={layers} />
      </Animated.View>
    );
  };
  return (
    <View style={{ width: CELL, height: Math.min(last, PER_COLUMN) * STEP - (STEP - CELL), opacity: 0.92 }} testID="upcoming">
      {[...(over ? [over] : []), current, ...posts].map((p, i) => cell(p, index - (over ? 1 : 0) + i))}
      <Animated.View style={[styles.arrow, { transform: [{ translateY: arrowY }] }]} testID="upcoming-arrow">
        <Svg width={ARROW_W + 4} height={ARROW_H + 4} viewBox={`-2 -2 ${ARROW_W + 4} ${ARROW_H + 4}`}>
          <Path d={`M0 0 L${ARROW_W} ${ARROW_H / 2} L0 ${ARROW_H} Z`} fill="#fff" stroke={INK} strokeWidth={2.5} strokeLinejoin="round" />
        </Svg>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  place: { position: 'absolute', top: 0, right: 0 },
  arrow: { position: 'absolute', right: CELL + 2, top: (CELL - ARROW_H - 4) / 2 },
  cell: { alignItems: 'center', justifyContent: 'center' },
});
