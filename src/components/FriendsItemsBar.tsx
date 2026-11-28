/**
 * The bar under the HUD at night: your friends, or your items, with a switch button.
 *   Friends showing: the switch (bag icon) sits static at the right end of the bar.
 *   Tap it: it slides to the left end, the friends slide out to the left and your items slide in after it;
 *   the switch now shows the friends icon. Tap again: back the other way. A quick slide (~220 ms, native driver).
 * The items: one per slot (3), the free ones as dashed rounded squares (like the friends' dashed rings).
 * Tap an item: its card (name, rarity, what it does) with Use.
 * Drag and drop (Balatro): while you drag a friend or an item, drop zones show under the bar: SELL (+clout)
 * and, for items, USE. Drop it there to sell / use it; anywhere else it goes back. Friends still reorder by
 * dragging along the bar. While a feed item's pick is open only selling works (`canUse` false).
 */
import { LiftShadow } from './LiftShadow';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Modal, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { FriendsBar } from './FriendsBar';
import { Anchor, measureOrNull, Popover } from './Popover';
import { ItemRow } from './DetailRows';
import { DragPayload, useDrag } from '../state/drag';
import { HOLD_MS } from './DragSource';
import { CARD_RATIO, GameCard, itemCard } from './GameCard';
import { Icon, IconText } from './Icons';
import { RarityChip, RichText } from './Chips';
import { itemInfo } from '../game/items';
import { colors } from '../theme';

const SIZE = 36;
const SLOT = SIZE + 10; // same as FriendsBar
/** an item in the bar: a mini card (the same card as in the shop / a pack), as tall as a friend's ring */
const MINI_W = Math.round((SIZE + 6) / CARD_RATIO);
const SLIDE_MS = 220;
/** drop zones, in bar coordinates measured down from the bar's middle */
const ZONE_TOP = SLOT * 0.9;
const ZONE_H = 120;
const DRAG_START = 6;

type Zone = 'use' | 'sell';
type Drag = { kind: 'friend'; id: string } | { kind: 'item'; index: number };

/** One item tile: tap for its card, drag to the drop zones */
function DraggableItem({ itemKey, x, ghost, onTap, onMove, onEnd, testID }: { itemKey: string; x: number; ghost?: boolean; onTap: (anchor: Anchor | null) => void; onMove: (x: number, y: number, pageX: number, pageY: number) => void; onEnd: (x: number, y: number, pageX: number, pageY: number) => boolean; testID?: string }) {
  const pos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const dragging = useRef(false);
  const cb = useRef({ onTap, onMove, onEnd, x });
  cb.current = { onTap, onMove, onEnd, x };
  const ghostRef = useRef(ghost);
  ghostRef.current = ghost;
  const [up, setUp] = useState(false);
  const view = useRef<React.ComponentRef<typeof View>>(null);
  const pan = useMemo(() => {
    // where the finger is in the window (a gesture's moveX / moveY stay 0 until it moves)
    let last = { x: 0, y: 0 };
    let hold: ReturnType<typeof setTimeout> | null = null;
    const stopHold = () => {
      if (hold) clearTimeout(hold);
      hold = null;
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => !dragging.current,
      onPanResponderGrant: (e) => {
        last = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
        stopHold();
        // held a moment: picked up where it is (its drop zones show right away)
        hold = setTimeout(() => {
          hold = null;
          if (dragging.current) return;
          dragging.current = true;
          setUp(true);
          cb.current.onMove(cb.current.x, 0, last.x, last.y);
        }, HOLD_MS);
      },
      onPanResponderMove: (_, g) => {
        last = { x: g.moveX, y: g.moveY };
        if (!dragging.current && Math.abs(g.dx) < DRAG_START && Math.abs(g.dy) < DRAG_START) return;
        stopHold();
        if (!dragging.current) setUp(true);
        dragging.current = true;
        if (!ghostRef.current) pos.setValue({ x: g.dx, y: g.dy });
        cb.current.onMove(cb.current.x + g.dx, g.dy, g.moveX, g.moveY);
      },
      onPanResponderRelease: (_, g) => {
        stopHold();
        if (!dragging.current) return measureOrNull(view, (a) => cb.current.onTap(a));
        dragging.current = false;
        setUp(false);
        const taken = cb.current.onEnd(cb.current.x + g.dx, g.dy, last.x, last.y);
        if (taken) pos.setValue({ x: 0, y: 0 });
        else Animated.spring(pos, { toValue: { x: 0, y: 0 }, friction: 7, tension: 80, useNativeDriver: false }).start();
      },
      onPanResponderTerminate: () => {
        stopHold();
        dragging.current = false;
        setUp(false);
        cb.current.onEnd(-1e6, -1e6, -1e6, -1e6);
        Animated.spring(pos, { toValue: { x: 0, y: 0 }, friction: 7, useNativeDriver: false }).start();
      },
    });
  }, [pos]);
  return (
    // (VoiceOver / TalkBack: activating the item is a tap, so its details and Use can be reached without dragging)
    <Animated.View ref={view} collapsable={false} {...pan.panHandlers} style={[styles.itemSlot, { opacity: ghost && up ? 0.3 : 1, zIndex: 10, transform: pos.getTranslateTransform() }]} accessible accessibilityRole="button" accessibilityLabel={itemInfo(itemKey).name} onAccessibilityTap={() => measureOrNull(view, (a) => cb.current.onTap(a))} testID={testID}>
      {up && !ghost && <LiftShadow w={MINI_W} h={MINI_W * CARD_RATIO} r={5} dx={(SLOT - MINI_W) / 2 + 6} dy={(SLOT - MINI_W * CARD_RATIO) / 2 + 12} />}
      <View pointerEvents="none">
        <GameCard c={itemCard(itemKey)} w={MINI_W} mini testID={`bar-card-${itemKey}`} />
      </View>
    </Animated.View>
  );
}

