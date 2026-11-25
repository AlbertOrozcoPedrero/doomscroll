/**
 * Feed Sort (water-sort puzzle with posts): each feed is for one category (its icon on top) and a couple of
 * spare feeds hold anything on the way. Tap a feed (it lifts), then another: its top posts of one category
 * fly over, as many as fit, onto an empty feed or a post of the same category. Every category in its own
 * feed before the clock runs out = won. The rules live in sortLogic.ts; this draws and animates them.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { TypeId } from '../../game/types';
import { colors } from '../../theme';
import { Icon, TypeIcon } from '../Icons';
import { NATIVE } from '../scenes/forever';
import { TimedHud, useClock } from './clock';
import { tileOf } from './look';
import type { MinigameProps } from './registry';
import { feedDone, isSorted, newSort, pour, pourCount, SortConfig, SortPost, SortState } from './sortLogic';

const LIFT = 16;
const FLY_MS = 380;
/** between two posts of one move leaving */
const FLY_GAP = 60;

interface Flight {
  key: number;
  post: SortPost;
  from: { x: number; y: number };
  to: { x: number; y: number };
  /** how high the arc goes (screen y) */
  peak: number;
  delay: number;
}

export function FeedSort({ b, onEnd, config, rng = Math.random }: MinigameProps & { config?: SortConfig; rng?: () => number }) {
  const cfg = config ?? b.playables.feedSort;
  const { width: W, height: H } = useWindowDimensions();
  const [s] = useState<SortState>(() => newSort(cfg, rng));
  const [sel, setSel] = useState<number | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  const flightKey = useRef(0);
  const [, setFrame] = useState(0);
  const [shakes] = useState(() => s.feeds.map(() => new Animated.Value(0)));
  const done = useRef(false);
  const finish = (won: boolean) => {
    if (done.current) return;
    done.current = true;
    clock.stop();
    if (won) setTimeout(() => onEnd(true), FLY_MS + 450);
    else onEnd(false);
  };
  const clock = useClock(cfg.seconds, () => finish(false));
  const lay = sortLayout(s.feeds.length, s.depth, W, H);
  const pickable = (i: number) => s.feeds[i].length > 0 && !feedDone(s.feeds[i], s.depth, s.want[i]);

  const tap = (i: number) => {
    if (done.current) return;
    if (sel === null) {
      if (pickable(i)) setSel(i);
      return;
    }
    if (sel === i) return setSel(null);
    const n = pourCount(s.feeds, s.depth, sel, i);
    if (n) {
      // where each moving post is now and where it lands (the source feed is lifted)
      const fromLen = s.feeds[sel].length;
      const toLen = s.feeds[i].length;
      const moving = s.feeds[sel].slice(fromLen - n);
      const peak = lay.top - lay.post * 1.1;
      const fl: Flight[] = moving.map((post, m) => ({
        key: flightKey.current++,
        post,
        from: lay.slot(sel, fromLen - n + m, true),
        to: lay.slot(i, toLen + m, false),
        peak,
        // the top one leaves first
        delay: (n - 1 - m) * FLY_GAP,
      }));
      pour(s, sel, i);
      setFlights((list) => [...list.filter((f) => !moving.includes(f.post)), ...fl]);
      setSel(null);
      setFrame((f) => f + 1);
      if (isSorted(s.feeds, s.depth, s.want)) finish(true);
      return;
    }
    // can't go there: a little shake, and that feed is picked instead
    shakes[i].setValue(1);
    Animated.spring(shakes[i], { toValue: 0, friction: 3, tension: 180, useNativeDriver: NATIVE }).start();
    setSel(pickable(i) ? i : null);
  };
  const landed = (key: number) => setFlights((list) => list.filter((f) => f.key !== key));

  const sorted = s.feeds.filter((f, i) => feedDone(f, s.depth, s.want[i])).length;
  return (
    <View style={StyleSheet.absoluteFill} testID="feed-sort">
      <SortBoard s={s} W={W} H={H} sel={sel} onTap={tap} shakes={shakes} hidden={new Set(flights.map((f) => f.post.id))} />
      {flights.map((f) => (
        <FlyingPost key={f.key} f={f} size={lay.post} onLanded={landed} />
      ))}
      <TimedHud left={clock.left} seconds={cfg.seconds} icon="check" label={`${sorted}/${cfg.kinds}`} testID="sort-done" />
    </View>
  );
}

