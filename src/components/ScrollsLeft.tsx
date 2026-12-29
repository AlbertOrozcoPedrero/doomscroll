/** How many posts you can still scroll past, over the like button: a double "^" that flicks up with every one you use, gray at 0. */
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { FONT } from './AnimeText';
import { tr } from '../i18n';

/** a button on the post with nothing left (also like and save: PostCard) */
export const EMPTY_GRAY = '#8f8a99';
export const CHEVRONS = 'M5 12 L12 5 L19 12 M5 20 L12 13 L19 20';

export function ScrollsLeft({ left, size = 34 }: { left: number; size?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  const was = useRef(left);
  useEffect(() => {
    const used = left < was.current;
    was.current = left;
    if (!used) return;
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [left, v]);
  return (
    <View style={styles.box} pointerEvents="none" accessible accessibilityLabel={tr`${left} scrolls left`} testID="scrolls-left">
      <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, -9, 0] }) }] }}>
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d={CHEVRONS} stroke="rgba(0,0,0,0.45)" strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Path d={CHEVRONS} stroke={left > 0 ? '#fff' : EMPTY_GRAY} strokeWidth={2.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Animated.View>
      <Text style={[styles.count, left <= 0 && { color: EMPTY_GRAY }]} testID="hud-skips">{left}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center' },
  count: { color: '#fff', fontFamily: FONT.black, fontSize: 13, lineHeight: 18, fontVariant: ['tabular-nums'], textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
});
