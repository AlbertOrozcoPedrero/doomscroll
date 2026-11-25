import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ItemTile } from './ItemTile';
import { BottomSheet } from './BottomSheet';
import { Glyph, ICON_COLOR, IconLabel } from './Icons';
import { itemInfo, itemStacks } from '../game/items';
import { UNLIMITED_SLOTS } from '../game/balance';
import { colors } from '../theme';
import { RarityChip, RichText } from './Chips';
import { tourRef } from '../tour/tour';

interface Props {
  visible: boolean;
  items: string[];
  slots: number;
  onUse: (index: number) => void;
  onClose: () => void;
}

/** 🎒 Your consumables during the night. One tap = used. */
export function ItemsTray({ visible, items, slots, onUse, onClose }: Props) {
  return (
    <BottomSheet visible={visible} onClose={onClose} testID="items-tray">
      <View style={styles.sheet}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <IconLabel icon="bag" text="Items" size={20} weight="900" iconColor={ICON_COLOR.bag} />
          <Text style={styles.count}>{slots >= UNLIMITED_SLOTS ? items.length : `${items.length}/${slots}`}</Text>
        </View>
        <Text style={styles.sub}>Each item can be used once. Get more from shares, likes, events, Item packs or by skipping nights.</Text>
        {items.length === 0 && <Text style={styles.empty}>Your bag is empty.</Text>}
        {itemStacks(items).map(({ key, count, index: i }) => {
          const it = itemInfo(key);
          return (
            <View key={key} style={styles.item}>
              <ItemTile itemKey={key} size={38} />
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={styles.name}>
                    {it.name}
                    {count > 1 && <Text style={styles.stack}> ×{count}</Text>}
                  </Text>
                  <RarityChip rarity={it.rarity} />
                </View>
                <RichText text={it.description} size={12} />
              </View>
              <Pressable style={styles.use} onPress={() => onUse(i)} ref={tourRef(`use-item-${i}`)} testID={`use-item-${i}`}>
                <Text style={styles.useText}>Use</Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { gap: 10 },
  grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 4 },
  title: { color: colors.text, fontWeight: '900', fontSize: 20 },
  count: { color: colors.textDim, fontSize: 15 },
  sub: { color: colors.textDim, fontSize: 13 },
  empty: { color: colors.textDim, paddingVertical: 8 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface2, borderRadius: 14, padding: 10 },
  icon: { fontSize: 30 },
  name: { color: colors.text, fontWeight: '800' },
  stack: { color: colors.dopamine, fontWeight: '900' },
  use: { backgroundColor: colors.accent, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8 },
  useText: { color: '#fff', fontWeight: '900' },
  close: { alignItems: 'center', paddingVertical: 10 },
  closeText: { color: colors.textDim, fontWeight: '700' },
});