/** Size and place of the feeds (one row, two if there are many), and of each post slot */
export function sortLayout(n: number, depth: number, W: number, H: number) {
  const perRow = n <= 5 ? n : Math.ceil(n / 2);
  const rows = Math.ceil(n / perRow);
  const gap = 10;
  const feedW = Math.floor(Math.min(78, (W - 32 - gap * (perRow - 1)) / perRow));
  const post = feedW - 10;
  const feedH = depth * (post + 4) + 40;
  const top = Math.max(170, (H - rows * (feedH + 40)) / 2 + 30);
  const pos = (i: number) => {
    const row = Math.floor(i / perRow);
    const inRow = row === rows - 1 ? n - row * perRow : perRow;
    const rowW = inRow * feedW + (inRow - 1) * gap;
    return { x: (W - rowW) / 2 + (i - row * perRow) * (feedW + gap), y: top + row * (feedH + 40) };
  };
  /** screen spot of the k-th post from the bottom of feed i (posts sit 5 px above the inner bottom edge) */
  const slot = (i: number, k: number, lifted: boolean) => {
    const p = pos(i);
    return { x: p.x + (feedW - post) / 2, y: p.y + feedH - BORDER - 5 - k * (post + 4) - post - (lifted ? LIFT : 0) };
  };
  return { feedW, feedH, post, pos, slot, top };
}

const BORDER = 2.5;

/** The feeds and their posts (also drawn still, for the minigames screen) */
export function SortBoard({ s, W, H, sel, onTap, shakes, hidden, still }: { s: SortState; W: number; H: number; sel: number | null; onTap?: (i: number) => void; shakes?: Animated.Value[]; hidden?: Set<number>; still?: boolean }) {
  const { feedW, feedH, post, pos } = sortLayout(s.feeds.length, s.depth, W, H);
  return (
    <>
      {s.feeds.map((f, i) => {
        const { x, y } = pos(i);
        const lifted = sel === i;
        const want = s.want[i];
        const isDone = feedDone(f, s.depth, want);
        // the posts that would move: the top run of one category
        let run = 0;
        for (let k = f.length - 1; k >= 0 && f[k].type === f[f.length - 1].type; k--) run++;
        const shake = shakes?.[i];
        return (
          <Animated.View
            key={i}
            style={[
              styles.feed,
              { left: x, top: y, width: feedW, height: feedH },
              want ? { borderColor: tileOf(want).colors[1] + (isDone ? '' : '99') } : styles.spare,
              isDone && { borderWidth: 3.5 },
              { transform: [{ translateY: lifted ? -LIFT : 0 }, ...(shake ? [{ translateX: shake.interpolate({ inputRange: [0, 1], outputRange: [0, 8] }) }] : [])] },
            ]}
            testID={still ? undefined : `sort-feed-${i}`}
            onStartShouldSetResponder={() => !!onTap}
            onResponderGrant={() => onTap?.(i)}
          >
            {/* what this feed is for (a spare feed just has a phone's notch) */}
            {want ? <FeedLabel type={want} size={post} /> : <View style={styles.notch} pointerEvents="none" />}
            <View style={[styles.stack, { gap: 4 }]} pointerEvents="none">
              {f.map((p, k) => (
                <PostTile key={p.id} p={p} size={post} glow={lifted && k >= f.length - run} hidden={!!hidden?.has(p.id)} still={still} />
              ))}
            </View>
            {isDone && (
              <View style={styles.doneBadge} pointerEvents="none">
                <Icon name="check" size={16} color="#fff" strokeWidth={3} shadow={false} />
              </View>
            )}
          </Animated.View>
        );
      })}
    </>
  );
}

