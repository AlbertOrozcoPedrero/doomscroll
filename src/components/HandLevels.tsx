/** Your kinds of hand and their levels: a row each, which flashes and counts up when it levels up (an Algorithm pack; at night, FxLayer shows the ones that did) */
import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { HAND_IDS, HAND_NAMES, HandId, withHandLevels } from '../game/hands';
import { runBalance } from '../game/runBalance';
import { SaveData } from '../game/types';
import { HIT_WORD, SCORE_BLUE, SCORE_RED } from '../theme';
import { FONT } from './AnimeText';
import { useCount } from './CountUp';
import { tr } from '../i18n';

/** your hits, the best one first, and how far apart their rows are */
export const HAND_LIST = [...HAND_IDS].reverse();
export const LEVEL_ROW = 46;

/** `up`: the one picked */
export function HandLevel({ save, id, up }: { save: SaveData; id: HandId; up?: boolean }) {
  const b = withHandLevels(runBalance(save), save.handLevels);
  const level = (save.handLevels?.[id] ?? 0) + 1;
  const dopamine = useCount(b.hand.dopamine[id], 600);
  const rush = useCount(b.hand.rush[id], 600);
  const flash = useRef(new Animated.Value(0)).current;
  const was = useRef(level);
  useEffect(() => {
    if (level <= was.current) return void (was.current = level);
    was.current = level;
    flash.setValue(1);
    Animated.timing(flash, { toValue: 0, duration: 700, useNativeDriver: true }).start();
  }, [level, flash]);
  // (a Rush can have decimals: as many while it counts)
  const decimals = Number.isInteger(b.hand.rush[id]) ? 0 : 1;
  return (
    <Animated.View style={[styles.level, up && styles.up, { transform: [{ scale: flash.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1.05, 1] }) }] }]} testID={`hand-level-${id}`}>
      <Text style={styles.name}>{HAND_NAMES[id]}</Text>
      <Text style={styles.no}>{tr`Lvl ${level}`}</Text>
      <Text style={[styles.num, { backgroundColor: SCORE_BLUE }]}>{Math.round(dopamine)}</Text>
      <Text style={[styles.num, { backgroundColor: SCORE_RED }]}>×{rush.toFixed(decimals)}</Text>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.flash, { opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.75] }) }]} />
    </Animated.View>
  );
}

export function HandLevelList({ children }: { children: React.ReactNode }) {
  return <View style={styles.levels} testID="hand-levels">{children}</View>;
}

const styles = StyleSheet.create({
  levels: { gap: 6 },
  level: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, borderRadius: 12, borderWidth: 2, borderColor: 'transparent', backgroundColor: '#1c1828', paddingHorizontal: 14 },
  up: { borderColor: '#ff3d7f' },
  name: { flex: 1, color: HIT_WORD, fontFamily: FONT.black, fontSize: 15 },
  no: { color: '#fff', fontFamily: FONT.black, fontSize: 13, marginRight: 6 },
  num: { minWidth: 46, borderRadius: 8, paddingVertical: 4, color: '#fff', fontFamily: FONT.black, fontSize: 14, textAlign: 'center', overflow: 'hidden' },
  flash: { borderRadius: 10, backgroundColor: '#fff' },
});
