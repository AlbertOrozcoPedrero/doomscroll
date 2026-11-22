/**
 * Your friends as a row of story avatars, between the top bar and the feed (night). Up to the friend
 * limit, empty slots dashed. Drag an avatar to reorder: it follows your finger, hovering another one
 * swaps them, dropping inside the bar keeps the new order; let go anywhere else and it all snaps back.
 * Tap an avatar: its friend card (avatar, rarity, level, effect) in a tooltip under the bar.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Modal, PanResponder, Platform, Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { FriendAvatar, FriendRow } from './Friends';
import { colors } from '../theme';

const SIZE = 36; // avatar
const SLOT = SIZE + 16; // avatar + ring + gap
const DRAG_START = 6;
const haptic = (f: () => Promise<void>) => {
  if (Platform.OS !== 'web') f().catch(() => {});
};

type Rect = { x: number; y: number; w: number; h: number };

function Avatar({
  id, x, onTap, onStart, onMove, onEnd,
}: {
  id: string; x: number;
  onTap: () => void; onStart: () => void; onMove: (dx: number, dy: number, pageX: number, pageY: number) => void; onEnd: (pageX: number, pageY: number) => void;
}) {
  const pos = useRef(new Animated.ValueXY({ x, y: 0 })).current;
  const lift = useRef(new Animated.Value(0)).current;
  const dragging = useRef(false);
  const [up, setUp] = useState(false);
  const xRef = useRef(x);
  xRef.current = x;
  // a new place (a swap, a drop, a cancel): glide there, unless it's in your hand
  useEffect(() => {
    if (dragging.current) return;
    Animated.spring(pos, { toValue: { x, y: 0 }, friction: 7, tension: 80, useNativeDriver: false }).start();
  }, [x, pos]);
  const cb = useRef({ onTap, onStart, onMove, onEnd });
  cb.current = { onTap, onStart, onMove, onEnd };
  const pan = useMemo(() => {
    let base = 0;
    const end = (pageX: number, pageY: number, tap: boolean) => {
      if (dragging.current) {
        dragging.current = false;
        setUp(false);
        Animated.spring(lift, { toValue: 0, friction: 6, useNativeDriver: false }).start();
        cb.current.onEnd(pageX, pageY);
        Animated.spring(pos, { toValue: { x: xRef.current, y: 0 }, friction: 7, tension: 80, useNativeDriver: false }).start();
      } else if (tap) cb.current.onTap();
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => !dragging.current,
      onPanResponderMove: (e, g) => {
        if (!dragging.current) {
          if (Math.abs(g.dx) < DRAG_START && Math.abs(g.dy) < DRAG_START) return;
          dragging.current = true;
          setUp(true);
          base = xRef.current;
          haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
          Animated.spring(lift, { toValue: 1, friction: 6, useNativeDriver: false }).start();
          cb.current.onStart();
        }
        pos.setValue({ x: base + g.dx, y: g.dy });
        cb.current.onMove(g.dx, g.dy, e.nativeEvent.pageX, e.nativeEvent.pageY);
      },
      onPanResponderRelease: (e) => end(e.nativeEvent.pageX, e.nativeEvent.pageY, true),
      onPanResponderTerminate: (e) => end(e.nativeEvent.pageX, e.nativeEvent.pageY, false),
    });
  }, [pos, lift]);
  const scale = lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.25] });
  return (
    <Animated.View {...pan.panHandlers} style={[styles.slot, { zIndex: up ? 10 : 1, transform: [{ translateX: pos.x }, { translateY: pos.y }, { scale }] }]} testID={`bar-friend-${id}`}>
      <FriendAvatar id={id} size={SIZE} showName={false} />
    </Animated.View>
  );
}

export function FriendsBar({ friends, slots, onReorder }: { friends: string[]; slots: number; onReorder: (order: string[]) => void }) {
  const [order, setOrder] = useState(friends);
  const [tip, setTip] = useState<{ id: string; x: number; y: number } | null>(null);
  const dragId = useRef<string | null>(null);
  const before = useRef<string[]>(friends);
  const barRef = useRef<React.ComponentRef<typeof View>>(null);
  const bar = useRef<Rect | null>(null);
  // the save changed (a new friend, an unfriend, another screen's reorder): follow it, unless mid-drag
  useEffect(() => {
    if (!dragId.current) setOrder(friends);
  }, [friends]);
  const shown = Math.max(order.length, Math.min(slots, 5));
  const measure = () => barRef.current?.measureInWindow((x, y, w, h) => (bar.current = { x, y, w, h }));
  const inside = (px: number, py: number) => {
    const r = bar.current;
    // a little slack above and below: the bar is thin
    return !!r && px >= r.x && px <= r.x + r.w && py >= r.y - 16 && py <= r.y + r.h + 16;
  };
  return (
    <View ref={barRef} collapsable={false} onLayout={measure} style={[styles.bar, { height: SLOT, width: shown * SLOT }]} testID="friends-bar">
      {/* empty slots: dashed rings */}
      {Array.from({ length: Math.max(0, shown - order.length) }, (_, i) => (
        <View key={`empty-${i}`} style={[styles.slot, styles.empty, { transform: [{ translateX: (order.length + i) * SLOT }] }]} />
      ))}
      {order.map((id) => (
        <Avatar
          key={id}
          id={id}
          x={order.indexOf(id) * SLOT}
          onTap={() =>
            barRef.current?.measureInWindow((bx, by) => setTip({ id, x: bx + order.indexOf(id) * SLOT + SLOT / 2, y: by + SLOT }))
          }
          onStart={() => {
            measure();
            dragId.current = id;
            before.current = order;
          }}
          onMove={(_, __, px, py) => {
            const r = bar.current;
            if (!r || !inside(px, py)) return;
            // hovering another avatar: swap (it slides into the empty place)
            const at = Math.max(0, Math.min(order.length - 1, Math.floor((px - r.x) / SLOT)));
            const from = order.indexOf(id);
            if (at === from) return;
            const next = order.slice();
            [next[from], next[at]] = [next[at], next[from]];
            haptic(() => Haptics.selectionAsync());
            setOrder(next);
          }}
          onEnd={(px, py) => {
            dragId.current = null;
            if (inside(px, py)) {
              if (order.join() !== before.current.join()) onReorder(order);
            } else setOrder(before.current); // dropped outside the bar: cancel
          }}
        />
      ))}
      {tip && (
        <Modal transparent visible animationType="fade" onRequestClose={() => setTip(null)}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setTip(null)} testID="friend-tip-close">
            <View style={[styles.tip, { top: tip.y + 10 }]} testID={`friend-tip-${tip.id}`}>
              <View style={[styles.arrow, { left: Math.max(14, tip.x - 16 - 7) }]} />
              <FriendRow id={tip.id} style={{ backgroundColor: 'transparent', paddingVertical: 0, paddingHorizontal: 0 }} />
            </View>
          </Pressable>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tip: { position: 'absolute', left: 16, right: 16, backgroundColor: 'rgba(16,14,28,0.97)', borderRadius: 14, padding: 12, borderWidth: 1.5, borderColor: colors.accent2 ?? '#7c5cff' },
  arrow: { position: 'absolute', top: -7, width: 14, height: 14, backgroundColor: 'rgba(16,14,28,0.97)', borderLeftWidth: 1.5, borderTopWidth: 1.5, borderColor: colors.accent2 ?? '#7c5cff', transform: [{ rotate: '45deg' }] },
  bar: { alignSelf: 'flex-start', marginTop: 6 },
  slot: { position: 'absolute', left: 0, top: 0, width: SLOT, height: SLOT, alignItems: 'center', justifyContent: 'center' },
  empty: { width: SIZE + 6, height: SIZE + 6, borderRadius: (SIZE + 6) / 2, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.35)', marginLeft: (SLOT - SIZE - 6) / 2, marginTop: (SLOT - SIZE - 6) / 2 },
});