function FeedLabel({ type, size }: { type: TypeId; size: number }) {
  const t = tileOf(type);
  return (
    <View style={[styles.label, { width: size * 0.7, backgroundColor: t.colors[1] }]} pointerEvents="none" testID={`sort-want-${type}`}>
      <TypeIcon type={type} size={18} color={t.icon} strokeWidth={2.4} />
    </View>
  );
}

function PostFace({ type, size }: { type: TypeId; size: number }) {
  const t = tileOf(type);
  return (
    <>
      <LinearGradient colors={t.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 10 }]} />
      {/* (absolutely placed: on web a positioned gradient paints over anything that isn't) */}
      <View style={styles.center}>
        <TypeIcon type={type} size={size * 0.58} color={t.icon} strokeWidth={2.2} />
      </View>
    </>
  );
}

const PostTile = memo(function PostTile({ p, size, glow, hidden, still }: { p: SortPost; size: number; glow: boolean; hidden: boolean; still?: boolean }) {
  // drops in at the start; a post that flew here is already in place
  const [drop] = useState(() => new Animated.Value(still || hidden ? 0 : 1));
  useEffect(() => {
    if (still) return;
    Animated.spring(drop, { toValue: 0, friction: 6, tension: 140, useNativeDriver: NATIVE }).start();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Animated.View
      style={[styles.post, { width: size, height: size }, glow && styles.glow, hidden && { opacity: 0 }, { transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.8] }) }] }]}
      testID={still ? undefined : `sort-post-${p.type}`}
    >
      <PostFace type={p.type} size={size} />
    </Animated.View>
  );
});

/** A post on its way: up out of its feed, over, and down into the other one */
function FlyingPost({ f, size, onLanded }: { f: Flight; size: number; onLanded: (key: number) => void }) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const a = Animated.sequence([Animated.delay(f.delay), Animated.timing(t, { toValue: 1, duration: FLY_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE })]);
    a.start(({ finished }) => finished && onLanded(f.key));
    return () => a.stop();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const { from, to, peak } = f;
  const dx = to.x - from.x;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.post,
        styles.flying,
        { width: size, height: size },
        {
          transform: [
            { translateX: t.interpolate({ inputRange: [0, 0.3, 0.7, 1], outputRange: [from.x, from.x + dx * 0.15, from.x + dx * 0.85, to.x] }) },
            { translateY: t.interpolate({ inputRange: [0, 0.3, 0.7, 1], outputRange: [from.y, peak, peak, to.y] }) },
            { rotate: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', dx > 0 ? '12deg' : '-12deg', '0deg'] }) },
          ],
        },
      ]}
    >
      <PostFace type={f.post.type} size={size} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  feed: { position: 'absolute', borderRadius: 18, borderWidth: BORDER, borderColor: 'rgba(255,255,255,0.35)', backgroundColor: 'rgba(8,8,16,0.65)', alignItems: 'center' },
  spare: { borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.4)' },
  notch: { marginTop: 6, width: '38%', height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.3)' },
  label: { marginTop: 5, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.8)' },
  // posts stack from the bottom up (the top one is the newest)
  stack: { position: 'absolute', bottom: 5, left: 0, right: 0, alignItems: 'center', flexDirection: 'column-reverse' },
  post: { borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.55)', overflow: 'hidden' },
  flying: { position: 'absolute', left: 0, top: 0, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 6, shadowOffset: { width: 0, height: 4 } },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  glow: { borderColor: '#fff', borderWidth: 3, shadowColor: '#fff', shadowOpacity: 0.8, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
  doneBadge: { position: 'absolute', bottom: -12, alignSelf: 'center', width: 24, height: 24, borderRadius: 12, backgroundColor: colors.success, borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
});
