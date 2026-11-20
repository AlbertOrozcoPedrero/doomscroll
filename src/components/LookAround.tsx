/**
 * Looking around mid-night (swipe left / right on the feed): the phone drops to a bottom corner and you see
 * where you are. Shows the location and its effects; "Back to DoomScroll", tapping the phone or swiping
 * sideways again brings the phone back up.
 */
import { useEffect, useMemo, useRef } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { LocationDef } from '../game/locations';
import { colors } from '../theme';
import { RichText } from './Chips';
import { Icon } from './Icons';

interface Props {
  location: LocationDef;
  /** The side the phone went to */
  side: 'left' | 'right';
  width: number;
  height: number;
  onBack: () => void;
}

export function LookAround({ location, side, width: W, height: H, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 320, delay: 150, useNativeDriver: true }).start();
  }, [fade]);
  // any sideways swipe brings the phone back
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) > W * 0.15 || Math.abs(g.vx) > 0.5) onBack();
        },
      }),
    [W, onBack],
  );
  // where the lowered phone sits (BedroomStage: scale 0.42, centre moved 0.3·W sideways and 0.37·H down)
  const phoneW = W * 0.42;
  const phoneH = H * 0.42;
  const phoneCx = W / 2 + (side === 'left' ? -1 : 1) * W * 0.3;
  const phoneCy = H / 2 + H * 0.37;
  const effects = location.mutations;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]} {...pan.panHandlers} testID="look-around">
      <View style={[styles.card, { marginTop: insets.top + 18 }]}>
        <Text style={styles.kicker}>YOU ARE IN</Text>
        <Text style={styles.name}>{location.name}</Text>
        <Text style={styles.blurb}>{location.blurb}</Text>
        <View style={styles.sep} />
        {effects.length ? (
          effects.map((m) => (
            <View key={m.id} style={styles.effect}>
              <Text style={styles.bullet}>•</Text>
              <RichText text={m.description} size={14} />
            </View>
          ))
        ) : (
          <Text style={styles.none} testID="look-no-effects">
            No effects here: standard rules.
          </Text>
        )}
      </View>
      {/* tap the phone to pick it back up */}
      <Pressable onPress={onBack} style={{ position: 'absolute', left: phoneCx - phoneW / 2, top: phoneCy - phoneH / 2, width: phoneW, height: phoneH }} testID="look-phone" />
      <Pressable
        onPress={onBack}
        style={({ pressed }) => [styles.back, { bottom: insets.bottom + 22, [side === 'left' ? 'right' : 'left']: 20, maxWidth: W * 0.5 }, pressed && { opacity: 0.8 }]}
        testID="look-back"
      >
        <Icon name="phone" size={18} color="#fff" shadow={false} />
        <Text style={styles.backText}>Back to DoomScroll</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 20, backgroundColor: 'rgba(14,12,24,0.72)', borderRadius: 20, padding: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', gap: 4 },
  kicker: { color: colors.textDim, fontWeight: '900', fontSize: 11, letterSpacing: 2 },
  name: { color: colors.text, fontWeight: '900', fontSize: 24 },
  blurb: { color: '#d8d4ee', fontSize: 14 },
  sep: { height: 1, backgroundColor: 'rgba(255,255,255,0.12)', marginVertical: 8 },
  effect: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  bullet: { color: colors.text, fontSize: 14, lineHeight: 20 },
  none: { color: colors.textDim, fontSize: 14, fontStyle: 'italic' },
  back: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.accent, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 14 },
  backText: { color: '#fff', fontWeight: '900', fontSize: 15 },
});