export function FriendsItemsBar({
  friends,
  slots,
  onReorder,
  items,
  itemSlots,
  onUseItem,
  onSellItem,
  onSellFriend,
  itemValue,
  friendValue,
  canUse = true,
  zones = 'below',
}: {
  friends: string[];
  slots: number;
  onReorder: (order: string[]) => void;
  items: string[];
  /** bag size (balance → items.slots) */
  itemSlots: number;
  onUseItem: (index: number) => void;
  onSellItem: (index: number) => void;
  onSellFriend: (id: string) => void;
  /** clout an item / a friend sells for */
  itemValue: (key: string) => number;
  friendValue: (id: string) => number;
  /** items can be used (not while a feed item's pick is open) */
  canUse?: boolean;
  /**
   * 'below': SELL / USE under the bar (the night). 'outside': the screen places its own drop zones
   * (state/drag.ts + DropZone), e.g. the shop's SELL by your clout; the bar only tells it what you drag.
   */
  zones?: 'below' | 'outside';
}) {
  const [mode, setMode] = useState<'friends' | 'items'>('friends');
  const [width, setWidth] = useState(0);
  const [tip, setTip] = useState<{ key: string; index: number; anchor: Anchor | null } | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hover, setHover] = useState<Zone | null>(null);
  // 0 = friends showing (switch on the right), 1 = items showing (switch on the left)
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: mode === 'items' ? 1 : 0, duration: SLIDE_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [mode, t]);
  const w = Math.max(width, SLOT * 2);
  const switchX = t.interpolate({ inputRange: [0, 1], outputRange: [w - SLOT, 0] });
  const friendsX = t.interpolate({ inputRange: [0, 1], outputRange: [0, -w] });
  const itemsX = t.interpolate({ inputRange: [0, 1], outputRange: [w, SLOT] });
  const friendsOpacity = t.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 0, 0] });
  const itemsOpacity = t.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0, 1] });
  const showItems = mode === 'items';

  /** which drop zone is under (x, y) for what you're dragging */
  const zoneAt = (d: Drag, x: number, y: number): Zone | null => {
    if (y < ZONE_TOP || y > ZONE_TOP + ZONE_H || x < 0 || x > w) return null;
    if (d.kind === 'friend' || !canUse) return 'sell';
    return x < w / 2 ? 'use' : 'sell';
  };
  // every drag is also told to the screen (state/drag.ts): zones it places elsewhere can take it
  const payload = (d: Drag): DragPayload => (d.kind === 'friend' ? d : { kind: 'item', index: d.index, key: items[d.index] });
  const move = (d: Drag, x: number, y: number, pageX = 0, pageY = 0) => {
    const g = useDrag.getState();
    if (!g.drag) g.start(payload(d), pageX, pageY);
    else g.move(pageX, pageY);
    if (zones === 'outside') return;
    setDrag(d);
    setHover(zoneAt(d, x, y));
  };
  const drop = (d: Drag, x: number, y: number): boolean => {
    if (zones === 'outside') return useDrag.getState().end();
    useDrag.getState().cancel();
    const z = zoneAt(d, x, y);
    setDrag(null);
    setHover(null);
    if (!z) return false;
    if (d.kind === 'friend') onSellFriend(d.id);
    else if (z === 'use') onUseItem(d.index);
    else onSellItem(d.index);
    return true;
  };
  const value = drag ? (drag.kind === 'friend' ? friendValue(drag.id) : items[drag.index] ? itemValue(items[drag.index]) : 0) : 0;
  const twoZones = drag?.kind === 'item' && canUse;

  const shownItems = Math.max(items.length, Math.min(itemSlots, 6));
  return (
    <View style={[styles.bar, { height: SLOT }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} testID="friends-items-bar">
      {/* drop zones (only while dragging): USE (items) and SELL */}
      {drag && (
        <View pointerEvents="none" style={[styles.zones, { top: SLOT / 2 + ZONE_TOP, height: ZONE_H, width: w }]} testID="drop-zones">
          {twoZones && (
            <View style={[styles.zone, styles.useZone, hover === 'use' && styles.zoneOn]} testID="zone-use">
              <Icon name="check" size={22} color="#fff" shadow={false} />
              <Text style={styles.zoneText}>USE</Text>
            </View>
          )}
          <View style={[styles.zone, styles.sellZone, hover === 'sell' && styles.zoneOn]} testID="zone-sell">
            <Text style={styles.zoneText}>SELL</Text>
            <IconText style={styles.zoneValue}>+{value} 👑</IconText>
          </View>
        </View>
      )}
      {/* friends (drag along the bar to reorder, down onto SELL to sell); out to the left while items show */}
      <Animated.View style={[styles.layer, { top: -6, opacity: friendsOpacity, transform: [{ translateX: friendsX }] }]} pointerEvents={showItems ? 'none' : 'box-none'}>
        <FriendsBar
          friends={friends}
          slots={slots}
          onReorder={onReorder}
          ghost={zones === 'outside'}
          onDrag={(id, x, y, pageX, pageY) => {
            if (id) return move({ kind: 'friend', id }, x, y, pageX, pageY);
            useDrag.getState().cancel(); // (dropped back in the bar: no zone took it)
            // the drag ended (dropped back in the bar, or anywhere): close the drop zones
            setDrag(null);
            setHover(null);
          }}
          onDrop={(id, x, y) => drop({ kind: 'friend', id }, x, y)}
        />
      </Animated.View>
      {/* items: in from the right, after the switch */}
      <Animated.View style={[styles.layer, { width: w - SLOT, opacity: itemsOpacity, transform: [{ translateX: itemsX }] }]} pointerEvents={showItems ? 'box-none' : 'none'}>
        <View style={styles.itemsRow} testID="bar-items">
          {Array.from({ length: shownItems }, (_, i) => {
            const key = items[i];
            return key ? (
              <View key={`i${i}-${key}`} testID={`bar-item-${i}`}>
                <DraggableItem
                  itemKey={key}
                  ghost={zones === 'outside'}
                  x={SLOT + i * SLOT + SLOT / 2}
                  onTap={(anchor) => setTip((t) => (t?.index === i ? null : { key, index: i, anchor }))}
                  onMove={(x, y, px, py) => move({ kind: 'item', index: i }, x, y, px, py)}
                  onEnd={(x, y) => drop({ kind: 'item', index: i }, x, y)}
                  testID={`bar-item-tile-${i}`}
                />
              </View>
            ) : (
              <View key={`e${i}`} style={styles.itemSlot} testID={`bar-item-empty-${i}`}>
                <View style={styles.emptySlot} />
              </View>
            );
          })}
        </View>
      </Animated.View>
      {/* the switch: bag (show items) at the right, friends icon (show friends) at the left */}
      <Animated.View style={[styles.switchWrap, { transform: [{ translateX: switchX }] }]}>
        <Pressable onPress={() => setMode(showItems ? 'friends' : 'items')} style={styles.switch} testID="bar-switch" accessibilityLabel={showItems ? 'Show friends' : `Show items (${items.length})`}>
          <Icon name={showItems ? 'people' : 'bag'} size={20} color="#fff" shadow={false} />
          {!showItems && items.length > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{items.length}</Text>
            </View>
          )}
        </Pressable>
      </Animated.View>
      {/* an item's details: a popover pointing at it (like a friend's) */}
      <Popover anchor={tip ? tip.anchor ?? { x: 120, y: 120, w: SLOT, h: SLOT } : null} onClose={() => setTip(null)} testID={tip ? `item-tip-${tip.key}` : undefined}>
        {tip && (
          <ItemRow
            itemKey={tip.key}
            trailing={
              canUse && zones === 'below' ? (
                <Pressable
                  style={styles.use}
                  onPress={() => {
                    const i = tip.index;
                    setTip(null);
                    onUseItem(i);
                  }}
                  testID="item-tip-use"
                >
                  <Text style={styles.useText}>Use</Text>
                </Pressable>
              ) : undefined
            }
          />
        )}
      </Popover>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { marginTop: 6, alignSelf: 'stretch', zIndex: 20 },
  layer: { position: 'absolute', left: 0, top: 0, height: SLOT, flexDirection: 'row', alignItems: 'center' },
  itemsRow: { flexDirection: 'row', alignItems: 'center' },
  itemSlot: { width: SLOT, height: SLOT, alignItems: 'center', justifyContent: 'center' },
  // a free slot: a dashed rounded square, the size of an item tile (like the friends' dashed rings)
  emptySlot: { width: SIZE + 2, height: SIZE + 2, borderRadius: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.35)' },
  switchWrap: { position: 'absolute', left: 0, top: 0, width: SLOT, height: SLOT, alignItems: 'center', justifyContent: 'center' },
  switch: { width: SIZE + 4, height: SIZE + 4, borderRadius: (SIZE + 4) / 2, backgroundColor: 'rgba(14,12,24,0.75)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.5)', alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -3, right: -3, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { color: '#fff', fontWeight: '900', fontSize: 10 },
  zones: { position: 'absolute', left: 0, flexDirection: 'row', gap: 10 },
  zone: { flex: 1, borderRadius: 18, borderWidth: 2, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 4 },
  useZone: { backgroundColor: 'rgba(61,220,132,0.18)', borderColor: '#3ddc84' },
  sellZone: { backgroundColor: 'rgba(192,139,255,0.18)', borderColor: '#c08bff' },
  zoneOn: { borderStyle: 'solid', transform: [{ scale: 1.04 }] },
  zoneText: { color: '#fff', fontWeight: '900', fontSize: 18, letterSpacing: 1.5 },
  zoneValue: { color: '#fff', fontWeight: '800', fontSize: 15 },
  tip: { position: 'absolute', top: 150, left: 16, right: 16, backgroundColor: 'rgba(16,14,28,0.97)', borderRadius: 14, padding: 12, borderWidth: 1.5, borderColor: colors.accent2 ?? '#7c5cff' },
  tipName: { color: '#fff', fontWeight: '900', fontSize: 15 },
  use: { backgroundColor: colors.accent, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 9 },
  useText: { color: '#fff', fontWeight: '900', fontSize: 14 },
});
