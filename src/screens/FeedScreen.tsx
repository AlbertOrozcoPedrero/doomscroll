/**
 * A run on your phone: one feed that never stops. The posts of a batch (NightScreen), then, once its target is beaten, the
 * shop as the next post (HomeScreen), the round's three targets (RoundScreen), then the next batch, and so on: pages one
 * under the other, scrolled like posts.
 *
 *   batch → shop           you scroll to it, as to any post
 *   shop → round → batch   only their button at the bottom goes on (and scrolls): they can't be scrolled past
 *
 * The page you leave stays as it was (its own copy of the run) until it's off the screen. The pages move by their `top`,
 * not by a transform: what's on them is always measured where it's seen.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { preloadNextNight, preloadPics } from '../components/Pic';
import { ShopNotes } from '../components/ShopNotes';
import { SaveData } from '../game/types';
import { Screen, useRunStore } from '../state/runStore';
import { HomeScreen } from './HomeScreen';
import { NightScreen } from './NightScreen';
import { RoundScreen, roundPic } from './RoundScreen';

const ANIMATE = process.env.NODE_ENV !== 'test';
const SLIDE_MS = 320;
/** a new page gets this long to draw itself before it scrolls in */
const DRAW_MS = 60;

export type FeedAt = Extract<Screen, { name: 'night' | 'home' | 'round' }>;
type Page = { at: FeedAt; slot: number; save: SaveData };

/** Does the feed scroll from one of these to the other (no wipe between them)? */
export const scrollsOn = (from: Screen, to: Screen) => (from.name === 'night' && to.name === 'home') || (from.name === 'home' && to.name === 'round') || (from.name === 'round' && to.name === 'night' && to.intro === false);

export function FeedScreen({ at, save }: { at: FeedAt; save: SaveData }) {
  const { height: H } = useWindowDimensions();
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

  const going = useRef(false);
  const goOn = useCallback(() => {
    if (going.current) return;
    going.current = true;
    const there = () => {
      going.current = false;
      setPages((l) => l.slice(-1));
    };
    if (!ANIMATE) return (y.setValue(-page.slot * H), there());
    Animated.timing(y, { toValue: -page.slot * H, duration: SLIDE_MS, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(there);
  }, [page.slot, H, y]);

  // from a button: the next page scrolls in by itself
  const byItself = moving && page.at.name !== 'home';
  useEffect(() => {
    if (!byItself) return;
    if (!ANIMATE) return goOn();
    const t = setTimeout(goOn, DRAW_MS);
    return () => clearTimeout(t);
  }, [byItself, goOn]);

  // the batch is beaten: the next thing you scroll to is the shop
  const toShop = moving && page.at.name === 'home';
  // (a finger still down once the page is there has nothing left to move)
  const waits = useRef(toShop);
  waits.current = toShop;
  const pan = useMemo(() => {
    const mine = () => waits.current && !going.current;
    const back = () => {
      if (mine()) Animated.spring(y, { toValue: -(page.slot - 1) * H, friction: 7, useNativeDriver: false }).start();
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderMove: (_, g) => {
        if (mine()) y.setValue(-(page.slot - 1) * H + Math.min(0, g.dy));
      },
      onPanResponderRelease: (_, g) => {
        if (waits.current && (g.dy < -H * 0.14 || g.vy < -0.6)) goOn();
        else back();
      },
      onPanResponderTerminate: back,
    });
  }, [page.slot, H, y, goOn]);
  // (web: the keys and the wheel)
  useEffect(() => {
    if (!toShop || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => (e.key === 'ArrowDown' || e.key === ' ') && goOn();
    const onWheel = (e: WheelEvent) => e.deltaY > 20 && goOn();
    window.addEventListener('keydown', onKey);
    window.addEventListener('wheel', onWheel);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('wheel', onWheel);
    };
  }, [toShop, goOn]);

  // the next pictures are decided by now: load them while you shop
  useEffect(() => {
    if (page.at.name === 'night') return;
    const pic = roundPic(save);
    if (pic !== undefined) preloadPics([pic]);
    preloadNextNight(save);
  }, [page.at.name, save.seed, save.day]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={styles.root} testID="feed-pages">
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
                onFinish={(r) => run().bankNight(r)}
                onExit={() => run().toMenu()}
                onPracticeAgain={() => p.save.practiceEvent && run().practiceEvent(p.save.practiceEvent)}
                onBackToEvents={() => run().backToEvents()}
              />
            ) : a.name === 'round' ? (
              <RoundScreen save={p.save} onPlay={() => run().playNight(false)} onSkip={() => run().skipNight()} />
            ) : (
              <>
                <HomeScreen save={p.save} onStart={() => run().toRound()} />
                {here && a.result && <ShopNotes save={p.save} result={a.result} />}
              </>
            )}
          </Animated.View>
        );
      })}
      {toShop && <View style={StyleSheet.absoluteFill} {...pan.panHandlers} testID="to-the-shop" />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden', backgroundColor: '#000', ...(Platform.OS === 'web' ? ({ userSelect: 'none' } as object) : {}) },
  page: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' },
});
