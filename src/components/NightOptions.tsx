import { Pressable, StyleSheet, Text, View } from 'react-native';
import { IconText } from './Icons';
import { BottomSheet } from './BottomSheet';
import { Icon, ICON_COLOR, IconLabel, IconName } from './Icons';
import { BOSS_MAP } from '../game/bosses';
import { DIFFICULTIES } from '../game/balance';
import { bossFor, NIGHTS_PER_WEEK, totalNights, weekOf, weekStartDay } from '../game/run';
import { NightState, SaveData } from '../game/types';
import { colors, short } from '../theme';
import { addRunCounts } from '../game/engine';
import { CategoryGrid } from './CategoryGrid';

interface Props {
  visible: boolean;
  save: SaveData;
  night: NightState;
  onClose: () => void;
  onClosed?: () => void;
  onMainMenu: () => void;
}

function Row({ label, value, icon }: { label: string; value: string | number; icon?: IconName }) {
  return (
    <View style={styles.row}>
      {icon ? <IconLabel icon={icon} text={label} size={14} weight="600" color={colors.textDim} iconColor={ICON_COLOR[icon]} /> : <IconText style={styles.label}>{label}</IconText>}
      <IconText style={styles.value}>{value}</IconText>
    </View>
  );
}

/** "⋯" from the post rail: tonight's and the run's stats, and the way back to the menu. */
export function NightOptions({ visible, save, night, onClose, onClosed, onMainMenu }: Props) {
  const week = weekOf(save.day);
  const sunday = bossFor(save, weekStartDay(week) + NIGHTS_PER_WEEK - 1);
  const saturday = bossFor(save, weekStartDay(week) + NIGHTS_PER_WEEK - 2);
  const run = addRunCounts(save.runCounts, night);
  return (
    <BottomSheet visible={visible} onClose={onClose} onClosed={onClosed} testID="night-options">
          <View style={{ gap: 14 }}>
            <View style={styles.box}>
              <IconText style={styles.title}>🌙 Tonight</IconText>
              <Row label="🧠 Earned / target" value={`${short(night.earned)} / ${short(night.target)}`} />
              <Row icon="eye" label="Posts seen" value={night.seenCount} />
              <Row icon="heart" label="Liked" value={night.likedCount} />
              <Row icon="share" label="Shared" value={night.sharedTo.length} />
              <Row label="🔗 Combos hit" value={night.comboHits} />
              {night.boss && <Row label="Boss" value={`${BOSS_MAP[night.boss].icon} ${BOSS_MAP[night.boss].name}`} />}
              <Text style={styles.sub}>My algorithm tonight</Text>
              <CategoryGrid seen={night.typeSeen} liked={night.typeLiked} shared={night.typeShared} testID="algo-tonight" />
            </View>
            <View style={styles.box}>
              <IconText style={styles.title}>🏃 This run</IconText>
              <Row label="Week · night" value={`Week ${week} · Night ${save.day} of ${totalNights(save)}`} />
              <Row label="Difficulty" value={DIFFICULTIES[save.difficulty].label} />
              <Row label="🧠 Banked" value={short(save.dopamine)} />
              <Row label="Nights played" value={save.stats.nights} />
              <Row icon="eye" label="Posts seen" value={save.stats.postsSeen} />
              <Row label="Combos" value={save.stats.combos} />
              <Row label="Friends · Apps" value={`${save.friends.length} · ${save.apps.length}`} />
              {saturday && <Row label="This Saturday" value={`${BOSS_MAP[saturday].icon} ${BOSS_MAP[saturday].name}`} />}
              {sunday && <Row label="This Sunday" value={`${BOSS_MAP[sunday].icon} ${BOSS_MAP[sunday].name}`} />}
              <Text style={styles.sub}>My algorithm this run (tonight included)</Text>
              <CategoryGrid {...run} testID="algo-run" />
            </View>
            <Pressable style={styles.menuBtn} onPress={onMainMenu} testID="exit-run">
              <View style={styles.menuRow}>
                <Icon name="exit" size={22} color={colors.danger} />
                <Text style={styles.menuText}>Main menu</Text>
              </View>
              <Text style={styles.menuSub}>Tonight restarts when you continue</Text>
            </Pressable>
          </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.surface, borderRadius: 16, padding: 14, gap: 6 },
  title: { color: colors.text, fontWeight: '900', fontSize: 17, marginBottom: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  label: { color: colors.textDim, fontSize: 14 },
  sub: { color: colors.text, fontWeight: '900', fontSize: 14, marginTop: 8 },
  value: { color: colors.text, fontWeight: '800', fontSize: 14, flexShrink: 1, textAlign: 'right' },
  menuBtn: { backgroundColor: 'rgba(229,57,53,0.14)', borderWidth: 1.5, borderColor: colors.danger, borderRadius: 16, paddingVertical: 13, alignItems: 'center' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  menuText: { color: colors.danger, fontWeight: '900', fontSize: 17 },
  menuSub: { color: colors.textDim, fontSize: 12, marginTop: 2 },
  close: { color: colors.textDim, textAlign: 'center', paddingVertical: 6, textDecorationLine: 'underline' },
});
