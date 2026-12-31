/**
 * The time a post gives you on the harder difficulties (difficulty.ts): a bar under the top one that runs out, red at the end.
 * Every post, and everything you do on one, starts it again (`turn`). It stands still while `running` is false, and while the
 * game isn't in front of you.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing, StyleSheet, View } from 'react-native';
import { INK } from './AnimeText';
import { S } from './Sticker';

/** from here on it's red */
const HURRY = 0.35;
/** out of time, but a finger or something flying is moving the post: it asks again */
const AGAIN_MS = 100;

export function PostTimer({ seconds, running, turn, onUp }: { seconds: number; running: boolean; turn: unknown; onUp: () => void }) {
  const all = seconds * 1000;
  const left = useRef(all);
  const last = useRef(turn);
  const v = useRef(new Animated.Value(1)).current;
  const up = useRef(onUp);
  up.current = onUp;
  const [away, setAway] = useState(false);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAway(s !== 'active'));
    return () => sub.remove();
  }, []);
  const on = running && !away;
  useEffect(() => {
    if (last.current !== turn) left.current = all;
    last.current = turn;
    v.setValue(left.current / all);
    if (!on) return;
    const from = Date.now();
    const a = Animated.timing(v, { toValue: 0, duration: left.current, easing: Easing.linear, useNativeDriver: true });
    a.start();
    let t = setTimeout(function out() {
      t = setTimeout(out, AGAIN_MS);
      up.current();
    }, left.current);
    return () => {
      clearTimeout(t);
      a.stop();
      left.current = Math.max(0, left.current - (Date.now() - from));
    };
  }, [turn, on, all, v]);
  return (
    <View style={styles.box} testID="post-timer">
      <Animated.View style={[styles.bar, { transform: [{ scaleX: v }] }]} />
      <Animated.View style={[styles.bar, { backgroundColor: S.red, opacity: v.interpolate({ inputRange: [0, HURRY, HURRY + 0.05, 1], outputRange: [1, 1, 0, 0] }), transform: [{ scaleX: v }] }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { height: 6, backgroundColor: INK },
  bar: { ...StyleSheet.absoluteFill, backgroundColor: S.gold, transformOrigin: 'left' },
});
