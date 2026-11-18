import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ICON_COLOR, IconLabel, IconText } from './Icons';
import { TYPE_MAP } from '../game/content';
import { ComboText, RichText, TypeChip } from './Chips';
import { Post } from '../game/types';
import { colors, fmt } from '../theme';

interface Props {
  visible: boolean;
  saved: Post[];
  likesLeft: number;
  onLike: (id: string) => void;
  onClose: () => void;
}

export function SavedTray({ visible, saved, likesLeft, onLike, onClose }: Props) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.grab} />
        <IconLabel icon="bookmark" text="Saved for later" size={20} weight="900" iconColor={ICON_COLOR.bookmark} />
        <RichText color={colors.textDim} text={`Liking a saved post collects its bonus and fires its combo right now. [icon:heart] ${likesLeft} left`} />
        <ScrollView style={{ maxHeight: 380 }} contentContainerStyle={{ gap: 10, paddingBottom: 8 }}>
          {saved.length === 0 && <Text style={styles.empty}>Nothing saved yet.</Text>}
          {saved.map((p) => (
            <View key={p.id} style={styles.item}>
              <Text style={styles.emoji}>{p.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.caption} numberOfLines={2}>
                  {p.caption}
                </Text>
                <View style={styles.metaRow}>
                  <TypeChip type={p.type} small />
                  <IconText style={styles.meta}>like {fmt(p.likeReward)} 🧠</IconText>
                </View>
                {p.combo && (
                  <View style={{ marginTop: 4 }}>
                    <ComboText combo={p.combo} color={colors.dopamine} />
                  </View>
                )}
              </View>
              <Pressable
                style={[styles.likeBtn, likesLeft <= 0 && { opacity: 0.4 }]}
                disabled={likesLeft <= 0}
                onPress={() => onLike(p.id)}
                testID={`saved-like-${p.id}`}
              >
                <IconLabel icon="heart" text="Like" size={14} weight="900" fill="#fff" />
              </Pressable>
            </View>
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
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface2, borderRadius: 14, padding: 10 },
  emoji: { fontSize: 32 },
  caption: { color: colors.text, fontWeight: '700' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  meta: { color: colors.textDim, fontSize: 12, marginTop: 2 },
  combo: { color: colors.dopamine, fontSize: 12, fontWeight: '700', marginTop: 2 },
  likeBtn: { backgroundColor: colors.accent, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8 },
  likeText: { color: '#fff', fontWeight: '800' },
  close: { alignItems: 'center', paddingVertical: 12, marginTop: 4 },
  closeText: { color: colors.textDim, fontWeight: '700' },
});
