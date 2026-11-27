/**
 * Your algorithm (what you've tuned so far: account upgrades, category upgrades), from the shop's ••• button.
 * (Was the shop's Algorithm tab; the shop's tab row is now the friends / items bar.)
 */
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from './BottomSheet';
import { ActionChip, RichText, TypeChip } from './Chips';
import { IconText, UpgradeGlyph } from './Icons';
import { TYPES } from '../game/content';
import { categoryLevel, levelLabel, offeredUpgrades, upgradeMaxLevel } from '../game/economy';
import { runBalance } from '../game/locations';
import { SaveData } from '../game/types';
import { colors } from '../theme';

export function AlgorithmSheet({ visible, save, onClose }: { visible: boolean; save: SaveData; onClose: () => void }) {
  const b = runBalance(save);
  return (
    <BottomSheet visible={visible} onClose={onClose} testID="algorithm-sheet" header={<Text style={styles.title}>Your algorithm</Text>}>
      <View style={{ gap: 10, paddingBottom: 12 }}>
        <Text style={styles.help}>Everything you’ve tuned so far. Get more from Algorithm tweaks and packs in the shop.</Text>
        <IconText style={styles.section}>👤 Account</IconText>
        <View style={styles.box}>
          {offeredUpgrades(b).map((u) => (
            <View key={u.id} style={styles.perkRow} testID={`algorithm-${u.id}`}>
              <UpgradeGlyph emoji={u.emoji} size={18} />
              <RichText text={`${u.name} · ${levelLabel(save.upgrades[u.id], upgradeMaxLevel(u.id, b))} · ${u.describe(save.upgrades[u.id], b)}`} size={14} />
            </View>
          ))}
        </View>
        {/* category upgrades are off for now: only listed if an old run has some */}
        {TYPES.some((t) => categoryLevel(save, t.id, 'see') > 0 || categoryLevel(save, t.id, 'like') > 0) && (
          <>
            <IconText style={styles.section}>⬆️ Category upgrades</IconText>
            <View style={styles.box}>
              {TYPES.flatMap((t) =>
                (['see', 'like'] as const)
                  .filter((a) => categoryLevel(save, t.id, a) > 0)
                  .map((a) => (
                    <View key={`${t.id}-${a}`} style={styles.perkRow}>
                      <ActionChip action={a} small />
                      <TypeChip type={t.id} small />
                      <IconText style={styles.owned}>
                        Lvl {categoryLevel(save, t.id, a)} · +{categoryLevel(save, t.id, a) * (a === 'see' ? b.categoryPerk.seenPerLevel : b.categoryPerk.likePerLevel)} 🧠
                      </IconText>
                    </View>
                  )),
              )}
            </View>
          </>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontWeight: '900', fontSize: 20 },
  help: { color: colors.textDim, fontSize: 13, lineHeight: 18 },
  section: { color: colors.text, fontWeight: '900', fontSize: 18, marginTop: 4 },
  box: { backgroundColor: colors.surface2, borderRadius: 16, padding: 14, gap: 6 },
  perkRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  owned: { color: colors.text, fontSize: 13 },
});
