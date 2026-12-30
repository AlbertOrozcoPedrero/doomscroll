/** The target is beaten: your character's sticker pops up, says so and stays, then an arrow asks you to scroll on to what it paid */
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { FONT, INK } from './AnimeText';
import { Chibi } from './Character';
import { GuideSpot } from './GuideSpot';
import { CHEVRONS } from './ScrollsLeft';
import { sticker } from './Sticker';
import { tr } from '../i18n';

const ANIMATE = process.env.NODE_ENV !== 'test';
/** the arrow comes this long after it at the soonest */
export const WELL_DONE_MS = 700;
const ARROW = 64;

/** `go`: you can scroll on now (the arrow shows) */
export function WellDone({ id, go }: { id: string; go: boolean }) {
  const { height: H } = useWindowDimensions();
  const who = useRef(new Animated.Value(0)).current;
  const words = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const pop = (v: Animated.Value) => Animated.spring(v, { toValue: 1, friction: 5, tension: 120, useNativeDriver: false });
    const a = Animated.stagger(140, [pop(who), pop(words)]);
    a.start();
    return () => a.stop();
  }, [who, words]);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.root]} testID="well-done">
      <Animated.View style={[sticker, s.words, { transform: [{ scale: words }, { rotate: '-4deg' }] }]}>
        <Animated.Text style={s.text}>{tr('Well done!')}</Animated.Text>
      </Animated.View>
      <Animated.View style={{ transform: [{ scale: who }] }}>
        <Chibi id={id} mood="win" height={Math.min(300, Math.round(H * 0.36))} />
      </Animated.View>
      {/* (its place is kept, so nothing moves when it comes) */}
      <GuideSpot id={go ? 'go-on' : null} style={s.arrow}>{go && <ScrollOn />}</GuideSpot>
    </View>
  );
}

/** the scroll icon, hopping up */
function ScrollOn() {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!ANIMATE) return;
    const a = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1000, easing: Easing.inOut(Easing.quad), useNativeDriver: true }));
    a.start();
    return () => a.stop();
  }, [v]);
  return (
    <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, -14, 0] }) }] }} accessible accessibilityLabel={tr('Scroll on')} testID="scroll-on">
      <Svg width={ARROW} height={ARROW} viewBox="0 0 24 24">
        <Path d={CHEVRONS} stroke={INK} strokeWidth={5.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Path d={CHEVRONS} stroke="#fff" strokeWidth={2.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  arrow: { height: ARROW, marginTop: 22 },
  root: { alignItems: 'center', justifyContent: 'center' },
  words: { backgroundColor: '#fff', borderRadius: 20, paddingHorizontal: 20, paddingVertical: 8, marginBottom: 14, zIndex: 1 },
  text: { fontFamily: FONT.black, fontSize: 28, lineHeight: 36, color: INK },
});
