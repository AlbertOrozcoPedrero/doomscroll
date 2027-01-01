/** On a bad post, under your hand: what it does to you, sliding in as the post lands. */
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { capital } from '../i18n';
import { getBalance } from '../game/balance';
import { BAD_POSTS, BadKind } from '../game/deck';
import { RichText } from './Chips';
import { TypeIcon } from './Icons';

export function BadBanner({ bad, width }: { bad: BadKind; width: number }) {
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(slide, { toValue: 1, duration: 260, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }).start();
  }, [slide]);
  const text = capital(BAD_POSTS[bad].text(getBalance()));
  // (without its [icon:] marks) more than two lines: smaller, and clear of the buttons on the right
  const long = text.replace(/\[\w+:|\]/g, '').length > 50;
  return (
    <Animated.View style={[styles.banner, long && styles.long, { transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] }) }, { rotate: '-2deg' }] }]} testID="bad-banner">
      <View style={styles.icon}>
        <TypeIcon type="ads" bad={bad} size={24} color="#fff" strokeWidth={2.4} />
      </View>
      <View style={styles.text}>
        <RichText text={text} size={long ? 14 : 16} buttonColor="#fff" center />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  icon: { flexShrink: 0 },
  text: { flexShrink: 1 },
  long: { paddingRight: 72 },
  // wider than the screen: its tilted ends stay out of sight
  banner: { marginHorizontal: -12, paddingHorizontal: 30, paddingVertical: 9, minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: 'rgba(214,40,57,0.94)', borderTopWidth: 2.5, borderBottomWidth: 2.5, borderColor: '#fff' },
});
