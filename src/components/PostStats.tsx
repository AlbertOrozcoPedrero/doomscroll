/** A post's three numbers, always in this order: the dopamine it gives, how many times you've scrolled it away this run, and how many times you've liked it */
import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, short } from '../theme';
import { OutlinedText } from './AnimeText';
import { boxFill } from './boxFill';
import { Brain, Icon, ICON_COLOR } from './Icons';
import { CHEVRONS } from './ScrollsLeft';
import { tr } from '../i18n';

function Stat({ icon, value, color = '#fff', label, testID }: { icon: ReactNode; value: number | string; color?: string; label: string; testID: string }) {
  return (
    <View style={s.chip} accessible accessibilityLabel={label} testID={testID}>
      {icon}
      <OutlinedText style={[s.num, { color }]} stroke={2}>{value}</OutlinedText>
    </View>
  );
}

const Chevrons = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d={CHEVRONS} stroke="#fff" strokeWidth={3.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

/** `dopamine`: a number, or a range ("3–5"); none (undefined): just the other two */
export function PostStats({ dopamine, scrolls = 0, likes = 0 }: { dopamine?: number | string; scrolls?: number; likes?: number }) {
  return (
    <>
      {dopamine !== undefined && <Stat icon={<Brain size={16} />} value={typeof dopamine === 'number' ? short(dopamine) : dopamine} color={typeof dopamine === 'number' && dopamine < 0 ? colors.danger : colors.dopamine} label={tr`${dopamine} Dopamine`} testID="chip-seen" />}
      <Stat
        icon={<Chevrons size={15} />}
        value={scrolls}
        label={tr`Scrolled away ${scrolls} times`}
        testID="chip-scrolled"
      />
      <Stat icon={<Icon name="heart" size={14} color={ICON_COLOR.heart} fill={ICON_COLOR.heart} shadow={false} />} value={likes} label={tr`Liked ${likes} times`} testID="chip-liked" />
    </>
  );
}

/** The same three in words, for a screen reader */
export const statsLabel = (dopamine: number | string, scrolls = 0, likes = 0) => [tr`${dopamine} Dopamine`, tr`Scrolled away ${scrolls} times`, tr`Liked ${likes} times`].join(', ');

/** The same three, small, one under another outlined, at the top left of a small post (your feed's grid): room for 3 digits each. One that's still 0 is gray */
export function PostStatsStack({ dopamine, scrolls = 0, likes = 0, testID }: { dopamine: number | string; scrolls?: number; likes?: number; testID?: string }) {
  const one = (icon: ReactNode, value: number | string, color: string) => (
    <View style={s.small}>
      <View style={s.smallIcon}>{icon}</View>
      <OutlinedText style={[s.smallNum, { color: value ? color : '#c9c4d2' }]} stroke={2}>{typeof value === 'number' ? short(value) : value}</OutlinedText>
    </View>
  );
  return (
    <View style={s.stack} pointerEvents="none" testID={testID}>
      {one(<Brain size={12} />, dopamine, colors.dopamine)}
      {one(<Chevrons size={11} />, scrolls, '#fff')}
      {one(<Icon name="heart" size={10} color={ICON_COLOR.heart} fill={ICON_COLOR.heart} shadow={false} />, likes, '#fff')}
    </View>
  );
}

const s = StyleSheet.create({
  // (inside the rarity's frame)
  stack: { position: 'absolute', top: 5, left: 5 },
  small: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 17 },
  smallIcon: { width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(12,8,22,0.8)' },
  smallNum: { fontSize: 13, lineHeight: 16, fontVariant: ['tabular-nums'] },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 11, borderWidth: 2, borderColor: '#fff', paddingHorizontal: 8, paddingVertical: 2, backgroundColor: boxFill('#ff9ec4') },
  num: { fontSize: 14, fontVariant: ['tabular-nums'] },
});
