/**
 * A post's edition (Rare / Trending / Viral): its icon (as on the post everywhere), glowing, not as a chip (a chip reads like a
 * #tag). On the post it sits above the like heart, with its bonus; it's not a button.
 *   rare     gold, ✨   +Points (shown as "Hyped")
 *   trending cyan, ⚡   +Mult
 *   viral    pink, 🔥   ×Mult
 */
import { StyleSheet, Text, View } from 'react-native';
import { getBalance } from '../game/balance';
import { Rarity } from '../game/types';
import { Brain, Icon, IconName } from './Icons';
import { colors } from '../theme';
import { RarityIcon } from './PostLook';

export const VIEWS_COLOR: Record<Rarity, string> = { common: '#ffffff', rare: colors.gold, trending: '#4fd1ff', viral: '#ff4dd2' };
const ICON: Record<Exclude<Rarity, 'common'>, IconName> = { rare: 'sparkle', trending: 'bolt', viral: 'flame' };
const NAME: Record<Rarity, string> = { common: 'Common', rare: 'Hyped', trending: 'Trending', viral: 'Viral' };
/** What the edition adds to both values: "+20", "+3 Mult", "×1.5" */
export function editionBonus(rarity: Rarity) {
  const e = getBalance().editions;
  return rarity === 'rare' ? `+${e.rarePoints}` : rarity === 'trending' ? `+${e.trendingMult} Mult` : rarity === 'viral' ? `×${e.viralXMult}` : '';
}

/** On the post, above the like heart: the edition's icon glowing in its colour, and its bonus. Nothing on a plain post */
export function ViewsMeter({ rarity, testID = 'views-meter' }: { rarity: Rarity; testID?: string }) {
  if (rarity === 'common') return null;
  const c = VIEWS_COLOR[rarity];
  return (
    <View pointerEvents="none" style={styles.meter} testID={testID} accessible accessibilityLabel={`${NAME[rarity]}: ${editionBonus(rarity)} on Seen and Like`}>
      {/* its icon, as on the post everywhere else (pack, your feed), glowing in its colour */}
      <View style={[styles.glow, { shadowColor: c }]}>
        <RarityIcon rarity={rarity} size={40} testID={`${testID}-${rarity}`} />
      </View>
      <View style={[styles.bonus, { backgroundColor: c }]} testID={`${testID}-bonus`}>
        <Text style={styles.bonusText} numberOfLines={1}>
          {editionBonus(rarity)}
        </Text>
        <Brain size={13} />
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
  bonus: { marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 2, borderRadius: 7, paddingHorizontal: 5, paddingVertical: 1 },
  bonusText: { color: '#1a1426', fontSize: 11, fontWeight: '900' },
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
