/**
 * What's coming: the post on screen with an arrow pointing at it, and the next ones under it, as small category icons, each with its rarity's frame and its filter's and hashtag's marks. Playable ads show a gamepad. How many: foreseeCount (balance.start.foresee and the Reveal upgrade).
 */
import { memo, useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { INK } from './AnimeText';
import { TYPE_MAP } from '../game/content';
import { Post } from '../game/types';
import { isWild } from '../game/deck';
import { Icon, TypeIcon } from './Icons';
import { MiniLayers } from './PostLook';

function Cell({ p, size }: { p: Post; size: number }) {
  const layered = !p.playable && !p.bad;
  // (smaller and up a little when it has marks under it)
  const marked = layered && !!(p.filter || p.seal);
  const inner = size * (marked ? 0.5 : 0.62);
  const r = size * 0.28;
  // (a Black & White post is white, as in your hand)
  const bw = isWild(p.filter);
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
 * It stays put while the posts scroll. `scroll` (the feed's position, `-index * height` at rest) takes the arrow to the next
 * one; once that post is on screen, everything moves up one: the one before goes and a new one comes in at the bottom.
 */
export const UpcomingStrip = memo(function UpcomingStrip({ current, posts, scroll, height, jumped }: { current: Post; posts: Post[]; scroll: Animated.Value; height: number; /** the feed moved on without a scroll (the post was saved): the arrow stays, the next one comes to it */ jumped?: boolean }) {
  const at = current.index;
  // how far each one still is from its new place: 1 in the very render the feed moves on, so nothing jumps
  const first = useRef(at);
  const left = useMemo(() => new Animated.Value(first.current === at ? 0 : 1), [at]);
  const was = useRef<{ now: Post; gone: Post | null }>({ now: current, gone: null });
  if (was.current.now.index !== at) was.current = { now: current, gone: was.current.now.index === at - 1 ? was.current.now : null };
  else was.current.now = current;
  useEffect(() => {
    first.current = -1;
    const a = Animated.timing(left, { toValue: 0, duration: 260, delay: 60, easing: Easing.inOut(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [left]);
  const arrowY = useMemo(
    () => {
      const toNext = scroll.interpolate({ inputRange: [-(at + 1) * height, -at * height], outputRange: [STEP, 0], extrapolate: 'clamp' });
      return jumped ? toNext : Animated.add(toNext, Animated.multiply(left, STEP));
    },
    // (`jumped`: as it was when the feed moved on)
    [scroll, at, height, left], // eslint-disable-line react-hooks/exhaustive-deps
  );
  if (!posts.length) return null;
  const all = [current, ...posts];
  const cell = (p: Post, k: number) => {
    const to = placeOf(k);
    const from = placeOf(k + 1);
    const move = (d: number) => left.interpolate({ inputRange: [0, 1], outputRange: [0, d] });
    // (the one that left fades out, the new one at the end fades in)
    const opacity = k < 0 ? left : k === all.length - 1 ? left.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) : 1;
    return (
      <Animated.View key={p.index ?? p.id} style={[styles.place, { top: to.y, right: -to.x, opacity, transform: [{ translateX: move(from.x - to.x) }, { translateY: move(from.y - to.y) }] }]}>
        <Cell p={p} size={CELL} />
      </Animated.View>
    );
  };
  const gone = was.current.gone;
  return (
    <View style={{ width: CELL, height: Math.min(all.length, PER_COLUMN) * STEP - (STEP - CELL), opacity: 0.92 }} testID="upcoming">
      {gone && cell(gone, -1)}
      {all.map(cell)}
      <Animated.View style={[styles.arrow, { transform: [{ translateY: arrowY }] }]} testID="upcoming-arrow">
        <Svg width={ARROW_W + 4} height={ARROW_H + 4} viewBox={`-2 -2 ${ARROW_W + 4} ${ARROW_H + 4}`}>
          <Path d={`M0 0 L${ARROW_W} ${ARROW_H / 2} L0 ${ARROW_H} Z`} fill="#fff" stroke={INK} strokeWidth={2.5} strokeLinejoin="round" />
        </Svg>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  place: { position: 'absolute' },
  arrow: { position: 'absolute', right: CELL + 2, top: (CELL - ARROW_H - 4) / 2 },
  cell: { alignItems: 'center', justifyContent: 'center' },
});
