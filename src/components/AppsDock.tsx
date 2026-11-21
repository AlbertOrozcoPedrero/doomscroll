import { AppGlyph } from './Icons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, PanResponderInstance, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { APP_MAP } from '../game/apps';
import { colors } from '../theme';
import { RarityBadge } from './Friends';

const RARITY_RING = { common: 'rgba(255,255,255,0.25)', uncommon: '#3ddc84', rare: '#4f8cff' } as const;

/** An app's icon, always with its rarity letter badge top-left (the norm for everything with a rarity). */
export function AppIcon({ id, size, showName = true, badge = true }: { id: string; size: number; showName?: boolean; badge?: boolean }) {
  const a = APP_MAP[id];
  if (!a) return null;
  return (
    <View style={{ alignItems: 'center', width: size + 16 }}>
      <View
        style={[
          styles.icon,
          { width: size, height: size, borderRadius: size * 0.24, backgroundColor: a.color, borderColor: RARITY_RING[a.rarity] },
        ]}
      >
        <AppGlyph id={id} size={size} bare />
        {badge && (
          <View style={{ position: 'absolute', left: -6, top: -6 }}>
            <RarityBadge rarity={a.rarity} size={Math.max(16, Math.round(size * 0.36))} />
          </View>
        )}
      </View>
      {showName && (
        <Text style={styles.name} numberOfLines={1}>
          {a.name}
        </Text>
      )}
    </View>
  );
}

interface Props {
  apps: string[];
  slots: number;
  width: number;
  onReorder: (order: string[]) => void;
  onPressApp?: (id: string) => void;
  selected?: string | null;
}

