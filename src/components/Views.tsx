/**
 * A post's edition (Rare / Trending / Viral): its icon (as on the post everywhere), glowing, not as a chip (a chip reads like a
 * #tag). On the post it sits above the like heart, with its bonus; it's not a button.
 *   rare     gold, ✨   +chips (shown as "Hyped")
 *   trending cyan, ⚡   +Mult
 *   viral    pink, 🔥   ×Mult
 */
import { StyleSheet, Text, View } from 'react-native';
import { getBalance } from '../game/balance';
import { rarityBonus } from '../game/deck';
import { Rarity } from '../game/types';
import { Brain, Icon, IconName } from './Icons';
import { colors, SCORE_BLUE, SCORE_RED } from '../theme';
import { RarityIcon } from './PostLook';

export const VIEWS_COLOR: Record<Rarity, string> = { common: '#ffffff', rare: colors.gold, trending: '#4fd1ff', viral: '#ff4dd2' };
const ICON: Record<Exclude<Rarity, 'common'>, IconName> = { rare: 'sparkle', trending: 'bolt', viral: 'flame' };
const NAME: Record<Rarity, string> = { common: 'Common', rare: 'Hyped', trending: 'Trending', viral: 'Viral' };
/** What the rarity adds in the pot: "+10 dopamine", "+2 Rush", "×2 Rush" */
export const editionBonus = (rarity: Rarity) => rarityBonus(rarity, getBalance());

/** On the post, above the like heart: the edition's icon glowing in its colour, and its bonus as the
 *  scoring shows it: only the number, blue (dopamine) or red (Rush). Nothing on a plain post */
export function ViewsMeter({ rarity, testID = 'views-meter' }: { rarity: Rarity; testID?: string }) {
  if (rarity === 'common') return null;
  const c = VIEWS_COLOR[rarity];
  return (
    <View pointerEvents="none" style={styles.meter} testID={testID} accessible accessibilityLabel={`${NAME[rarity]}: ${editionBonus(rarity)} on Seen and Like`}>
      {/* its icon, as on the post everywhere else (pack, your feed), glowing in its colour */}
      <View style={[styles.glow, { shadowColor: c }]}>
        <RarityIcon rarity={rarity} size={40} testID={`${testID}-${rarity}`} />
      </View>
      <View style={[styles.bonus, { backgroundColor: rarity === 'rare' ? SCORE_BLUE : SCORE_RED }]} testID={`${testID}-bonus`}>
        <Text style={styles.bonusText} numberOfLines={1}>
          {editionBonus(rarity).split(' ')[0]}
        </Text>
      </View>
    </View>
  );
}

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
  meter: { alignItems: 'center' },
  glow: { borderRadius: 20, shadowOpacity: 0.9, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } },
  bonus: { marginTop: 4, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 1 },
  bonusText: { color: '#fff', fontSize: 14, fontWeight: '900' },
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
