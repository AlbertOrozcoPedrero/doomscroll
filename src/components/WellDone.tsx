/** The target is beaten: your character's sticker pops up and says so, before the feed moves on to what it paid */
import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';
import { FONT, INK } from './AnimeText';
import { Chibi } from './Character';
import { sticker } from './Sticker';

/** how long it stays */
export const WELL_DONE_MS = 1400;

export function WellDone({ id }: { id: string }) {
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
        <Animated.Text style={s.text}>Well done!</Animated.Text>
      </Animated.View>
      <Animated.View style={{ transform: [{ scale: who }] }}>
        <Chibi id={id} mood="win" height={Math.min(300, Math.round(H * 0.36))} />
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { alignItems: 'center', justifyContent: 'center' },
  words: { backgroundColor: '#fff', borderRadius: 20, paddingHorizontal: 20, paddingVertical: 8, marginBottom: 14, zIndex: 1 },
  text: { fontFamily: FONT.black, fontSize: 28, lineHeight: 36, color: INK },
});
