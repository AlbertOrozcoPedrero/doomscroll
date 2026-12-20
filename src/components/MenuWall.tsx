/**
 * Main-menu background: an endless, slightly tilted wall of post / friend cards drifting upward,
 * under a violet gradient scrim so the logo and buttons stay readable.
 *
 * Tweak here:
 *   SECONDS_PER_TILE  speed: seconds for the wall to move one tile height (bigger = slower)
 *   TILT_DEG          tilt of the wall (negative = counter-clockwise)
 *   SCRIM             the gradient over the wall: colours top → bottom and where they sit (0 = top, 1 = bottom)
 *   TILE              which tile image is shown (1x or 2x, see below)
 *   FADE_MS           how long the wall fades in (it waits until every tile image has loaded)
 *
 * The tile (assets/menu/wall-*.png) is made by `npx tsx scripts/menu-tiles.ts` from the game's own icons,
 * category gradients and friends. It repeats seamlessly in both directions.
 *
 * `interactive` (off on the menu; kept for an ads minigame idea): tap a post card on the wall and a heart pops
 * on it and rides up with it (friend / brain cards don't react).
 * The tap is mapped back to the card with math (tilt, scroll position from the clock, card rects in
 * assets/menu/wall.json), so nothing is read from the animation per frame.
 *
 * Performance: one Animated.Value drives a translateY on the native driver; nothing re-renders while it
 * runs and no JS runs per frame (JS only restarts the loop once per tile, on wrap). The loop pauses when
 * the app goes to the background or the menu unmounts, and resumes from the same spot. With Reduce
 * Motion on, the wall is shown still.
 */
import * as Haptics from 'expo-haptics';
import { playSfx } from '../audio/sound';
import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, GestureResponderEvent, Image, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Icon, ICON_COLOR } from './Icons';
import WALL from '../../assets/menu/wall.json';

export const SECONDS_PER_TILE = 45;
export const TILT_DEG = 20;
export const SCRIM = {
  // violet #3A22A8: ~60% behind the logo, lighter in the middle (the buttons are solid), ~90% at the bottom
  colors: ['rgba(58,34,168,0.62)', 'rgba(58,34,168,0.62)', 'rgba(58,34,168,0.40)', 'rgba(58,34,168,0.90)'] as const,
  locations: [0, 0.36, 0.52, 0.86] as const,
};
// 2x tile: the 1x one is upscaled 3× on 3x iPhones and its icon strokes and bars look soft (see docs).
const TILE = require('../../assets/menu/wall-2x.png');
const TILE_ASPECT = WALL.height / WALL.width;

// Where the wall was (0..1 of a tile), kept across unmounts so the menu resumes where it left off.
let progressMemo = 0;
// The scroll position is linear in time, so it's computed from the clock (no reading the native value).
const clock = { running: false, from: 0, startedAt: 0 };
const nowProgress = () => (clock.running ? (clock.from + (Date.now() - clock.startedAt) / (SECONDS_PER_TILE * 1000)) % 1 : progressMemo);

/** Hearts stay this long (they've scrolled off long before). */
const HEART_MS = SECONDS_PER_TILE * 1000;
const MAX_HEARTS = 8;
type Heart = { id: number; left: number; top: number };
let heartId = 0;

/**
 * Which card of the wall is at screen point (x, y)? Returns where its centre is inside the moving layer, or
 * null if the tap missed every card (a gap) or hit one that isn't a post.
 */
