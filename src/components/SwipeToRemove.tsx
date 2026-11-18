import * as Haptics from 'expo-haptics';
import { ReactNode, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

interface Props {
  children: ReactNode;
  /** e.g. "Unfriend" / "Uninstall" */
  label: string;
  /** e.g. "+12 🧠" */
  sub?: string;
  onRemove: () => void;
  testID?: string;
}

const ACTION_W = 112;
const ND = Platform.OS !== 'web';
const haptic = (f: () => Promise<void>) => {
  if (Platform.OS !== 'web') f().catch(() => {});
};

/**
 * WhatsApp-style row: swipe left to reveal a red remove action (tap it to confirm),
 * or keep swiping past the point of no return to remove straight away.
 */
export function SwipeToRemove({ children, label, sub, onRemove, testID }: Props) {
  const x = useRef(new Animated.Value(0)).current;
  const [w, setW] = useState(320);
  const wRef = useRef(320);
  const open = useRef(false);
  const past = useRef(false);
  const removing = useRef(false);
  const lastDrag = useRef(0); // ignore the click that follows a swipe
  const cb = useRef(onRemove);
  cb.current = onRemove;

  const snap = (to: number) => {
    open.current = to !== 0;
    Animated.spring(x, { toValue: to, friction: 9, tension: 80, useNativeDriver: ND }).start();
  };
  const remove = () => {
    if (removing.current) return;
    removing.current = true;
    haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
    Animated.timing(x, { toValue: -wRef.current - 20, duration: 180, useNativeDriver: ND }).start(() => cb.current());
  };

  const pan = useMemo(
    () =>
      PanResponder.create({
        // capture: claim horizontal swipes before the row's buttons or the page's ScrollView do
        onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5 && (g.dx < 0 || open.current),
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          x.stopAnimation();
          past.current = false;
          lastDrag.current = Date.now();
        },
        onPanResponderMove: (_, g) => {
          const base = open.current ? -ACTION_W : 0;
          const v = Math.min(0, base + g.dx);
          x.setValue(v);
          const isPast = v < -wRef.current * 0.55;
          if (isPast !== past.current) {
            past.current = isPast;
            haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
          }
        },
        onPanResponderRelease: (_, g) => {
          lastDrag.current = Date.now();
          const base = open.current ? -ACTION_W : 0;
          const v = base + g.dx;
          if (v < -wRef.current * 0.55) remove();
          else if (v < -ACTION_W / 2 || g.vx < -0.6) snap(-ACTION_W);
          else snap(0);
        },
        onPanResponderTerminate: () => snap(open.current ? -ACTION_W : 0),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // past the point of no return the label slides along with the row edge
  const labelX = x.interpolate({ inputRange: [-w, -ACTION_W, 0], outputRange: [-(w - ACTION_W), 0, 0], extrapolate: 'clamp' });
  const actionOp = x.interpolate({ inputRange: [-ACTION_W / 2, -8, 0], outputRange: [1, 0.4, 0], extrapolate: 'clamp' });

  return (
    <View
      style={styles.wrap}
      onLayout={(e) => {
        setW(e.nativeEvent.layout.width);
        wRef.current = e.nativeEvent.layout.width;
      }}
    >
      <Animated.View style={[styles.action, { opacity: actionOp }]}>
        <Pressable style={styles.actionBtn} onPress={remove} testID={testID}>
          <Animated.View style={{ alignItems: 'center', transform: [{ translateX: labelX }] }}>
          <Text style={styles.icon}>🗑️</Text>
          <Text style={styles.label}>{label}</Text>
          {sub ? <Text style={styles.sub}>{sub}</Text> : null}
          </Animated.View>
        </Pressable>
      </Animated.View>
      <Animated.View style={[styles.front, { transform: [{ translateX: x }] }]} {...pan.panHandlers}>
        <Pressable style={{ flex: 1 }} onPress={() => Date.now() - lastDrag.current > 250 && open.current && snap(0)}>
          {children}
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, borderRadius: 16, overflow: 'hidden' },
  action: { ...StyleSheet.absoluteFill, backgroundColor: colors.danger, borderRadius: 16, alignItems: 'flex-end' },
  actionBtn: { width: ACTION_W, height: '100%', alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 18 },
  label: { color: '#fff', fontWeight: '900', fontSize: 13 },
  sub: { color: 'rgba(255,255,255,0.9)', fontWeight: '800', fontSize: 11 },
  front: { flex: 1 },
});
