import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Glyph, ICON_COLOR, IconLabel } from './Icons';
import { itemInfo } from '../game/items';
import { colors } from '../theme';
import { RichText } from './Chips';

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
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet} testID="items-tray">
        <View style={styles.grab} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <IconLabel icon="bag" text="Items" size={20} weight="900" iconColor={ICON_COLOR.bag} />
          <Text style={styles.count}>{items.length}/{slots}</Text>
        </View>
        <Text style={styles.sub}>Each item can be used once. Get more from Item packs or by skipping nights.</Text>
        {items.length === 0 && <Text style={styles.empty}>Your bag is empty.</Text>}
        {items.map((key, i) => {
          const it = itemInfo(key);
          return (
            <View key={`${key}-${i}`} style={styles.item}>
              <Glyph emoji={it.icon} size={30} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.name}>{it.name}</Text>
                <RichText text={it.description} size={12} />
              </View>
              <Pressable style={styles.use} onPress={() => onUse(i)} testID={`use-item-${i}`}>
                <Text style={styles.useText}>Use</Text>
              </Pressable>
            </View>
          );
        })}
        <Pressable style={styles.close} onPress={onClose}>
          <Text style={styles.closeText}>Back to feed</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, paddingBottom: 34, gap: 10 },
  grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 4 },
  title: { color: colors.text, fontWeight: '900', fontSize: 20 },
  count: { color: colors.textDim, fontSize: 15 },
  sub: { color: colors.textDim, fontSize: 13 },
  empty: { color: colors.textDim, paddingVertical: 8 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface2, borderRadius: 14, padding: 10 },
  icon: { fontSize: 30 },
  name: { color: colors.text, fontWeight: '800' },
  use: { backgroundColor: colors.accent, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8 },
  useText: { color: '#fff', fontWeight: '900' },
  close: { alignItems: 'center', paddingVertical: 10 },
  closeText: { color: colors.textDim, fontWeight: '700' },
});
