import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BOSS_MAP } from '../game/bosses';
import { DIFFICULTIES } from '../game/balance';
import { bossFor, totalNights, weekOf } from '../game/run';
import { NightState, SaveData } from '../game/types';
import { colors } from '../theme';

interface Props {
  visible: boolean;
  save: SaveData;
  night: NightState;
  onClose: () => void;
  onMainMenu: () => void;
}

function Row({ label, value }: { label: string; value: string | number }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

/** "⋯" from the post rail: tonight's and the run's stats, and the way back to the menu. */
export function NightOptions({ visible, save, night, onClose, onMainMenu }: Props) {
  const week = weekOf(save.day);
  const sunday = bossFor(save, (week - 1) * 7 + 7);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.bg} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}} testID="night-options">
          <View style={styles.handle} />
          <ScrollView contentContainerStyle={{ gap: 14 }}>
            <View style={styles.box}>
              <Text style={styles.title}>🌙 Tonight</Text>
              <Row label="🧠 Earned / target" value={`${night.earned} / ${night.target}`} />
              <Row label="👀 Posts seen" value={night.seenCount} />
              <Row label="❤️ Liked" value={night.likedCount} />
              <Row label="📤 Shared" value={night.sharedTo.length} />
              <Row label="🔗 Combos hit" value={night.comboHits} />
              {night.boss && <Row label="Boss" value={`${BOSS_MAP[night.boss].icon} ${BOSS_MAP[night.boss].name}`} />}
            </View>
            <View style={styles.box}>
              <Text style={styles.title}>🏃 This run</Text>
              <Row label="Week · night" value={`Week ${week} · Night ${save.day} of ${totalNights(save)}`} />
              <Row label="Difficulty" value={DIFFICULTIES[save.difficulty].label} />
              <Row label="🧠 Banked" value={save.dopamine} />
              <Row label="Nights played" value={save.stats.nights} />
              <Row label="Posts seen" value={save.stats.postsSeen} />
              <Row label="Combos" value={save.stats.combos} />
              <Row label="Friends · Apps" value={`${save.friends.length} · ${save.apps.length}`} />
              {sunday && <Row label="This Sunday" value={`${BOSS_MAP[sunday].icon} ${BOSS_MAP[sunday].name}`} />}
            </View>
            <Pressable style={styles.menuBtn} onPress={onMainMenu} testID="exit-run">
              <Text style={styles.menuText}>☰ Main menu</Text>
              <Text style={styles.menuSub}>Tonight restarts when you continue</Text>
            </Pressable>
            <Pressable onPress={onClose} hitSlop={8}>
              <Text style={styles.close}>Back to the feed</Text>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, paddingBottom: 34, maxHeight: '85%' },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: 12 },
  box: { backgroundColor: colors.surface, borderRadius: 16, padding: 14, gap: 6 },
  title: { color: colors.text, fontWeight: '900', fontSize: 17, marginBottom: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  label: { color: colors.textDim, fontSize: 14 },
  value: { color: colors.text, fontWeight: '800', fontSize: 14, flexShrink: 1, textAlign: 'right' },
  menuBtn: { backgroundColor: colors.surface2, borderRadius: 16, paddingVertical: 14, alignItems: 'center' },
  menuText: { color: colors.text, fontWeight: '900', fontSize: 17 },
  menuSub: { color: colors.textDim, fontSize: 12, marginTop: 2 },
  close: { color: colors.textDim, textAlign: 'center', paddingVertical: 6, textDecorationLine: 'underline' },
});
