import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MUSIC, useMusic, useSoundPrefs } from '../audio/sound';
import { colors } from '../theme';

const SHOW_MS = 3500;

/** A new song's name and author, for a moment at the top, over every screen */
export function NowPlaying() {
  const insets = useSafeAreaInsets();
  const n = useMusic((s) => s.n);
  const track = useMusic((s) => s.track);
  const on = useSoundPrefs((s) => s.music);
  const fade = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(-1);

  useEffect(() => {
    if (n === 0 || track < 0 || !on) return;
    setShown(track);
    fade.stopAnimation();
    fade.setValue(0);
    const anim = Animated.sequence([
      Animated.timing(fade, { toValue: 1, duration: 250, useNativeDriver: true }),
      Animated.delay(SHOW_MS),
      Animated.timing(fade, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [n]); // eslint-disable-line react-hooks/exhaustive-deps

  if (shown < 0) return null;
  const song = MUSIC[shown];
  return (
    <View pointerEvents="none" style={[styles.wrap, { top: insets.top + 8 }]}>
      <Animated.View
        style={[styles.pill, { opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }] }]}
        testID="now-playing"
      >
        <Text style={styles.note}>♪</Text>
        <View style={{ flexShrink: 1 }}>
          <Text style={styles.title} numberOfLines={1}>{song.title}</Text>
          <Text style={styles.author} numberOfLines={1}>{song.author}</Text>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 1000, elevation: 1000 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: '86%',
    backgroundColor: 'rgba(20,16,28,0.88)',
    borderRadius: 999,
    paddingVertical: 7,
    paddingLeft: 14,
    paddingRight: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  note: { color: colors.accent, fontSize: 20, fontWeight: '900' },
  title: { color: colors.text, fontSize: 13, fontWeight: '800' },
  author: { color: colors.textDim, fontSize: 11 },
});
