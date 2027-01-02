/**
 * A post's edition (Hyped / Trending / Viral) in text: its icon and name in its colour, not as a chip (a chip reads like a
 * #tag). On the post itself it's only its frame; what it does is in the info button's tooltip.
 */
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { TYPE_MAP } from '../game/content';
import { FILTERS } from '../game/deck';
import { FilterId, Rarity, TypeId } from '../game/types';
import { FONT } from './AnimeText';
import { FilterIcon } from './FilterIcon';
import { Icon, IconName, TypeIcon } from './Icons';
import { CHEVRONS } from './ScrollsLeft';
import { BUTTON_WORD, colors } from '../theme';
import { tr } from '../i18n';

export const VIEWS_COLOR: Record<Rarity, string> = { common: '#ffffff', rare: colors.gold, trending: '#4fd1ff', viral: '#ff4dd2' };
const ICON: Record<Exclude<Rarity, 'common'>, IconName> = { rare: 'sparkle', trending: 'bolt', viral: 'flame' };
const NAME: Record<Rarity, string> = { common: tr('Common'), rare: tr('Hyped'), trending: tr('Trending'), viral: tr('Viral') };

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  lineText: { fontFamily: FONT.black },
});

/** An edition named in text ("they go ✨Rare"): its icon and name in its colour, no box (a box reads like a #tag). `size`: the text's */
export function EditionName({ rarity, size = 13 }: { rarity: Exclude<Rarity, 'common'>; size?: number }) {
  const c = VIEWS_COLOR[rarity];
  return (
    <View style={styles.line} testID={`edition-${rarity}`}>
      <Icon name={ICON[rarity]} size={size} color={c} strokeWidth={2.6} shadow={false} />
      <Text style={[styles.lineText, { color: c, fontSize: size }]}>{NAME[rarity]}</Text>
    </View>
  );
}

/** A filter named in text, the same way: its mark and name in its colour */
const FILTER_COLOR: Record<FilterId, string> = { bw: '#d9d9d9', goldhour: '#ffab4a', sparkle: '#ffc2ec', doodles: '#ffe45c', glitch: '#5ff0ff', instant: '#f8f4ea' };
export function FilterName({ filter, size = 13 }: { filter: FilterId; size?: number }) {
  const c = FILTER_COLOR[filter];
  return (
    <View style={styles.line} testID={`filter-name-${filter}`}>
      <FilterIcon filter={filter} size={size} color={c} />
      <Text style={[styles.lineText, { color: c, fontSize: size }]}>{FILTERS[filter].name}</Text>
    </View>
  );
}

/** A category named in text, the same way: its icon and name in its colour */
export function TypeName({ type, size = 13 }: { type: TypeId; size?: number }) {
  const c = TYPE_MAP[type].colors[0][0];
  return (
    <View style={styles.line} testID={`type-name-${type}`}>
      <TypeIcon type={type} size={size + 1} color={c} strokeWidth={2.6} />
      <Text style={[styles.lineText, { color: c, fontSize: size }]}>{TYPE_MAP[type].label}</Text>
    </View>
  );
}

/** A post's button named in text (Likes, Skips, Saves), the same way: its icon on the post and the word, whatever its form ("Skipped") */
export type ButtonId = 'like' | 'skip' | 'save' | 'foresee';
export const isButton = (k: string): k is ButtonId => k === 'like' || k === 'skip' || k === 'save' || k === 'foresee';
/** `after`: the comma or full stop that follows it, in the text's colour */
export function ButtonName({ button, word, after, size = 13, color = BUTTON_WORD, textColor }: { button: ButtonId; word: string; after?: string; size?: number; color?: string; textColor?: string }) {
  return (
    <View style={styles.line} testID={`button-name-${button}`}>
      {button === 'skip' ? (
        <Svg width={size + 1} height={size + 1} viewBox="0 0 24 24">
          <Path d={CHEVRONS} stroke={color} strokeWidth={3.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      ) : (
        <Icon name={button === 'like' ? 'heart' : button === 'save' ? 'bookmark' : 'lighthouse'} size={size + 1} color={color} fill={color} strokeWidth={2} shadow={false} />
      )}
      <Text style={[styles.lineText, { color, fontSize: size }]}>{word}{!!after && <Text style={{ color: textColor }}>{after}</Text>}</Text>
    </View>
  );
}
