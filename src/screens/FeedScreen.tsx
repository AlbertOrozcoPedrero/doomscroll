/**
 * A run on your phone: one feed that never stops. The posts of a batch (NightScreen), then, once its target is beaten,
 * what it paid as the next post (PayoutScreen), the shop (HomeScreen), the round's three targets (RoundScreen), then the next batch, and so on: pages one
 * under the other, scrolled like posts.
 *
 *   batch → payout                  you scroll on like to a post, once your character has said well done (NightScreen); it's there
 *                                   under the posts from then on, and paid already
 *   payout → shop → round → batch   only their button at the bottom goes on (and scrolls): they can't be scrolled past
 *
 * The page you leave stays as it was (its own copy of the run) until it's off the screen. The pages move by their `top`,
 * not by a transform: what's on them is always measured where it's seen. Your clout stays put over them (CloutSpot).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { haptic } from '../haptics';
import { sound } from '../sound';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { preloadPics } from '../components/Pic';
import { preloadBetweenNights, preloadDuringNight } from '../components/preloads';
import { postArt } from '../components/PostCard';
import { CloutStill, StillClout } from '../components/CloutSpot';
import { applyResult, startNight } from '../game/engine';
import { NightResult, SaveData } from '../game/types';
import { guideDid, lets } from '../state/guide';
import { Screen, useRunStore } from '../state/runStore';
import { HomeScreen } from './HomeScreen';
import { NEXT, NightScreen, swipedOn } from './NightScreen';
import { beforePay, PayoutScreen, shownAtNight } from './PayoutScreen';
import { RoundScreen } from './RoundScreen';

const ANIMATE = process.env.NODE_ENV !== 'test';
const SLIDE_MS = 320;
/** a new page gets this long to draw itself before it scrolls in */
const DRAW_MS = 60;

export type FeedAt = Extract<Screen, { name: 'night' | 'payout' | 'home' | 'round' }>;
type Page = { at: FeedAt; slot: number; save: SaveData };

/** Does the feed scroll from one of these to the other (no wipe between them)? */
export const scrollsOn = (from: Screen, to: Screen) => (from.name === 'night' && to.name === 'payout') || (from.name === 'payout' && to.name === 'home') || (from.name === 'home' && to.name === 'round') || (from.name === 'round' && to.name === 'night' && to.intro === false);

