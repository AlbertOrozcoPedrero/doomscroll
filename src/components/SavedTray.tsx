import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ICON_COLOR, IconLabel, TypeIcon } from './Icons';
import { ComboText, TagChip, TypeChip } from './Chips';
import { Post } from '../game/types';
import { colors } from '../theme';

interface Props {
  visible: boolean;
  saved: Post[];
  onShow: (id: string) => void;
  onClose: () => void;
}

/** Long-press the bookmark: your saved posts. Showing one puts it on screen now and pushes the current post down. */
export function SavedTray({ visible, saved, onShow, onClose }: Props) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.grab} />
        <IconLabel icon="bookmark" text="Saved for later" size={20} weight="900" iconColor={ICON_COLOR.bookmark} />
        <Text style={styles.sub}>Pick one to see it now. The current post moves down to be next.</Text>
        <ScrollView style={{ maxHeight: 380 }} contentContainerStyle={{ gap: 10, paddingBottom: 8 }}>
          {saved.length === 0 && <Text style={styles.empty}>Nothing saved yet.</Text>}
          {saved.map((p) => (
            // the whole row is the button: tap it to put this post on screen now
            <Pressable key={p.id} onPress={() => onShow(p.id)} style={({ pressed }) => [styles.item, pressed && styles.itemPressed]} testID={`saved-item-${p.id}`}>
              <View style={styles.art}>
                <TypeIcon type={p.type} size={26} strokeWidth={2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.caption} numberOfLines={2}>
                  {p.caption}
                </Text>
                <View style={styles.metaRow}>
                  <TypeChip type={p.type} small />
                  {p.tags.map((t) => (
                    <TagChip key={t} tag={t} small />
                  ))}
                </View>
                {p.combo && (
                  <View style={{ marginTop: 4 }}>
                    <ComboText combo={p.combo} color={colors.dopamine} />
                  </View>
                )}
              </View>
              <View style={styles.likeBtn} testID={`saved-show-${p.id}`}>
                <IconLabel icon="eye" text="Show" size={14} weight="900" />
              </View>
            </Pressable>
          ))}
        </ScrollView>
        <Pressable style={styles.close} onPress={onClose}>
          <Text style={styles.closeText}>Back to feed</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, paddingBottom: 34, gap: 8 },
  grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 6 },
  title: { color: colors.text, fontWeight: '900', fontSize: 20 },
  sub: { color: colors.textDim, fontSize: 13, marginBottom: 6 },
  empty: { color: colors.textDim },
  itemPressed: { opacity: 0.7, transform: [{ scale: 0.98 }] },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface2, borderRadius: 14, padding: 10 },
  emoji: { fontSize: 32 },
  caption: { color: colors.text, fontWeight: '700' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5, marginTop: 5 },
  art: { width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  meta: { color: colors.textDim, fontSize: 12, marginTop: 2 },
  combo: { color: colors.dopamine, fontSize: 12, fontWeight: '700', marginTop: 2 },
  likeBtn: { backgroundColor: '#3b82f6', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 },
  likeText: { color: '#fff', fontWeight: '800' },
  close: { alignItems: 'center', paddingVertical: 12, marginTop: 4 },
  closeText: { color: colors.textDim, fontWeight: '700' },
});
