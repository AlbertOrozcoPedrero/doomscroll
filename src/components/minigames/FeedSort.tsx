/**
 * Feed Sort (water-sort puzzle with posts): a few feeds with mixed good posts and some empty feeds.
 * Tap a feed (it lifts), then another: its top posts of one category move over, as many as fit, onto an
 * empty feed or a post of the same category. Every feed one category before the clock runs out = won.
 * The rules live in sortLogic.ts; this draws them.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';
import { colors } from '../../theme';
import { Icon, TypeIcon } from '../Icons';
import { NATIVE } from '../scenes/forever';
import { TimedHud, useClock } from './clock';
import { tileOf } from './look';
import type { MinigameProps } from './registry';
import { feedDone, isSorted, newSort, pour, pourCount, SortConfig, SortPost, SortState } from './sortLogic';

export function FeedSort({ b, onEnd, config, rng = Math.random }: MinigameProps & { config?: SortConfig; rng?: () => number }) {
  const cfg = config ?? b.playables.feedSort;
  const { width: W, height: H } = useWindowDimensions();
  const [s] = useState<SortState>(() => newSort(cfg, rng));
  const [sel, setSel] = useState<number | null>(null);
  const [, setFrame] = useState(0);
  const [shakes] = useState(() => s.feeds.map(() => new Animated.Value(0)));
  const done = useRef(false);
  const finish = (won: boolean) => {
    if (done.current) return;
    done.current = true;
    clock.stop();
    if (won) setTimeout(() => onEnd(true), 450);
    else onEnd(false);
  };
  const clock = useClock(cfg.seconds, () => finish(false));

  const tap = (i: number) => {
    if (done.current) return;
    if (sel === null) {
      if (s.feeds[i].length && !feedDone(s.feeds[i], s.depth)) setSel(i);
      return;
    }
    if (sel === i) return setSel(null);
    if (pourCount(s.feeds, s.depth, sel, i)) {
      pour(s, sel, i);
      setSel(null);
      setFrame((f) => f + 1);
      if (isSorted(s.feeds, s.depth)) finish(true);
      return;
    }
    // can't go there: a little shake, and that feed is picked instead
    shakes[i].setValue(1);
    Animated.spring(shakes[i], { toValue: 0, friction: 3, tension: 180, useNativeDriver: NATIVE }).start();
    setSel(s.feeds[i].length && !feedDone(s.feeds[i], s.depth) ? i : null);
  };

  const sorted = s.feeds.filter((f) => feedDone(f, s.depth)).length;
  return (
    <View style={StyleSheet.absoluteFill} testID="feed-sort">
      <SortBoard s={s} W={W} H={H} sel={sel} onTap={tap} shakes={shakes} />
      <TimedHud left={clock.left} seconds={cfg.seconds} icon="check" label={`${sorted}/${cfg.kinds}`} testID="sort-done" />
    </View>
  );
}

/** Size and place of the feeds (one row, two if there are many) */
export function sortLayout(n: number, depth: number, W: number, H: number) {
  const perRow = n <= 5 ? n : Math.ceil(n / 2);
  const rows = Math.ceil(n / perRow);
  const gap = 10;
  const feedW = Math.floor(Math.min(78, (W - 32 - gap * (perRow - 1)) / perRow));
  const post = feedW - 10;
  const feedH = depth * (post + 4) + 26;
  const top = Math.max(150, (H - rows * (feedH + 30)) / 2 + 20);
  const pos = (i: number) => {
    const row = Math.floor(i / perRow);
    const inRow = row === rows - 1 ? n - row * perRow : perRow;
    const rowW = inRow * feedW + (inRow - 1) * gap;
    return { x: (W - rowW) / 2 + (i - row * perRow) * (feedW + gap), y: top + row * (feedH + 30) };
  };
  return { feedW, feedH, post, pos };
}

/** The feeds and their posts (also drawn still, for the minigames screen) */
export function SortBoard({ s, W, H, sel, onTap, shakes, still }: { s: SortState; W: number; H: number; sel: number | null; onTap?: (i: number) => void; shakes?: Animated.Value[]; still?: boolean }) {
  const { feedW, feedH, post, pos } = sortLayout(s.feeds.length, s.depth, W, H);
  return (
    <>
      {s.feeds.map((f, i) => {
        const { x, y } = pos(i);
        const lifted = sel === i;
        const isDone = feedDone(f, s.depth);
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
              isDone && { borderColor: tileOf(f[0].type).colors[1] },
              { transform: [{ translateY: lifted ? -16 : 0 }, ...(shake ? [{ translateX: shake.interpolate({ inputRange: [0, 1], outputRange: [0, 8] }) }] : [])] },
            ]}
            testID={still ? undefined : `sort-feed-${i}`}
            onStartShouldSetResponder={() => !!onTap}
            onResponderGrant={() => onTap?.(i)}
          >
            {/* a phone's notch: these are feeds */}
            <View style={styles.notch} pointerEvents="none" />
            <View style={[styles.stack, { gap: 4 }]} pointerEvents="none">
              {f.map((p, k) => (
                <PostTile key={p.id} p={p} size={post} glow={lifted && k >= f.length - run} still={still} />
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

const PostTile = memo(function PostTile({ p, size, glow, still }: { p: SortPost; size: number; glow: boolean; still?: boolean }) {
  // drops in when it lands on a feed
  const [drop] = useState(() => new Animated.Value(still ? 0 : 1));
  useEffect(() => {
    if (still) return;
    Animated.spring(drop, { toValue: 0, friction: 6, tension: 140, useNativeDriver: NATIVE }).start();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const t = tileOf(p.type);
  return (
    <Animated.View
      style={[styles.post, { width: size, height: size }, glow && styles.glow, { transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.8] }) }] }]}
      testID={still ? undefined : `sort-post-${p.type}`}
    >
      <LinearGradient colors={t.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 10 }]} />
      {/* (absolutely placed: on web a positioned gradient paints over anything that isn't) */}
      <View style={styles.center}>
        <TypeIcon type={p.type} size={size * 0.58} color={t.icon} strokeWidth={2.2} />
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  feed: { position: 'absolute', borderRadius: 18, borderWidth: 2.5, borderColor: 'rgba(255,255,255,0.35)', backgroundColor: 'rgba(8,8,16,0.65)', alignItems: 'center' },
  notch: { marginTop: 6, width: '38%', height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.3)' },
  // posts stack from the bottom up (the top one is the newest)
  stack: { position: 'absolute', bottom: 5, left: 0, right: 0, alignItems: 'center', flexDirection: 'column-reverse' },
  post: { borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.55)', overflow: 'hidden' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  glow: { borderColor: '#fff', borderWidth: 3, shadowColor: '#fff', shadowOpacity: 0.8, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
  doneBadge: { position: 'absolute', bottom: -12, alignSelf: 'center', width: 24, height: 24, borderRadius: 12, backgroundColor: colors.battery, borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
});
