/**
 * The bar under the HUD at night: your friends, or your items, with a switch button.
 *   Friends showing: the switch (bag icon) sits static at the right end of the bar.
 *   Tap it: it slides to the left end, the friends slide out to the left and your items slide in after it;
 *   the switch now shows the friends icon. Tap again: back the other way. A quick slide (~220 ms, native driver).
 * Tap an item: its card (name, what it does) with Use; using it works like the items sheet (deck items open
 * their pick). The friends' drag-to-reorder and cards stay as they were (FriendsBar).
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FriendsBar } from './FriendsBar';
import { ItemTile } from './ItemTile';
import { Icon } from './Icons';
import { RichText } from './Chips';
import { itemInfo, itemStacks } from '../game/items';
import { colors } from '../theme';

const SIZE = 36;
const SLOT = SIZE + 16;
const SLIDE_MS = 220;

/** Your items as a row of tiles (stacked: the same item once, with its count) */
function ItemsRow({ items, onPick }: { items: string[]; onPick: (key: string, index: number) => void }) {
  if (!items.length) return <Text style={styles.empty}>No items yet</Text>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.itemsRow} testID="bar-items">
      {itemStacks(items).map(({ key, count, index }) => (
        <Pressable key={key} onPress={() => onPick(key, index)} style={styles.itemSlot} testID={`bar-item-${key}`} accessibilityLabel={itemInfo(key).name}>
          <ItemTile itemKey={key} size={SIZE} />
          {count > 1 && (
            <View style={styles.count}>
              <Text style={styles.countText}>×{count}</Text>
            </View>
          )}
        </Pressable>
      ))}
    </ScrollView>
  );
}

export function FriendsItemsBar({
  friends,
  slots,
  onReorder,
  items,
  onUseItem,
}: {
  friends: string[];
  slots: number;
  onReorder: (order: string[]) => void;
  items: string[];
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
        <ItemsRow items={items} onPick={(key, index) => setTip({ key, index })} />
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
                  <Text style={styles.tipName}>{itemInfo(tip.key).name}</Text>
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
  itemsRow: { alignItems: 'center', paddingLeft: 6, gap: 6 },
  itemSlot: { width: SIZE + 6, height: SLOT, alignItems: 'center', justifyContent: 'center' },
  count: { position: 'absolute', right: -2, bottom: 2, backgroundColor: 'rgba(14,12,24,0.9)', borderRadius: 7, paddingHorizontal: 4 },
  countText: { color: '#fff', fontWeight: '900', fontSize: 10 },
  empty: { color: 'rgba(255,255,255,0.6)', fontSize: 13, fontWeight: '700', paddingLeft: 10 },
  switchWrap: { position: 'absolute', left: 0, top: 0, width: SLOT, height: SLOT, alignItems: 'center', justifyContent: 'center' },
  switch: { width: SIZE + 4, height: SIZE + 4, borderRadius: (SIZE + 4) / 2, backgroundColor: 'rgba(14,12,24,0.75)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.5)', alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -3, right: -3, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { color: '#fff', fontWeight: '900', fontSize: 10 },
  tip: { position: 'absolute', top: 150, left: 16, right: 16, backgroundColor: 'rgba(16,14,28,0.97)', borderRadius: 14, padding: 12, borderWidth: 1.5, borderColor: colors.accent2 ?? '#7c5cff' },
  tipName: { color: '#fff', fontWeight: '900', fontSize: 15 },
  use: { backgroundColor: colors.accent, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 9 },
  useText: { color: '#fff', fontWeight: '900', fontSize: 14 },
});
