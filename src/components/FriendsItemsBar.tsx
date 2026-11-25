/**
 * The bar under the HUD at night: your friends, or your items, with a switch button.
 *   Friends showing: the switch (bag icon) sits static at the right end of the bar.
 *   Tap it: it slides to the left end, the friends slide out to the left and your items slide in after it;
 *   the switch now shows the friends icon. Tap again: back the other way. A quick slide (~220 ms, native driver).
 * The items: one per slot (3), the free ones as dashed rounded squares (like the friends' dashed rings).
 * Tap an item: its card (name, what it does) with Use; using it works like the items sheet (deck items open
 * their pick). The friends' drag-to-reorder and cards stay as they were (FriendsBar).
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { FriendsBar } from './FriendsBar';
import { ItemTile } from './ItemTile';
import { Icon } from './Icons';
import { RarityChip, RichText } from './Chips';
import { itemInfo } from '../game/items';
import { colors } from '../theme';

const SIZE = 36;
const SLOT = SIZE + 10; // same as FriendsBar
const SLIDE_MS = 220;

/** Your items, one per slot, and the free slots as dashed rounded squares (like the friends' dashed rings) */
function ItemsRow({ items, slots, onPick }: { items: string[]; slots: number; onPick: (key: string, index: number) => void }) {
  const shown = Math.max(items.length, Math.min(slots, 6));
  return (
    <View style={styles.itemsRow} testID="bar-items">
      {Array.from({ length: shown }, (_, i) => {
        const key = items[i];
        return key ? (
          <Pressable key={`i${i}`} onPress={() => onPick(key, i)} style={styles.itemSlot} testID={`bar-item-${i}`} accessibilityLabel={itemInfo(key).name}>
            <ItemTile itemKey={key} size={SIZE} />
          </Pressable>
        ) : (
          <View key={`e${i}`} style={styles.itemSlot} testID={`bar-item-empty-${i}`}>
            <View style={styles.emptySlot} />
          </View>
        );
      })}
    </View>
  );
}

export function FriendsItemsBar({
  friends,
  slots,
  onReorder,
  items,
  itemSlots,
  onUseItem,
}: {
  friends: string[];
  slots: number;
  onReorder: (order: string[]) => void;
  items: string[];
  /** bag size (balance → items.slots) */
  itemSlots: number;
  onUseItem: (index: number) => void;
}) {
  const [mode, setMode] = useState<'friends' | 'items'>('friends');
  const [width, setWidth] = useState(0);
  const [tip, setTip] = useState<{ key: string; index: number } | null>(null);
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
  return (
    <View style={[styles.bar, { height: SLOT }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} testID="friends-items-bar">
      {/* friends (they keep their drag-to-reorder); out to the left while items show */}
      {/* (no clipping: a friend you drag lifts out of the bar; FriendsBar has its own 6 px top margin) */}
      <Animated.View style={[styles.layer, { top: -6, opacity: friendsOpacity, transform: [{ translateX: friendsX }] }]} pointerEvents={showItems ? 'none' : 'box-none'}>
        <FriendsBar friends={friends} slots={slots} onReorder={onReorder} />
      </Animated.View>
      {/* items: in from the right, after the switch */}
      <Animated.View style={[styles.layer, { width: w - SLOT, opacity: itemsOpacity, transform: [{ translateX: itemsX }] }]} pointerEvents={showItems ? 'auto' : 'none'}>
        <ItemsRow items={items} slots={itemSlots} onPick={(key, index) => setTip({ key, index })} />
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
      {tip && (
        <Modal transparent visible animationType="fade" onRequestClose={() => setTip(null)}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setTip(null)} testID="item-tip-close">
            <View style={styles.tip} testID={`item-tip-${tip.key}`}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <ItemTile itemKey={tip.key} size={40} />
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={styles.tipName}>{itemInfo(tip.key).name}</Text>
                    <RarityChip rarity={itemInfo(tip.key).rarity} />
                  </View>
                  <RichText text={itemInfo(tip.key).description} size={12} />
                </View>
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
              </View>
            </View>
          </Pressable>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { marginTop: 6, alignSelf: 'stretch' },
  layer: { position: 'absolute', left: 0, top: 0, height: SLOT, flexDirection: 'row', alignItems: 'center' },
  itemsRow: { flexDirection: 'row', alignItems: 'center' },
  itemSlot: { width: SLOT, height: SLOT, alignItems: 'center', justifyContent: 'center' },
  // a free slot: a dashed rounded square, the size of an item tile (like the friends' dashed rings)
  emptySlot: { width: SIZE + 2, height: SIZE + 2, borderRadius: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.35)' },
  switchWrap: { position: 'absolute', left: 0, top: 0, width: SLOT, height: SLOT, alignItems: 'center', justifyContent: 'center' },
  switch: { width: SIZE + 4, height: SIZE + 4, borderRadius: (SIZE + 4) / 2, backgroundColor: 'rgba(14,12,24,0.75)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.5)', alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -3, right: -3, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { color: '#fff', fontWeight: '900', fontSize: 10 },
  tip: { position: 'absolute', top: 150, left: 16, right: 16, backgroundColor: 'rgba(16,14,28,0.97)', borderRadius: 14, padding: 12, borderWidth: 1.5, borderColor: colors.accent2 ?? '#7c5cff' },
  tipName: { color: '#fff', fontWeight: '900', fontSize: 15 },
  use: { backgroundColor: colors.accent, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 9 },
  useText: { color: '#fff', fontWeight: '900', fontSize: 14 },
});
