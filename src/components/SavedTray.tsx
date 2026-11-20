import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from './BottomSheet';
import { ICON_COLOR, IconLabel, TypeIcon } from './Icons';
import { ComboText, TagChip, TypeChip } from './Chips';
import { Post } from '../game/types';
import { colors } from '../theme';
import { tourRef } from '../tour/tour';

interface Props {
  visible: boolean;
  saved: Post[];
  onShow: (id: string) => void;
  /** id of the post on screen (can't show a post that's already there) */
  currentId?: string;
  onClose: () => void;
}

/** Long-press the bookmark: your saved posts. Showing one puts it on screen now and pushes the current post down. */
export function SavedTray({ visible, saved, onShow, onClose, currentId }: Props) {
  return (
    <BottomSheet visible={visible} onClose={onClose} testID="saved-tray">
      <View style={styles.sheet}>
        <IconLabel icon="bookmark" text="Saved for later" size={20} weight="900" iconColor={ICON_COLOR.bookmark} />
        <Text style={styles.sub}>Pick one to see it now. The current post moves down to be next.</Text>
        <View style={{ gap: 10, paddingBottom: 8 }}>
          {saved.length === 0 && <Text style={styles.empty}>Nothing saved yet. Tap the bookmark on a post to save it for later.</Text>}
          {/* the post that's already on screen goes last: you can't show it again */}
          {[...saved].sort((a, z) => Number(a.id === currentId) - Number(z.id === currentId)).map((p) => (
            // the whole row is the button: tap it to put this post on screen now
            <Pressable key={p.id} disabled={p.id === currentId} onPress={() => onShow(p.id)} style={({ pressed }) => [styles.item, pressed && styles.itemPressed, p.id === currentId && { opacity: 0.5 }]} ref={tourRef(`saved-item-${p.id}`)} testID={`saved-item-${p.id}`}>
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
              {p.id === currentId ? (
                <Text style={styles.onScreen}>On screen now</Text>
              ) : (
                <View style={styles.likeBtn} testID={`saved-show-${p.id}`}>
                  <IconLabel icon="eye" text="Show" size={14} weight="900" />
                </View>
              )}
            </Pressable>
          ))}
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { gap: 8 },
  grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 6 },
  title: { color: colors.text, fontWeight: '900', fontSize: 20 },
  sub: { color: colors.textDim, fontSize: 13, marginBottom: 6 },
  empty: { color: colors.textDim },
  onScreen: { color: colors.textDim, fontWeight: '800', fontSize: 12 },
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