export function FeedScreen({ at, save }: { at: FeedAt; save: SaveData }) {
  const { height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const run = useRunStore.getState;
  const [pages, setPages] = useState<Page[]>([{ at, slot: 0, save }]);
  const y = useRef(new Animated.Value(0)).current;
  const tops = useRef(new Map<number, Animated.AnimatedAddition>()).current;
  let list = pages;
  const cur = list[list.length - 1];
  if (cur.at !== at) list = scrollsOn(cur.at, at) ? [cur, { at, slot: cur.slot + 1, save }] : [{ at, slot: cur.slot, save }];
  else if (cur.save !== save) list = [...list.slice(0, -1), { ...cur, save }];
  if (list !== pages) setPages(list);
  const page = list[list.length - 1];
  const moving = list.length > 1;
  const toPay = moving && page.at.name === 'payout';

  const topOf = (slot: number) => {
    const key = slot * 100000 + H;
    let v = tops.get(key);
    if (!v) tops.set(key, (v = Animated.add(y, slot * H)));
    return v;
  };
  // (turned or resized)
  useEffect(() => {
    if (!moving) y.setValue(-page.slot * H);
  }, [H]); // eslint-disable-line react-hooks/exhaustive-deps

  // the run's last batch: no page after it, the swipe goes on to the summary
  const [last, setLast] = useState<NightResult | null>(null);
  // well done: the next page waits for your scroll
  const waits = (toPay && list[0].at.name === 'night') || !!last;
  const going = useRef(false);
  const goOn = useCallback((how?: typeof NEXT) => {
    if (going.current) return;
    // (your own scroll, not a page that comes by itself)
    if (how) sound('scroll');
    if (last) return (setLast(null), run().bankNight(last));
    going.current = true;
    const there = () => {
      going.current = false;
      setPages((l) => l.slice(-1));
    };
    if (!ANIMATE) return (y.setValue(-page.slot * H), there());
    Animated.timing(y, { toValue: -page.slot * H, duration: SLIDE_MS, easing: Easing.out(Easing.cubic), ...how, useNativeDriver: false }).start(there);
  }, [page.slot, H, y, last]); // eslint-disable-line react-hooks/exhaustive-deps

  // the next page scrolls in by itself
  useEffect(() => {
    if (!moving || waits) return;
    if (!ANIMATE) return goOn();
    const t = setTimeout(goOn, DRAW_MS);
    return () => clearTimeout(t);
  }, [moving, waits, goOn]);

  // your scroll, the same as from post to post: it follows the finger, and goes on (or springs back) when you let go
  const from = -list[0].slot * H;
  const pan = useMemo(() => {
    const back = () => void Animated.spring(y, { toValue: from, useNativeDriver: false, friction: 7 }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => waits && !going.current && lets('on') && Math.abs(g.dy) > 12 && Math.abs(g.dy) > Math.abs(g.dx) * 1.2,
      onPanResponderMove: (_, g) => y.setValue(from + Math.min(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (!swipedOn(g, H)) return back();
        haptic('select');
        guideDid('on');
        goOn(NEXT);
      },
      onPanResponderTerminate: back,
    });
  }, [waits, from, H, y, goOn]);
  // (keyboard and wheel for quick web testing)
  useEffect(() => {
    if (!waits || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const on = () => lets('on') && (guideDid('on'), goOn(NEXT));
    const onKey = (e: KeyboardEvent) => void ((e.key === 'ArrowDown' || e.key === ' ') && on());
    const onWheel = (e: WheelEvent) => void (e.deltaY > 20 && on());
    window.addEventListener('keydown', onKey);
    window.addEventListener('wheel', onWheel);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('wheel', onWheel);
    };
  }, [waits, goOn]);

  // the next pictures are decided by now: load them while you play or shop
  useEffect(() => {
    if (page.at.name === 'night') return preloadDuringNight(save);
    // (its first posts are the next thing you see)
    if (page.at.name === 'round') void preloadPics(startNight(save).posts.map(postArt));
    preloadBetweenNights(save);
  }, [page.at.name, save.seed, save.day]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={styles.root} testID="feed-pages" {...pan.panHandlers}>
      <CloutStill.Provider value={moving}>
      {list.map((p) => {
        const here = !moving;
        const a = p.at;
        return (
          <Animated.View key={p.slot} style={[styles.page, { height: H, top: topOf(p.slot) }]} pointerEvents={here ? 'auto' : 'none'} testID={here ? undefined : p === page ? 'page-next' : 'page-leaving'}>
            {a.name === 'night' ? (
              <NightScreen
                key={a.key}
                save={p.save}
                intro={a.intro !== false}
                here={here}
                onFinish={(r) => (r.passed && applyResult(run().save ?? p.save, r).runWon ? setLast(r) : run().bankNight(r))}
                onExit={() => run().toMenu()}
              />
            ) : a.name === 'round' ? (
              <RoundScreen save={p.save} onPlay={() => run().playNight(false)} />
            ) : a.name === 'payout' ? (
              <PayoutScreen save={p.save} result={a.result} onNext={() => run().toHome()} />
            ) : (
              <HomeScreen save={p.save} onStart={() => run().toRound()} />
            )}
          </Animated.View>
        );
      })}
      </CloutStill.Provider>
      {moving && <StillClout topInset={insets.top} value={toPay ? beforePay(save) : save.clout} gained={toPay ? shownAtNight(save) : 0} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden', backgroundColor: '#000', ...(Platform.OS === 'web' ? ({ userSelect: 'none' } as object) : {}) },
  page: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' },
});
