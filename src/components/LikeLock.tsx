/**
 * Rage bait: a lock snaps onto the like button, shakes each time you try to like the post (`tries`), and breaks open on
 * the first good post you can like again. Every post has its own button: `was` says the lock was on the one before.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import Svg, { Path } from 'react-native-svg';
import { INK } from './AnimeText';

const SIZE = 19;
const buzz = (style: Haptics.ImpactFeedbackStyle) => Platform.OS !== 'web' && Haptics.impactAsync(style).catch(() => {});

export function LikeLock({ on, was, tries }: { on: boolean; was: boolean; tries: number }) {
  // (it stays a moment after it's over: it breaks)
  const [there, setThere] = useState(on || was);
  const snap = useRef(new Animated.Value(was ? 1 : 0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const broken = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (on) {
      setThere(true);
      broken.setValue(0);
      if (was) return;
      snap.setValue(0);
      Animated.timing(snap, { toValue: 1, duration: 260, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(({ finished }) => finished && buzz(Haptics.ImpactFeedbackStyle.Heavy));
      return;
    }
    if (!there) return;
    let alive = true;
    buzz(Haptics.ImpactFeedbackStyle.Medium);
    Animated.timing(broken, { toValue: 1, duration: 620, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => alive && setThere(false));
    return () => {
      alive = false;
    };
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  const tried = useRef(tries);
  useEffect(() => {
    if (tried.current === tries) return;
    tried.current = tries;
    buzz(Haptics.ImpactFeedbackStyle.Light);
    shake.setValue(0);
    Animated.timing(shake, { toValue: 1, duration: 380, easing: Easing.linear, useNativeDriver: true }).start();
  }, [tries, shake]);
  if (!there) return null;
  const go = (from: number, to: number) => broken.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  const turn = (to: number) => broken.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${to}deg`] });
  const fade = broken.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1, 0] });
  return (
    <Animated.View
      pointerEvents="none"
      testID="like-lock"
      style={[styles.lock, {
        opacity: snap.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
        transform: [
          { translateX: shake.interpolate({ inputRange: [0, 0.15, 0.35, 0.55, 0.75, 1], outputRange: [0, -5, 5, -4, 3, 0] }) },
          { scale: snap.interpolate({ inputRange: [0, 1], outputRange: [3.2, 1] }) },
          { rotate: shake.interpolate({ inputRange: [0, 0.15, 0.35, 0.55, 0.75, 1], outputRange: ['0deg', '-16deg', '16deg', '-10deg', '6deg', '0deg'] }) },
        ],
      }]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade, transform: [{ translateX: go(0, -12) }, { translateY: go(0, 26) }, { rotate: turn(-80) }] }]}>
        <Svg width={SIZE} height={SIZE} viewBox="0 0 24 24">
          <Path d="M9 14V10a4.5 4.5 0 0 1 9 0V14" fill="none" stroke="#000" strokeOpacity={0.35} strokeWidth={6} />
          <Path d="M7.5 11.500V7.500a4.5 4.5 0 0 1 9 0V11.5" fill="none" stroke={INK} strokeWidth={6} />
          <Path d="M7.5 11.500V7.500a4.5 4.5 0 0 1 9 0V11.5" fill="none" stroke="#fff" strokeWidth={2.6} />
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade, transform: [{ translateX: go(0, 9) }, { translateY: go(0, 38) }, { rotate: turn(55) }] }]}>
        <Svg width={SIZE} height={SIZE} viewBox="0 0 24 24">
          <Path d="M6.5 13.5h14v10h-14z" fill="#000" fillOpacity={0.35} />
          <Path d="M5 11h14v10H5z" fill="#ffd23f" stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />
          <Path d="M12 14.500v3" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ lock: { position: 'absolute', right: -8, top: -8, width: SIZE, height: SIZE } });