const haptic = () => {
  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

/**
 * Home-screen dock. Long-press any app to start "jiggle mode", then drag to rearrange.
 * Order = order of effect (left → right).
 */
export function AppsDock({ apps, slots, width, onReorder, onPressApp, selected }: Props) {
  const cellW = width / slots;
  const iconSize = Math.min(58, cellW - 18);
  const [order, setOrder] = useState(apps);
  const [editing, setEditing] = useState(false);
  const orderRef = useRef(order);
  const editingRef = useRef(editing);
  const dragging = useRef<string | null>(null);
  const xs = useRef(new Map<string, Animated.Value>()).current;
  const lifts = useRef(new Map<string, Animated.Value>()).current;
  const responders = useRef(new Map<string, PanResponderInstance>()).current;
  const jiggle = useRef(new Animated.Value(0)).current;

  editingRef.current = editing;
  // Cached responders must always call the latest callback (otherwise they'd write a stale save).
  const onReorderRef = useRef(onReorder);
  onReorderRef.current = onReorder;

  // Sync from props when not dragging.
  useEffect(() => {
    if (!dragging.current) {
      setOrder(apps);
      orderRef.current = apps;
    }
  }, [apps]);

  const xFor = (id: string) => {
    if (!xs.has(id)) xs.set(id, new Animated.Value(Math.max(0, orderRef.current.indexOf(id)) * cellW));
    return xs.get(id)!;
  };
  const liftFor = (id: string) => {
    if (!lifts.has(id)) lifts.set(id, new Animated.Value(0));
    return lifts.get(id)!;
  };

  // Slide every non-dragged icon to its slot whenever the order changes.
  useEffect(() => {
    order.forEach((id, i) => {
      if (id !== dragging.current) Animated.spring(xFor(id), { toValue: i * cellW, useNativeDriver: false, friction: 7, tension: 80 }).start();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order, cellW]);

  useEffect(() => {
    if (!editing) {
      jiggle.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(jiggle, { toValue: 1, duration: 110, easing: Easing.linear, useNativeDriver: false }),
        Animated.timing(jiggle, { toValue: -1, duration: 220, easing: Easing.linear, useNativeDriver: false }),
        Animated.timing(jiggle, { toValue: 0, duration: 110, easing: Easing.linear, useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [editing, jiggle]);

  const responderFor = (id: string) => {
    if (responders.has(id)) return responders.get(id)!;
    let startX = 0;
    const r = PanResponder.create({
      // capture so the icon's Pressable doesn't swallow the drag in jiggle mode
      onStartShouldSetPanResponderCapture: () => editingRef.current,
      onMoveShouldSetPanResponderCapture: () => editingRef.current,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        dragging.current = id;
        startX = orderRef.current.indexOf(id) * cellW;
        Animated.spring(liftFor(id), { toValue: 1, useNativeDriver: false }).start();
        haptic();
      },
      onPanResponderMove: (_, g) => {
        const x = Math.max(-cellW * 0.3, Math.min((orderRef.current.length - 0.7) * cellW, startX + g.dx));
        xFor(id).setValue(x);
        const target = Math.max(0, Math.min(orderRef.current.length - 1, Math.round(x / cellW)));
        const cur = orderRef.current.indexOf(id);
        if (target !== cur) {
          const next = orderRef.current.slice();
          next.splice(cur, 1);
          next.splice(target, 0, id);
          orderRef.current = next;
          setOrder(next);
          haptic();
        }
      },
      onPanResponderRelease: () => {
        const i = orderRef.current.indexOf(id);
        Animated.spring(xFor(id), { toValue: i * cellW, useNativeDriver: false, friction: 7 }).start();
        Animated.spring(liftFor(id), { toValue: 0, useNativeDriver: false }).start();
        dragging.current = null;
        onReorderRef.current(orderRef.current);
      },
      onPanResponderTerminate: () => {
        dragging.current = null;
        Animated.spring(liftFor(id), { toValue: 0, useNativeDriver: false }).start();
      },
    });
    responders.set(id, r);
    return r;
  };

  return (
    <View>
      <View style={[styles.dock, { width, height: iconSize + 40 }]} testID="apps-dock">
        {/* empty slots */}
        {Array.from({ length: slots }).map((_, i) => (
          <View key={`slot-${i}`} style={[styles.slot, { left: i * cellW + (cellW - iconSize) / 2, top: 8, width: iconSize, height: iconSize, borderRadius: iconSize * 0.24 }]} />
        ))}
        {order.map((id, i) => {
          const x = xFor(id);
          const lift = liftFor(id);
          const rotate = jiggle.interpolate({ inputRange: [-1, 1], outputRange: i % 2 ? ['2.5deg', '-2.5deg'] : ['-2.5deg', '2.5deg'] });
          return (
            <Animated.View
              key={id}
              {...responderFor(id).panHandlers}
              style={[
                styles.cell,
                {
                  width: cellW,
                  zIndex: dragging.current === id ? 10 : 1,
                  transform: [
                    { translateX: x },
                    { translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) },
                    { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] }) },
                    { rotate: editing ? rotate : '0deg' },
                  ],
                },
              ]}
              testID={`dock-app-${id}`}
            >
              <Pressable
                onLongPress={() => {
                  setEditing(true);
                  haptic();
                }}
                delayLongPress={300}
                onPress={() => !editing && onPressApp?.(id)}
                style={[selected === id && !editing && styles.selected]}
              >
                <AppIcon id={id} size={iconSize} />
              </Pressable>
              <Text style={styles.order}>{i + 1}</Text>
            </Animated.View>
          );
        })}
      </View>
      <View style={styles.footer}>
        {editing ? (
          <Pressable onPress={() => setEditing(false)} style={styles.doneBtn} testID="dock-done">
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
        ) : (
          <Text style={styles.hint}>{apps.length ? 'Long-press to rearrange · apps apply 1 → 5' : 'No apps yet: install promoted apps from your feed'}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'relative', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 26 },
  slot: { position: 'absolute', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.15)', borderStyle: 'dashed' },
  cell: { position: 'absolute', top: 8, alignItems: 'center' },
  icon: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } },
  name: { color: '#fff', fontSize: 10, fontWeight: '700', marginTop: 4 },
  order: { position: 'absolute', top: -6, right: 6, color: 'rgba(255,255,255,0.5)', fontSize: 10, fontWeight: '900' },
  selected: { transform: [{ scale: 1.06 }] },
  footer: { alignItems: 'center', marginTop: 8, minHeight: 30, justifyContent: 'center' },
  hint: { color: colors.textDim, fontSize: 12 },
  doneBtn: { backgroundColor: colors.accent2, paddingHorizontal: 18, paddingVertical: 6, borderRadius: 14 },
  doneText: { color: '#fff', fontWeight: '800' },
});
