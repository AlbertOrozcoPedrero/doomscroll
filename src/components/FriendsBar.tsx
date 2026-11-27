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
import { Anchor, anchorFromPress } from './Popover';
import { colors } from '../theme';

const SIZE = 36; // avatar
const SLOT = SIZE + 10; // avatar + ring + gap (6 friends + the items switch fit a 375 pt screen)
const DRAG_START = 6;
const haptic = (f: () => Promise<void>) => {
  if (Platform.OS !== 'web') f().catch(() => {});
};


/**
 * Positions come from the gesture itself (where in the bar it started + how far it moved), never from
 * measuring views: on iOS a measure misses native-driven animations (the phone sliding in), so it lies.
 */
function Avatar({
  id, x, ghost, onTap, onStart, onMove, onEnd,
}: {
  id: string; x: number;
  /** a ghost follows the finger (state/drag.ts → DragGhost): this one stays in its slot, dimmed */
  ghost?: boolean;
  onTap: (a: Anchor) => void; onStart: () => void;
  /** where the finger is: along the bar / from its middle, and in the window */
  onMove: (barX: number, dy: number, pageX: number, pageY: number) => void; onEnd: (barX: number, dy: number, pageX: number, pageY: number) => void;
}) {
  const pos = useRef(new Animated.ValueXY({ x, y: 0 })).current;
  const lift = useRef(new Animated.Value(0)).current;
  const dragging = useRef(false);
  const [up, setUp] = useState(false);
  const xRef = useRef(x);
  xRef.current = x;
  // a new place (a swap, a drop, a cancel): glide there, unless it's in your hand
  useEffect(() => {
    if (dragging.current && !ghost) return;
    Animated.spring(pos, { toValue: { x, y: 0 }, friction: 7, tension: 80, useNativeDriver: false }).start();
  }, [x, pos, ghost]);
  const cb = useRef({ onTap, onStart, onMove, onEnd });
  cb.current = { onTap, onStart, onMove, onEnd };
  const ghostRef = useRef(ghost);
  ghostRef.current = ghost;
  const pan = useMemo(() => {
    let base = 0;
    // where in the bar the finger went down (the avatar's slot + where on the avatar)
    let startX = 0;
    let anchor: Anchor = { x: 0, y: 0, w: SLOT, h: SLOT };
    const end = (dx: number, dy: number, tap: boolean, pageX = 0, pageY = 0) => {
      if (dragging.current) {
        dragging.current = false;
        setUp(false);
        Animated.spring(lift, { toValue: 0, friction: 6, useNativeDriver: false }).start();
        cb.current.onEnd(startX + dx, dy, pageX, pageY);
        Animated.spring(pos, { toValue: { x: xRef.current, y: 0 }, friction: 7, tension: 80, useNativeDriver: false }).start();
      } else if (tap) cb.current.onTap(anchor);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => !dragging.current,
      onPanResponderGrant: (e) => {
        const n = e.nativeEvent;
        startX = xRef.current + (n.locationX ?? SLOT / 2);
        anchor = anchorFromPress(e, { w: SLOT, h: SLOT });
      },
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
        if (!ghostRef.current) pos.setValue({ x: base + g.dx, y: g.dy });
        cb.current.onMove(startX + g.dx, g.dy, g.moveX, g.moveY);
      },
      onPanResponderRelease: (_, g) => end(g.dx, g.dy, true, g.moveX, g.moveY),
      onPanResponderTerminate: (_, g) => end(g.dx, g.dy, false, g.moveX, g.moveY),
    });
  }, [pos, lift]);
  const scale = lift.interpolate({ inputRange: [0, 1], outputRange: [1, ghost ? 1 : 1.25] });
  return (
    <Animated.View {...pan.panHandlers} style={[styles.slot, { opacity: ghost && up ? 0.3 : 1, zIndex: up ? 10 : 1, transform: [{ translateX: pos.x }, { translateY: pos.y }, { scale }] }]} testID={`bar-friend-${id}`}>
      {/* (takes no touches: the gesture's position must be the slot's) */}
      <View pointerEvents="none">
        <FriendAvatar id={id} size={SIZE} showName={false} />
      </View>
    </Animated.View>
  );
}

