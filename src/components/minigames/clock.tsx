/**
 * The countdown for the timed puzzles (Feed Sort, Post Crush, Post Jam): `useClock` ticks the seconds
 * left and calls `onTimeUp` once at 0; `TimedHud` is the bar + progress + clock at the top of the screen.
 */
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme';
import { Icon, IconName } from '../Icons';

/** Seconds left (counts down from `seconds`); `stop()` freezes it (won). Calls `onTimeUp` once at 0. */
export function useClock(seconds: number, onTimeUp: () => void) {
  const [left, setLeft] = useState(seconds);
  const stopped = useRef(false);
  const cb = useRef(onTimeUp);
  cb.current = onTimeUp;
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => {
      if (stopped.current) return clearInterval(id);
      const l = Math.max(0, seconds - (Date.now() - start) / 1000);
      setLeft(l);
      if (l <= 0) {
        stopped.current = true;
        clearInterval(id);
        cb.current();
      }
    }, 100);
    return () => clearInterval(id);
  }, [seconds]);
  return { left, stop: () => (stopped.current = true) };
}

interface HudProps {
  left: number;
  seconds: number;
  icon: IconName;
  /** e.g. "12/30" */
  label: string;
  testID: string;
}

/** Time bar (turns red in the last 5 s), the goal on the left, the seconds on the right */
export function TimedHud({ left, seconds, icon, label, testID }: HudProps) {
  const low = left <= 5;
  return (
    <View style={styles.hud} pointerEvents="none">
      <View style={styles.bar}>
        <View style={[styles.barFill, { width: `${(left / seconds) * 100}%` }, low && { backgroundColor: colors.danger }]} />
      </View>
      <View style={styles.row}>
        <View style={styles.stat}>
          <Icon name={icon} size={22} fill={icon === 'heart' ? '#ff3b5c' : undefined} color={icon === 'heart' ? '#ff3b5c' : '#fff'} />
          <Text style={styles.statText} testID={testID}>
            {label}
          </Text>
        </View>
        <Text style={[styles.clock, low && { color: colors.danger }]} testID={`${testID}-clock`}>
          {Math.ceil(left)}s
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hud: { position: 'absolute', top: 54, left: 16, right: 16, gap: 8 },
  bar: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4, backgroundColor: '#fff' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statText: { color: '#fff', fontSize: 20, fontWeight: '900' },
  clock: { color: '#fff', fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] },
});
