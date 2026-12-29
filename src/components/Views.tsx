/**
 * A post's edition (Hyped / Trending / Viral) in text: its icon and name in its colour, not as a chip (a chip reads like a
 * #tag). On the post itself it's only its frame; what it does is in the info button's tooltip.
 */
import { StyleSheet, Text, View } from 'react-native';
import { Rarity } from '../game/types';
import { Icon, IconName } from './Icons';
import { colors } from '../theme';
import { tr } from '../i18n';

export const VIEWS_COLOR: Record<Rarity, string> = { common: '#ffffff', rare: colors.gold, trending: '#4fd1ff', viral: '#ff4dd2' };
const ICON: Record<Exclude<Rarity, 'common'>, IconName> = { rare: 'sparkle', trending: 'bolt', viral: 'flame' };
const NAME: Record<Rarity, string> = { common: tr('Common'), rare: tr('Hyped'), trending: tr('Trending'), viral: tr('Viral') };

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  lineText: { fontSize: 13, fontWeight: '900' },
});

/** An edition named in text ("they go ✨Rare"): its icon and name in its colour, no box (a box reads like a #tag) */
export function EditionName({ rarity }: { rarity: Exclude<Rarity, 'common'> }) {
  const c = VIEWS_COLOR[rarity];
  return (
    <View style={styles.line} testID={`edition-${rarity}`}>
      <Icon name={ICON[rarity]} size={13} color={c} strokeWidth={2.6} shadow={false} />
      <Text style={[styles.lineText, { color: c }]}>{NAME[rarity]}</Text>
    </View>
  );
}