export function wallCardAt(x: number, y: number, W: number, H: number, progress: number) {
  const tileW = W;
  const tileH = Math.round(W * TILE_ASPECT);
  const side = Math.ceil(Math.hypot(W, H)) + tileW;
  // undo the rotation (around the screen centre = the square's centre)
  const a = (TILT_DEG * Math.PI) / 180;
  const dx = x - W / 2, dy = y - H / 2;
  const lx = Math.cos(a) * dx + Math.sin(a) * dy + side / 2;
  const ly = -Math.sin(a) * dx + Math.cos(a) * dy + side / 2;
  // undo the scroll
  const cy = ly + progress * tileH;
  const c = Math.floor(lx / tileW);
  const shift = c % 2 ? -tileH / 2 : 0;
  const k = WALL.width / tileW; // screen → tile pixels
  const tx = (lx - c * tileW) * k;
  const tileTop = Math.floor((cy - shift) / tileH) * tileH + shift;
  const ty = (cy - tileTop) * k;
  const card = WALL.cards.find((r) => tx >= r.x && tx <= r.x + r.w && ty >= r.y && ty <= r.y + r.h);
  if (!card || card.kind !== 'post') return null;
  return { left: c * tileW + (card.x + card.w / 2) / k, top: tileTop + (card.y + card.h * 0.55) / k, kind: card.kind };
}

const useNative = Platform.OS !== 'web';
/** Wall fade-in length, and how long to wait for the tile images before showing it anyway. */
export const FADE_MS = 800;
const FADE_FALLBACK_MS = 1600;

/**
 * Full-screen. Render it first inside the menu so everything else sits on top.
 * Not interactive by default (pointerEvents none). `interactive`: taps on post cards pop a like heart on them.
 */
