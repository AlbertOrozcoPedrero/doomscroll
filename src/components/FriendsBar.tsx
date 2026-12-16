/**
 * The friends bar on the night screen, under the sleep bar: your friends in a row, each a round avatar with a
 * white border (like the cards), then the empty slots, dashed. Bar order is the order they fire in (left to right).
 *   tap      a popover under the bar with what it does (tap it again, or wait, to close it)
 *   drag     slide an avatar sideways to move it; the others make room; letting go saves the new order
 *   fires    when a friend fires in a hand's scoring, its avatar bounces and glows (state/friendPulse)
 * Avatars are emoji stand-ins for now (friends.ts `placeholderArt`): each friend gets an anime profile picture later.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { BASE } from '../game/balance';
import { FRIEND_MAP, friendHandle, friendText } from '../game/friends';
import { useFriendPulse } from '../state/friendPulse';
import { RichText } from './Chips';
import { RarityBadge } from './RarityBadge';

export const MAX_FRIENDS = BASE.friends.slots;
/** an avatar's diameter */
export const FRIEND_SIZE = 44;
const GAP = 10;
/** one avatar plus its gap: how far a drag moves to pass a neighbour */
const STEP = FRIEND_SIZE + GAP;
/** finger movement under this is a tap */
const TAP_SLOP = 6;
const POPOVER_MS = 5000;

/** Where an avatar dragged `dx` from slot `from` lands, among `n` friends */
export const dragTarget = (from: number, dx: number, n: number) => Math.max(0, Math.min(n - 1, from + Math.round(dx / STEP)));

/** The order while dragging: `from` moved to `to` */
export function moved<T>(list: T[], from: number, to: number): T[] {
  if (from === to) return list;
  const next = [...list];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
}

interface Props {
  friends?: string[];
  slots?: number;
  /** a friend was dragged from one slot to another (save the new order) */
  onMove?: (from: number, to: number) => void;
}

export function FriendsBar({ friends = [], slots = MAX_FRIENDS, onMove }: Props) {
  const known = friends.filter((id) => FRIEND_MAP[id]).slice(0, slots);
  const [open, setOpen] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ from: number; dx: number } | null>(null);

  // the popover closes on its own
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setOpen(null), POPOVER_MS);
    return () => clearTimeout(t);
  }, [open]);
  // a friend that left (sold) takes its popover with it
  useEffect(() => {
    if (open && !known.includes(open)) setOpen(null);
  }, [open, known]);

  const target = drag ? dragTarget(drag.from, drag.dx, known.length) : null;
  const order = drag && target !== null ? moved(known, drag.from, target) : known;
  const info = open ? FRIEND_MAP[open] : null;

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.row} pointerEvents="box-none" testID="friends-bar">
        {order.map((id) => {
          const index = known.indexOf(id);
          const dragging = drag?.from === index;
          return (
            <Avatar
              key={id}
              id={id}
              index={index}
              open={open === id}
              // the dragged one stays under the finger while the others shift
              shift={dragging && target !== null ? drag!.dx - (target - drag!.from) * STEP : 0}
              lifted={dragging}
              onTap={() => setOpen((o) => (o === id ? null : id))}
              onDrag={(dx) => setDrag({ from: index, dx })}
              onDrop={(dx) => {
                const to = dragTarget(index, dx, known.length);
                setDrag(null);
                if (to !== index) onMove?.(index, to);
              }}
            />
          );
        })}
        {Array.from({ length: Math.max(0, slots - known.length) }, (_, i) => (
          <View key={`empty-${i}`} style={styles.slot} testID={`friend-slot-${known.length + i}`} />
        ))}
      </View>
      {info && (
        <Pressable onPress={() => setOpen(null)} style={styles.popover} testID={`friend-info-${info.id}`}>
          <Text style={styles.popEmoji}>{info.emoji}</Text>
          <View style={{ flex: 1, gap: 3 }}>
            <View style={styles.popHead}>
              <Text style={styles.popName} numberOfLines={1}>
                {friendHandle(info)}
              </Text>
              <RarityBadge rarity={info.rarity} size={16} />
            </View>
            <RichText text={friendText(info)} size={13} />
          </View>
        </Pressable>
      )}
    </View>
  );
}