/**
 * `onDrag` / `onDrop`: where a dragged friend is (bar coordinates: x along the bar, y from the bar's middle),
 * for drop zones outside the bar (Sell). `onDrop` returns true when it took the friend (no snapping back).
 */
export function FriendsBar({
  friends,
  slots,
  onReorder,
  onDrag,
  onDrop,
  ghost,
}: {
  friends: string[];
  slots: number;
  onReorder: (order: string[]) => void;
  onDrag?: (id: string | null, x: number, y: number, pageX?: number, pageY?: number) => void;
  onDrop?: (id: string, x: number, y: number, pageX?: number, pageY?: number) => boolean;
  /** the screen draws what you drag (DragGhost): avatars stay in their slots */
  ghost?: boolean;
}) {
  const [order, setOrder] = useState(friends);
  const [tip, setTip] = useState<{ id: string; a: Anchor } | null>(null);
  const dragId = useRef<string | null>(null);
  /** the avatar in your hand: its place in the bar shows a dashed ring while it's away */
  const [held, setHeld] = useState<string | null>(null);
  const before = useRef<string[]>(friends);

  // the save changed (a new friend, an unfriend, another screen's reorder): follow it, unless mid-drag
  useEffect(() => {
    if (!dragId.current) setOrder(friends);
  }, [friends]);
  const shown = Math.max(order.length, Math.min(slots, 6));
  // inside the bar: along it, and not much above / below it (a little slack: the bar is thin)
  const inside = (barX: number, dy: number) => barX >= 0 && barX <= shown * SLOT && Math.abs(dy) <= SLOT * 0.8;
  return (
    <View style={[styles.bar, { height: SLOT, width: shown * SLOT }]} testID="friends-bar">
      {/* dashed rings: every free slot, and the place of the avatar you're dragging */}
      {Array.from({ length: shown }, (_, i) => i)
        .filter((i) => i >= order.length || order[i] === held)
        .map((i) => (
          <View key={`empty-${i}`} style={[styles.slot, styles.empty, { transform: [{ translateX: i * SLOT }] }]} testID={`bar-empty-${i}`} />
        ))}
      {order.map((id) => (
        <Avatar
          key={id}
          id={id}
          x={order.indexOf(id) * SLOT}
          ghost={ghost}
          onTap={(a) => setTip({ id, a })}
          onStart={() => {
            dragId.current = id;
            setHeld(id);
            before.current = order;
          }}
          onMove={(barX, dy, pageX, pageY) => {
            onDrag?.(id, barX, dy, pageX, pageY);
            if (!inside(barX, dy)) return;
            // hovering another avatar: swap (it slides into the empty place)
            const at = Math.max(0, Math.min(order.length - 1, Math.floor(barX / SLOT)));
            const from = order.indexOf(id);
            if (at === from) return;
            const next = order.slice();
            [next[from], next[at]] = [next[at], next[from]];
            haptic(() => Haptics.selectionAsync());
            setOrder(next);
          }}
          onEnd={(barX, dy, pageX, pageY) => {
            dragId.current = null;
            setHeld(null);
            if (inside(barX, dy)) {
              if (order.join() !== before.current.join()) onReorder(order);
            } else {
              setOrder(before.current); // dropped outside the bar: back in place, unless a drop zone took it (Sell)
              onDrop?.(id, barX, dy, pageX, pageY);
            }
            // the drag is over (after the drop: a drop zone gets it first)
            onDrag?.(null, 0, 0);
          }}
        />
      ))}
      {tip && (
        <Modal transparent visible animationType="fade" onRequestClose={() => setTip(null)}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setTip(null)} testID="friend-tip-close">
            <View style={[styles.tip, { top: tip.a.y + tip.a.h + 10 }]} testID={`friend-tip-${tip.id}`}>
              <View style={[styles.arrow, { left: Math.max(14, tip.a.x + tip.a.w / 2 - 16 - 7) }]} />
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