export function MenuWall({ paused = false, interactive = false }: { paused?: boolean; interactive?: boolean }) {
  const { width: W, height: H } = useWindowDimensions();
  const tileW = W;
  const tileH = Math.round(W * TILE_ASPECT);
  // null = not known yet (no animation until we know)
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);
  const progress = useRef(new Animated.Value(progressMemo)).current;

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setReduceMotion(!!on))
      .catch(() => alive && setReduceMotion(false));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => setReduceMotion(!!on));
    return () => {
      alive = false;
      sub?.remove();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion !== false || paused) return;
    let running = false;
    let current: Animated.CompositeAnimation | null = null;
    const loopFrom = (from: number) => {
      // the rest of this tile, then the endless loop (0 → 1, value jumps back to 0 = same picture)
      const first = Animated.timing(progress, { toValue: 1, duration: Math.max(1, (1 - from) * SECONDS_PER_TILE * 1000), easing: Easing.linear, useNativeDriver: useNative });
      current = first;
      first.start(({ finished }) => {
        if (!finished || !running) return;
        progress.setValue(0);
        current = Animated.loop(Animated.timing(progress, { toValue: 1, duration: SECONDS_PER_TILE * 1000, easing: Easing.linear, useNativeDriver: useNative }));
        current.start();
      });
    };
    const start = () => {
      if (running) return;
      running = true;
      Object.assign(clock, { running: true, from: progressMemo, startedAt: Date.now() });
      progress.setValue(progressMemo);
      loopFrom(progressMemo);
    };
    const stop = () => {
      if (!running) return;
      running = false;
      progressMemo = nowProgress();
      clock.running = false;
      current?.stop();
      progress.stopAnimation();
      progress.setValue(progressMemo);
    };
    if (AppState.currentState !== 'background' && AppState.currentState !== 'inactive') start();
    const sub = AppState.addEventListener('change', (s) => (s === 'active' ? start() : stop()));
    return () => {
      sub.remove();
      stop();
    };
  }, [reduceMotion, paused, progress]);

  // A square big enough to cover the screen at any tilt, plus room to slide one tile up.
  const grid = useMemo(() => {
    const side = Math.ceil(Math.hypot(W, H)) + tileW;
    const cols = Math.ceil(side / tileW);
    const rows = Math.ceil(side / tileH + 1.5);
    const out: { key: string; left: number; top: number }[] = [];
    for (let c = 0; c < cols; c++) {
      // every other column of tiles is shifted half a tile, so neighbours never line up
      const shift = c % 2 ? -tileH / 2 : 0;
      for (let r = -1; r < rows; r++) out.push({ key: `${c}:${r}`, left: c * tileW, top: r * tileH + shift });
    }
    return { side, out };
  }, [W, H, tileW, tileH]);

  const [hearts, setHearts] = useState<Heart[]>([]);
  const onTap = useCallback(
    (e: GestureResponderEvent) => {
      const hit = wallCardAt(e.nativeEvent.pageX, e.nativeEvent.pageY, W, H, nowProgress());
      if (!hit) return;
      const id = ++heartId;
      setHearts((hs) => [...hs.slice(-(MAX_HEARTS - 1)), { id, left: hit.left, top: hit.top }]);
      setTimeout(() => setHearts((hs) => hs.filter((h) => h.id !== id)), HEART_MS);
      playSfx('like');
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      } catch {
        // no haptics here (web)
      }
    },
    [W, H],
  );

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [0, -tileH] });

  // The whole wall (cards + scrim) fades in from the menu's dark background only once EVERY tile image has
  // loaded, so no tile pops in late. A fallback timer shows it anyway if a load event never comes.
  const [shown] = useState(() => new Animated.Value(0));
  const revealed = useRef(false);
  const reveal = useCallback(() => {
    if (revealed.current) return;
    revealed.current = true;
    Animated.timing(shown, { toValue: 1, duration: FADE_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: useNative }).start();
  }, [shown]);
  const loaded = useRef(new Set<string>());
  const onTileLoad = useCallback(
    (key: string) => {
      loaded.current.add(key);
      if (loaded.current.size >= grid.out.length) reveal();
    },
    [grid.out.length, reveal],
  );
  useEffect(() => {
    const t = setTimeout(reveal, FADE_FALLBACK_MS);
    return () => clearTimeout(t);
  }, [reveal]);

  return (
    <Pressable style={StyleSheet.absoluteFill} onPress={interactive ? onTap : undefined} disabled={!interactive} pointerEvents={interactive ? 'auto' : 'none'} accessible={false} testID="menu-wall">
      {/* cards + scrim fade in together, once every tile has loaded */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: shown }]} testID="menu-wall-cards" pointerEvents="none">
        <WallLayer side={grid.side} W={W} H={H} translateY={translateY}>
          {grid.out.map((t) => (
            <Image key={t.key} source={TILE} style={{ position: 'absolute', left: t.left, top: t.top, width: tileW + 0.5, height: tileH + 0.5 }} resizeMode="stretch" fadeDuration={0} onLoad={() => onTileLoad(t.key)} onError={() => onTileLoad(t.key)} />
          ))}
        </WallLayer>
        <LinearGradient colors={SCRIM.colors} locations={SCRIM.locations} style={StyleSheet.absoluteFill} pointerEvents="none" testID="menu-scrim" />
      </Animated.View>
      {/* hearts, above the scrim so they pop, in a layer that moves exactly like the cards (same value).
          A heart rides with its card; a copy one tile up takes over when the loop wraps. */}
      {hearts.length > 0 && (
        <WallLayer side={grid.side} W={W} H={H} translateY={translateY}>
          {hearts.map((h) => [0, -tileH].map((off) => <WallHeart key={`${h.id}:${off}`} left={h.left} top={h.top + off} />))}
        </WallLayer>
      )}
    </Pressable>
  );
}

/** The tilted square, with a layer inside that slides up (translateY). */
function WallLayer({ side, W, H, translateY, children }: { side: number; W: number; H: number; translateY: Animated.AnimatedInterpolation<number>; children: ReactNode }) {
  return (
    <View style={styles.clip} pointerEvents="none">
      <View style={{ position: 'absolute', width: side, height: side, left: (W - side) / 2, top: (H - side) / 2, transform: [{ rotate: `${TILT_DEG}deg` }] }}>
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY }] }]} renderToHardwareTextureAndroid>
          {children}
        </Animated.View>
      </View>
    </View>
  );
}

const HEART = 46;
/** The double-tap heart: pops in, then sits on the card as it scrolls away. */
function WallHeart({ left, top }: { left: number; top: number }) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 140, useNativeDriver: useNative }).start();
  }, [pop]);
  return (
    <Animated.View testID="wall-heart" style={{ position: 'absolute', left: left - HEART / 2, top: top - HEART / 2, transform: [{ scale: pop }], opacity: pop.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }) }}>
      <Icon name="heart" size={HEART} color="#fff" fill={ICON_COLOR.heart} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' },
});