/** One friend: tap for the popover, drag sideways to move it; bounces when it fires */
function Avatar({ id, index, open, shift, lifted, onTap, onDrag, onDrop }: { id: string; index: number; open: boolean; shift: number; lifted: boolean; onTap: () => void; onDrag: (dx: number) => void; onDrop: (dx: number) => void }) {
  const f = FRIEND_MAP[id];
  // the latest callbacks (the responder is made once)
  const cb = useRef({ onTap, onDrag, onDrop });
  cb.current = { onTap, onDrag, onDrop };
  const moving = useRef(false);
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > TAP_SLOP,
      // once it's moving, the feed doesn't get to steal the finger
      onPanResponderTerminationRequest: () => !moving.current,
      onPanResponderGrant: () => {
        moving.current = false;
      },
      onPanResponderMove: (_e, g) => {
        if (!moving.current && Math.abs(g.dx) <= TAP_SLOP) return;
        moving.current = true;
        cb.current.onDrag(g.dx);
      },
      onPanResponderRelease: (_e, g) => {
        if (moving.current) cb.current.onDrop(g.dx);
        else if (Math.abs(g.dy) <= TAP_SLOP) cb.current.onTap();
        moving.current = false;
      },
      onPanResponderTerminate: () => {
        if (moving.current) cb.current.onDrop(0);
        moving.current = false;
      },
    }),
  ).current;

  // fires: a bounce and a glow ring
  const fired = useFriendPulse((s) => s.count[id] ?? 0);
  const pop = useRef(new Animated.Value(0)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    pop.setValue(0);
    Animated.timing(pop, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [fired, pop]);
  const scale = pop.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 1.35, 1] });
  const ring = pop.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] });

  return (
    <Animated.View
      {...pan.panHandlers}
      onAccessibilityTap={onTap}
      accessible
      accessibilityRole="button"
      accessibilityLabel={friendHandle(f)}
      testID={`friend-${id}`}
      style={[styles.slot, styles.filled, open && styles.open, lifted && styles.lifted, { zIndex: lifted ? 2 : 1, transform: [{ translateX: shift }, { scale: lifted ? 1.12 : scale }] }]}
    >
      <Animated.View pointerEvents="none" style={[styles.glow, { opacity: ring }]} testID={`friend-glow-${index}`} />
      <Text style={styles.emoji}>{f.emoji}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 8, zIndex: 5 },
  row: { flexDirection: 'row', justifyContent: 'center', gap: GAP },
  slot: { width: FRIEND_SIZE, height: FRIEND_SIZE, borderRadius: FRIEND_SIZE / 2, borderWidth: 2.5, borderColor: 'rgba(255,255,255,0.55)', borderStyle: 'dashed', backgroundColor: 'rgba(14,10,28,0.35)', alignItems: 'center', justifyContent: 'center' },
  filled: { borderStyle: 'solid', borderColor: '#ffffff', backgroundColor: 'rgba(40,28,80,0.9)' },
  open: { borderColor: '#ffcc33' },
  lifted: { shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 8 },
  glow: { position: 'absolute', top: -7, left: -7, right: -7, bottom: -7, borderRadius: (FRIEND_SIZE + 14) / 2, borderWidth: 3, borderColor: '#ffe066', backgroundColor: 'rgba(255,224,102,0.18)' },
  emoji: { fontSize: 22 },
  popover: {
    position: 'absolute', top: FRIEND_SIZE + 8, alignSelf: 'center', width: 280,
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 14,
    backgroundColor: 'rgba(20,14,40,0.96)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.25)',
  },
  popEmoji: { fontSize: 28 },
  popHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  popName: { color: '#fff', fontWeight: '800', fontSize: 15, flexShrink: 1 },
});
