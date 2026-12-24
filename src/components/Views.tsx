/**
 * A post's edition (Hyped / Trending / Viral) in text: its icon and name in its colour, not as a chip (a chip reads like a
 * #tag). On the post itself it's only its frame; what it does is in the info button's tooltip.
 */
import { StyleSheet, Text, View } from 'react-native';
import { getBalance } from '../game/balance';
import { rarityBonus } from '../game/deck';
import { Rarity } from '../game/types';
import { Brain, Icon, IconName } from './Icons';
import { colors } from '../theme';

export const VIEWS_COLOR: Record<Rarity, string> = { common: '#ffffff', rare: colors.gold, trending: '#4fd1ff', viral: '#ff4dd2' };
const ICON: Record<Exclude<Rarity, 'common'>, IconName> = { rare: 'sparkle', trending: 'bolt', viral: 'flame' };
const NAME: Record<Rarity, string> = { common: 'Common', rare: 'Hyped', trending: 'Trending', viral: 'Viral' };
/** What the rarity adds in the pot: "+10 dopamine", "+2 Rush", "×2 Rush" */
export const editionBonus = (rarity: Rarity) => rarityBonus(rarity, getBalance());

/** In a line of text (post info, your feed): its icon and name in its colour; `bonus`: then "×1.5 🧠". Nothing on a plain post */
export function ViewsLine({ rarity, bonus = false, testID }: { rarity: Rarity; bonus?: boolean; testID?: string }) {
  if (rarity === 'common') return null;
  const c = VIEWS_COLOR[rarity];
  return (
    <View style={styles.line} testID={testID}>
      <Icon name={ICON[rarity]} size={13} color={c} strokeWidth={2.6} shadow={false} />
      <Text style={[styles.lineText, { color: c }]}>{NAME[rarity]}</Text>
      {bonus && (
        <>
          <Text style={[styles.lineText, { color: c }]}>{editionBonus(rarity)}</Text>
          <Brain size={13} />
        </>
      )}
    </View>
  );
}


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
