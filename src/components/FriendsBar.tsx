/**
 * Your friends as a row of story avatars, between the top bar and the feed (night). Up to the friend
 * limit, empty slots dashed. Drag an avatar to reorder: it follows your finger, hovering another one
 * swaps them, dropping inside the bar keeps the new order; let go anywhere else and it all snaps back.
 * Tap an avatar: its friend card (avatar, rarity, level, effect) in a tooltip under the bar.
 */
import { LiftShadow } from './LiftShadow';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { FriendAvatar, FriendRow } from './Friends';
import { Anchor, anchorFromPress, Popover } from './Popover';
import { HOLD_MS } from './DragSource';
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
    // where the finger is in the window (a gesture's moveX / moveY stay 0 until it moves)
    let last = { x: 0, y: 0 };
    let hold: ReturnType<typeof setTimeout> | null = null;
    const stopHold = () => {
      if (hold) clearTimeout(hold);
      hold = null;
    };
    // picked up: by moving it, or by holding it a moment (its drop zones show right away)
    const begin = () => {
      stopHold();
      dragging.current = true;
      setUp(true);
      base = xRef.current;
      haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
      Animated.spring(lift, { toValue: 1, friction: 6, useNativeDriver: false }).start();
      cb.current.onStart();
    };
    const end = (dx: number, dy: number, tap: boolean) => {
      stopHold();
      if (dragging.current) {
        dragging.current = false;
        setUp(false);
        Animated.spring(lift, { toValue: 0, friction: 6, useNativeDriver: false }).start();
        cb.current.onEnd(startX + dx, dy, last.x, last.y);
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
        last = { x: n.pageX, y: n.pageY };
        stopHold();
        hold = setTimeout(() => {
          begin();
          cb.current.onMove(startX, 0, last.x, last.y);
        }, HOLD_MS);
      },
      onPanResponderMove: (e, g) => {
        last = { x: g.moveX, y: g.moveY };
        if (!dragging.current) {
          if (Math.abs(g.dx) < DRAG_START && Math.abs(g.dy) < DRAG_START) return;
          begin();
        }
        if (!ghostRef.current) pos.setValue({ x: base + g.dx, y: g.dy });
        cb.current.onMove(startX + g.dx, g.dy, g.moveX, g.moveY);
      },
      onPanResponderRelease: (_, g) => end(g.dx, g.dy, true),
      onPanResponderTerminate: (_, g) => end(g.dx, g.dy, false),
    });
  }, [pos, lift]);
  const scale = lift.interpolate({ inputRange: [0, 1], outputRange: [1, ghost ? 1 : 1.25] });
  return (
    <Animated.View {...pan.panHandlers} style={[styles.slot, { opacity: ghost && up ? 0.3 : 1, zIndex: up ? 10 : 1, transform: [{ translateX: pos.x }, { translateY: pos.y }, { scale }] }]} testID={`bar-friend-${id}`}>
      {/* (takes no touches: the gesture's position must be the slot's) */}
      {/* in your hand (moved itself, not a ghost): its shadow under it */}
      {up && !ghost && <LiftShadow w={SIZE + 6} h={SIZE + 6} r={(SIZE + 6) / 2} dx={(SLOT - SIZE - 6) / 2 + 6} dy={(SLOT - SIZE - 6) / 2 + 12} />}
      <View pointerEvents="none">
        <FriendAvatar id={id} size={SIZE} showName={false} rarityRing />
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
          onTap={(a) => setTip((t) => (t?.id === id ? null : { id, a }))}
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
      <Popover anchor={tip?.a ?? null} onClose={() => setTip(null)} border={colors.accent2 ?? '#7c5cff'} testID={tip ? `friend-tip-${tip.id}` : undefined}>
        {tip && <FriendRow id={tip.id} style={{ backgroundColor: 'transparent', paddingVertical: 0, paddingHorizontal: 0 }} />}
      </Popover>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { alignSelf: 'flex-start', marginTop: 6 },
  slot: { position: 'absolute', left: 0, top: 0, width: SLOT, height: SLOT, alignItems: 'center', justifyContent: 'center' },
  empty: { width: SIZE + 6, height: SIZE + 6, borderRadius: (SIZE + 6) / 2, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.35)', marginLeft: (SLOT - SIZE - 6) / 2, marginTop: (SLOT - SIZE - 6) / 2 },
});
