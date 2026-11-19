import { StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from './BottomSheet';
import { RichText } from './Chips';
import { IconText } from './Icons';
import { BOSS_MAP } from '../game/bosses';
import { describeBuff } from '../game/items';
import { bossFor, NIGHTS_PER_WEEK, weekOf, weekStartDay } from '../game/run';
import { NightState, SaveData } from '../game/types';
import { colors } from '../theme';

/** How many things are active tonight (buffs + tonight's boss): the HUD pill's count. */
export const activeCount = (night: NightState) => night.buffs.length + (night.boss ? 1 : 0);

/**
 * "Active" sheet: what changes tonight (items used, skip buffs, tonight's boss) and what's
 * coming this week (the Sunday boss). Opened from the Active pill in the HUD.
 */
export function ActiveEffects({ visible, save, night, onClose }: { visible: boolean; save: SaveData; night: NightState; onClose: () => void }) {
  const week = weekOf(night.day);
  const sunday = bossFor(save, weekStartDay(week) + NIGHTS_PER_WEEK - 1);
  const tonightBoss = night.boss ? BOSS_MAP[night.boss] : null;
  return (
    <BottomSheet visible={visible} onClose={onClose} testID="active-effects">
      <View style={{ gap: 14, paddingBottom: 12 }}>
        <Text style={styles.title}>Active</Text>

        <Text style={styles.section}>Tonight</Text>
        {tonightBoss && (
          <View style={[styles.card, styles.bossCard]} testID="active-boss">
            <IconText style={styles.name}>
              {tonightBoss.icon} {tonightBoss.name} · boss night
            </IconText>
            <RichText text={tonightBoss.description} size={13} />
          </View>
        )}
        {night.buffs.map((bf, i) => (
          <View key={i} style={styles.card} testID={`active-buff-${i}`}>
            <IconText style={styles.name}>{bf.source}</IconText>
            <RichText text={describeBuff(bf)} size={13} />
          </View>
        ))}
        {!tonightBoss && night.buffs.length === 0 && <Text style={styles.empty}>Nothing extra tonight. Items you use and skip rewards show up here.</Text>}

        <Text style={styles.section}>This week · Week {week}</Text>
        {sunday && !tonightBoss ? (
          <View style={styles.card} testID="active-week-boss">
            <IconText style={styles.name}>
              {BOSS_MAP[sunday].icon} {BOSS_MAP[sunday].name} · Sunday
            </IconText>
            <RichText text={BOSS_MAP[sunday].description} size={13} />
          </View>
        ) : (
          <Text style={styles.empty}>{tonightBoss ? 'Tonight is the week’s boss night.' : 'No boss this week.'}</Text>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontWeight: '900', fontSize: 22 },
  section: { color: colors.textDim, fontWeight: '800', fontSize: 12, letterSpacing: 1, textTransform: 'uppercase' },
  card: { backgroundColor: colors.surface, borderRadius: 14, padding: 12, gap: 6 },
  bossCard: { borderWidth: 1, borderColor: colors.danger },
  name: { color: colors.text, fontWeight: '800', fontSize: 15 },
  empty: { color: colors.textDim, fontSize: 13 },
});
