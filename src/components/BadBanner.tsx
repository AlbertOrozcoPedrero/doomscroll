/** On a bad post, under your hand: what it does to you, sliding in as the post lands. */
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import { capital } from '../i18n';
import { getBalance } from '../game/balance';
import { BAD_POSTS, BadKind } from '../game/deck';
import { FONT, OutlinedText } from './AnimeText';
import { TypeIcon } from './Icons';

export function BadBanner({ bad, width }: { bad: BadKind; width: number }) {
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(slide, { toValue: 1, duration: 260, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }).start();
  }, [slide]);
  const text = capital(BAD_POSTS[bad].text(getBalance()));
  return (
    <Animated.View style={[styles.banner, { transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] }) }, { rotate: '-2deg' }] }]} testID="bad-banner">
      <TypeIcon type="ads" bad={bad} size={24} color="#fff" strokeWidth={2.4} />
      <OutlinedText style={styles.text} stroke={2} wrapStyle={{ flexShrink: 1 }}>{text}</OutlinedText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // wider than the screen: its tilted ends stay out of sight
  banner: { marginHorizontal: -12, paddingHorizontal: 30, paddingVertical: 9, minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: 'rgba(214,40,57,0.94)', borderTopWidth: 2.5, borderBottomWidth: 2.5, borderColor: '#fff' },
  text: { color: '#fff', fontSize: 16, lineHeight: 21, fontFamily: FONT.heavy, textAlign: 'center' },
});
