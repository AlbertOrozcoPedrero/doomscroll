/**
 * Main-menu background: an endless, slightly tilted wall of post / friend cards drifting upward,
 * under a violet gradient scrim so the logo and buttons stay readable.
 *
 * Tweak here:
 *   SECONDS_PER_TILE  speed: seconds for the wall to move one tile height (bigger = slower)
 *   TILT_DEG          tilt of the wall (negative = counter-clockwise)
 *   SCRIM             the gradient over the wall: colours top → bottom and where they sit (0 = top, 1 = bottom)
 *   TILE              which tile image is shown (1x or 2x, see below)
 *
 * The tile (assets/menu/wall-*.png) is made by `npx tsx scripts/menu-tiles.ts` from the game's own icons,
 * category gradients and friends. It repeats seamlessly in both directions.
 *
 * Performance: one Animated.Value drives a translateY on the native driver; nothing re-renders while it
 * runs and no JS runs per frame (JS only restarts the loop once per tile, on wrap). The loop pauses when
 * the app goes to the background or the menu unmounts, and resumes from the same spot. With Reduce
 * Motion on, the wall is shown still.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, Image, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import WALL from '../../assets/menu/wall.json';

export const SECONDS_PER_TILE = 45;
export const TILT_DEG = -8;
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

const useNative = Platform.OS !== 'web';

/** Full-screen, non-interactive. Render it first inside the menu so everything else sits on top. */
export function MenuWall({ paused = false }: { paused?: boolean }) {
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
      progress.setValue(progressMemo);
      loopFrom(progressMemo);
    };
    const stop = () => {
      if (!running) return;
      running = false;
      current?.stop();
      progress.stopAnimation((v) => {
        progressMemo = v % 1;
      });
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

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [0, -tileH] });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="menu-wall">
      <View style={styles.clip}>
        <View
          style={{
            position: 'absolute',
            width: grid.side,
            height: grid.side,
            left: (W - grid.side) / 2,
            top: (H - grid.side) / 2,
            transform: [{ rotate: `${TILT_DEG}deg` }],
          }}
        >
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY }] }]} renderToHardwareTextureAndroid>
            {grid.out.map((t) => (
              <Image key={t.key} source={TILE} style={{ position: 'absolute', left: t.left, top: t.top, width: tileW + 0.5, height: tileH + 0.5 }} resizeMode="stretch" fadeDuration={0} />
            ))}
          </Animated.View>
        </View>
      </View>
      <LinearGradient colors={SCRIM.colors} locations={SCRIM.locations} style={StyleSheet.absoluteFill} testID="menu-scrim" />
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' },
});
