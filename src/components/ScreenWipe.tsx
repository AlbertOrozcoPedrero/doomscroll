/**
 * Between screens: manga stripes sweep over diagonally, dotted at their edges, the screen changes behind them, and they
 * sweep off. `at` changes with each screen; `children(at)` draws the one to show (the old one until it's covered).
 */
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Polygon } from 'react-native-svg';
import { useFx } from '../state/fx';
import { INK } from './AnimeText';
import { S } from './Sticker';

const ANIMATE = process.env.NODE_ENV !== 'test';
const COVER_MS = 200;
/** the stripes: each one's colour, and its share of the screen's width */
const STRIPES = [
  [INK, 0.1], [S.pink, 0.16], ['#fff', 0.05], ['#4a2596', 0.34], [S.pink, 0.1], ['#fff', 0.04], ['#241352', 0.3],
  ['#fff', 0.04], [S.main[1], 0.1], ['#4a2596', 0.34], ['#fff', 0.05], [S.main[1], 0.16], [INK, 0.1],
] as const;
/** how far the top leans over the bottom, as a share of the height */
const LEAN = 0.34;
const DOT = 13;

function Stripes({ W, H }: { W: number; H: number }) {
  const lean = H * LEAN;
  const wide = STRIPES.reduce((a, [, k]) => a + k * W, 0);
  const edge = DOT * 4;
  let x = edge;
  return (
    <Svg width={wide + lean + edge * 2} height={H}>
      {STRIPES.map(([color, k], i) => {
        const a = x;
        x += k * W;
        // (a hair over the next one: no gap between them)
        return <Polygon key={i} points={`${a + lean},0 ${x + lean + 1},0 ${x + 1},${H} ${a},${H}`} fill={color} />;
      })}
      {/* screen-tone at both edges: columns of dots, smaller the further out */}
      {[0, 1, 2, 3].flatMap((c) =>
        Array.from({ length: Math.ceil(H / DOT) + 1 }, (_, r) => {
          const y = r * DOT + (c % 2 ? DOT / 2 : 0);
          const slope = lean * (1 - y / H);
          const size = DOT * (0.62 - c * 0.14);
          return [
            <Circle key={`l${c}-${r}`} cx={edge + slope - c * DOT} cy={y} r={size} fill={INK} />,
            <Circle key={`r${c}-${r}`} cx={edge + wide + slope + c * DOT} cy={y} r={size} fill={INK} />,
          ];
        }),
      )}
    </Svg>
  );
}

export function ScreenWipe<T>({ at, seamless, children }: { at: T; /** no stripes from one to the other: the screen itself takes you there */ seamless?: (from: T, to: T) => boolean; children: (at: T) => ReactNode }) {
  const { width: W, height: H } = useWindowDimensions();
  const [shown, setShown] = useState(at);
  const [on, setOn] = useState(false);
  const x = useRef(new Animated.Value(0)).current;
  const latest = useRef(at);
  latest.current = at;
  // (the old screen stays as it was: what it's drawn from has moved on already)
  const old = useRef<ReactNode>(null);
  const straight = !on && at !== shown && !!seamless?.(shown, at);
  if (straight) setShown(at);
  const now = ANIMATE && !straight ? shown : at;
  const live = now === at;
  if (live) old.current = children(at);
  useEffect(() => {
    if (!ANIMATE || at === shown || on) return;
    setOn(true);
    useFx.setState({ wiping: true });
    x.setValue(0);
    Animated.timing(x, { toValue: 1, duration: COVER_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => {
      setShown(latest.current);
      setCovered((n) => n + 1);
    });
  }, [at, shown, on, x]);
  // the new one is there: off with the stripes
  const [covered, setCovered] = useState(0);
  useEffect(() => {
    if (covered) Animated.timing(x, { toValue: 2, duration: COVER_MS + 30, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
        setOn(false);
        useFx.setState({ wiping: false });
      });
  }, [covered, x]);
  const stripes = useMemo(() => <Stripes W={W} H={H} />, [W, H]);
  const wide = STRIPES.reduce((a, [, k]) => a + k * W, 0) + H * LEAN + DOT * 8;
  return (
    <>
      {old.current}
      {on && (
        <View style={styles.over} testID="screen-wipe">
          <Animated.View style={{ position: 'absolute', top: 0, left: 0, transform: [{ translateX: x.interpolate({ inputRange: [0, 1, 2], outputRange: [-wide, (W - wide) / 2, W] }) }] }}>{stripes}</Animated.View>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({ over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, overflow: 'hidden' } });
